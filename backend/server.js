// Muat variabel .env sebelum modul lain membaca process.env (mis. db.js dan auth.js).
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { pool, ensureSchema } = require('./db');
const { hashPassword } = require('./auth');
const authRoutes = require('./routes/auth');
const levelRoutes = require('./routes/levels');
const classRoutes = require('./routes/classes');
const adminRoutes = require('./routes/admin');
const leaderboardRoutes = require('./routes/leaderboard');

const isProd = process.env.NODE_ENV === 'production';
const app = express();

// Sembunyikan header Express agar stack server tidak mudah dipindai, dan percayai 1 hop proxy (Railway/Nginx) supaya req.ip untuk rate limit membaca IP asli client.
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Header keamanan dasar untuk mencegah MIME sniffing, clickjacking iframe, dan akses sensor perangkat yang tidak dibutuhkan.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Pisahkan multi-origin dengan koma agar satu backend bisa melayani domain produksi dan preview secara selektif.
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => {
      // Request tanpa header Origin (mis. healthcheck, curl, server-to-server) tetap diizinkan.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
  })
);
// Batasi ukuran body JSON untuk mencegah penyalahgunaan memori lewat payload besar.
app.use(express.json({ limit: '1mb' }));

// Endpoint probe untuk Railway/load balancer; mengembalikan 503 jika koneksi MySQL terputus agar trafik tidak diarahkan ke instance bermasalah.
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch {
    res.status(503).json({ ok: false, db: 'disconnected' });
  }
});

// Pasang route API; authRoutes dan classRoutes memakai prefix /api karena memiliki sub-path campuran (/login, /classes, /student/*).
app.use('/api', authRoutes);
app.use('/api/levels', levelRoutes);
app.use('/api', classRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaderboard', leaderboardRoutes);

// Global error handler wajib punya 4 parameter agar Express mengenalinya; di produksi pesan error mentah disembunyikan supaya detail internal DB tidak bocor.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    message: isProd ? 'Terjadi kesalahan pada server.' : err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
(async () => {
  // Pastikan kolom dan tabel tambahan siap sebelum menerima request pertama.
  await ensureSchema(hashPassword);
  const server = app.listen(PORT, () => {
    console.log(`Server API berjalan di http://localhost:${PORT}`);
  });

  // Hentikan penerimaan koneksi baru dan tutup pool MySQL saat kontainer di-redeploy agar query yang sedang berjalan tidak terputus paksa.
  const shutdown = (signal) => {
    console.log(`Menerima ${signal}, menutup server...`);
    server.close(async () => {
      try {
        await pool.end();
      } finally {
        process.exit(0);
      }
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})();

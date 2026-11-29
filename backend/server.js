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

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch {
    res.status(503).json({ ok: false, db: 'disconnected' });
  }
});

app.use('/api', authRoutes);
app.use('/api/levels', levelRoutes);
app.use('/api', classRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaderboard', leaderboardRoutes);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    message: isProd ? 'Terjadi kesalahan pada server.' : err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
(async () => {
  await ensureSchema(hashPassword);
  const server = app.listen(PORT, () => {
    console.log(`Server API berjalan di http://localhost:${PORT}`);
  });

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

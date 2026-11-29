require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { ensureSchema } = require('./db');
const { hashPassword } = require('./auth');
const authRoutes = require('./routes/auth');
const levelRoutes = require('./routes/levels');
const classRoutes = require('./routes/classes');
const adminRoutes = require('./routes/admin');
const leaderboardRoutes = require('./routes/leaderboard');

const app = express();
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
app.use(express.json());

app.use('/api', authRoutes);
app.use('/api/levels', levelRoutes);
app.use('/api', classRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/leaderboard', leaderboardRoutes);

const PORT = process.env.PORT || 5000;
(async () => {
  await ensureSchema(hashPassword);
  app.listen(PORT, () => {
    console.log(`Server API berjalan di http://localhost:${PORT}`);
  });
})();

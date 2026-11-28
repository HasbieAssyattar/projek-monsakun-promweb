const express = require('express');
const { pool } = require('../db');
const { signToken, hashPassword, verifyPassword } = require('../auth');

const router = express.Router();

// shortcut: in-memory per-IP rate limit, move to Redis if running multiple Node instances
const AUTH_WINDOW_MS = 60 * 1000;
const AUTH_MAX_REQUESTS = 20;
const authAttemptsByIp = new Map();

function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  if (authAttemptsByIp.size > 1000) {
    for (const [key, val] of authAttemptsByIp) {
      if (now - val.windowStart >= AUTH_WINDOW_MS) authAttemptsByIp.delete(key);
    }
  }
  const entry = authAttemptsByIp.get(ip);
  if (!entry || now - entry.windowStart >= AUTH_WINDOW_MS) {
    authAttemptsByIp.set(ip, { windowStart: now, count: 1 });
    return next();
  }
  if (entry.count >= AUTH_MAX_REQUESTS) {
    return res
      .status(429)
      .json({ message: 'Terlalu banyak percobaan. Tunggu 1 menit lalu coba lagi.' });
  }
  entry.count += 1;
  return next();
}

router.post('/login', authRateLimit, async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT id, username, password, role FROM users WHERE username = ?',
      [String(username || '').trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Username atau password salah!' });
    }

    const found = rows[0];
    const check = verifyPassword(password || '', found.password);
    if (!check.valid) {
      return res.status(401).json({ message: 'Username atau password salah!' });
    }

    if (check.needsUpgrade) {
      await pool.query('UPDATE users SET password = ? WHERE id = ?', [
        hashPassword(password),
        found.id,
      ]);
    }

    const user = { id: found.id, username: found.username, role: found.role };
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', authRateLimit, async (req, res) => {
  const cleanUsername = String(req.body.username || '').trim();
  const cleanPassword = String(req.body.password || '').trim();

  if (cleanUsername.length < 3 || cleanUsername.length > 50) {
    return res.status(400).json({ message: 'Username minimal 3 karakter.' });
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(cleanUsername)) {
    return res
      .status(400)
      .json({ message: 'Username hanya boleh berisi huruf, angka, titik, underscore, atau strip.' });
  }
  if (cleanPassword.length < 4) {
    return res.status(400).json({ message: 'Password minimal 4 karakter.' });
  }

  try {
    const [exists] = await pool.query('SELECT id FROM users WHERE username = ?', [cleanUsername]);
    if (exists.length > 0) {
      return res.status(409).json({ message: `Username "${cleanUsername}" sudah digunakan.` });
    }

    const [result] = await pool.query(
      "INSERT INTO users (username, password, role) VALUES (?, ?, 'student')",
      [cleanUsername, hashPassword(cleanPassword)]
    );
    const user = { id: result.insertId, username: cleanUsername, role: 'student' };
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

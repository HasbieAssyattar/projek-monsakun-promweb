const express = require('express');
const { pool } = require('../db');
const { signToken, hashPassword, verifyPassword, requireAuth } = require('../auth');

const router = express.Router();

// Hanya akun siswa yang belum menyelesaikan atau melewati tur yang memicu spotlight otomatis.
function shouldAutoStartTutorial(user) {
  return Boolean(user && user.role === 'student' && !user.tutorialSeen);
}

// shortcut: in-memory per-IP rate limit, move to Redis if running multiple Node instances
const AUTH_WINDOW_MS = 60 * 1000;
const AUTH_MAX_REQUESTS = 20;
const authAttemptsByIp = new Map();

function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  // Bersihkan entri kedaluwarsa secara malas saat map membesar agar memori tidak tumbuh tanpa batas.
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

router.post('/login', authRateLimit, async (req, res, next) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT id, username, password, role, tutorial_seen FROM users WHERE username = ?',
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

    const user = {
      id: found.id,
      username: found.username,
      role: found.role,
      tutorialSeen: Boolean(found.tutorial_seen),
    };
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

// Gagalkan startup di produksi jika secret Turnstile belum diset agar fallback dev tidak meloloskan bot.
if (process.env.NODE_ENV === 'production' && !process.env.TURNSTILE_SECRET_KEY) {
  throw new Error('TURNSTILE_SECRET_KEY wajib diset di environment produksi.');
}
const TURNSTILE_SECRET =
  process.env.TURNSTILE_SECRET_KEY || '1x0000000000000000000000000000000AA';

// Verifikasi token Cloudflare Turnstile di sisi server karena pengecekan di browser bisa dilewati langsung lewat API.
async function verifyTurnstileToken(token, remoteIp) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return { ok: false, message: 'Verifikasi "Saya bukan robot" wajib diselesaikan.' };
  try {
    const body = new URLSearchParams({
      secret: TURNSTILE_SECRET,
      response: cleanToken,
      ...(remoteIp ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const data = await res.json();
    if (!data.success) {
      return { ok: false, message: 'Verifikasi keamanan gagal atau kedaluwarsa. Coba centang ulang.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Gagal memverifikasi Cloudflare Turnstile. Coba lagi.' };
  }
}

router.post('/register', authRateLimit, async (req, res, next) => {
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

  const captcha = await verifyTurnstileToken(
    req.body.turnstileToken,
    req.ip || req.socket?.remoteAddress
  );
  if (!captcha.ok) {
    return res.status(400).json({ message: captcha.message });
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
    const user = {
      id: result.insertId,
      username: cleanUsername,
      role: 'student',
      tutorialSeen: false,
    };
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    // Tangani race condition saat dua request mendaftar dengan username sama secara bersamaan.
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: `Username "${cleanUsername}" sudah digunakan.` });
    }
    next(err);
  }
});

router.post('/tutorial-seen', requireAuth, async (req, res, next) => {
  try {
    await pool.query('UPDATE users SET tutorial_seen = 1 WHERE id = ?', [req.actor.id]);
    res.json({ tutorialSeen: true });
  } catch (err) {
    next(err);
  }
});

router.verifyTurnstileToken = verifyTurnstileToken;
router.shouldAutoStartTutorial = shouldAutoStartTutorial;

module.exports = router;

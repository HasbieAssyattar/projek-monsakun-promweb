const crypto = require('crypto');
const { pool } = require('./db');

// Gagalkan startup di produksi jika AUTH_SECRET kosong supaya token tidak pernah ditandatangani dengan kunci dev.
if (process.env.NODE_ENV === 'production' && !process.env.AUTH_SECRET) {
  throw new Error('AUTH_SECRET wajib diset di environment produksi.');
}
const AUTH_SECRET = process.env.AUTH_SECRET || 'monsakun-local-dev-secret';
const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 jam

// Implementasi JWT HS256 memakai node:crypto bawaan tanpa dependency pihak ketiga.
function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${payload}`).digest()
  );
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  // Gunakan timingSafeEqual agar perbandingan signature tidak rentan timing attack.
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(base64UrlDecode(payload));
    if (!data.sub || !data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plain, stored) {
  if (!stored || typeof stored !== 'string') return { valid: false, needsUpgrade: false };
  if (stored.startsWith('scrypt$')) {
    const [, salt, storedHash] = stored.split('$');
    if (!salt || !storedHash) return { valid: false, needsUpgrade: false };
    const derived = crypto.scryptSync(String(plain), salt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) return { valid: false, needsUpgrade: false };
    return { valid: crypto.timingSafeEqual(derived, storedBuf), needsUpgrade: false };
  }
  // Tetap terima password plaintext lama dan tandai needsUpgrade agar otomatis di-hash saat login berhasil.
  const a = Buffer.from(String(plain), 'utf8');
  const b = Buffer.from(stored, 'utf8');
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { valid, needsUpgrade: valid };
}

// Ambil ulang user dari DB pada tiap request agar perubahan role atau penghapusan akun langsung berlaku sebelum JWT kedaluwarsa.
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ message: 'Sesi login diperlukan. Silakan masuk kembali.' });
  }
  const decoded = verifyToken(match[1]);
  if (!decoded) {
    return res.status(401).json({ message: 'Sesi tidak valid atau sudah berakhir.' });
  }
  try {
    const [rows] = await pool.query('SELECT id, username, role FROM users WHERE id = ?', [
      Number(decoded.sub),
    ]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Akun tidak ditemukan.' });
    }
    req.actor = rows[0];
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.actor || !allowedRoles.includes(req.actor.role)) {
      return res.status(403).json({ message: 'Akses ditolak untuk peran ini.' });
    }
    return next();
  };
}

module.exports = {
  signToken,
  verifyToken,
  hashPassword,
  verifyPassword,
  requireAuth,
  requireRole,
};

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'monsakun_db',
  waitForConnections: true,
  connectionLimit: 10,
});

// shortcut: falls back to in-memory seed state when MySQL is unreachable, remove fallback in multi-instance production
function isDbUnavailableError(err) {
  return (
    err?.code === 'ECONNREFUSED' ||
    err?.code === 'ER_BAD_DB_ERROR' ||
    err?.code === 'ER_NO_SUCH_TABLE' ||
    err?.code === 'ER_ACCESS_DENIED_ERROR'
  );
}

module.exports = { pool, isDbUnavailableError };

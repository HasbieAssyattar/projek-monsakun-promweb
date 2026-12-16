const mysql = require('mysql2/promise');
const LEVEL_3_DATA = require('./seeds/level3');

// Prioritaskan MYSQL_URL untuk lingkungan cloud (Railway); fallback ke variabel DB_* terpisah untuk MySQL lokal.
const pool = process.env.MYSQL_URL
  ? mysql.createPool(process.env.MYSQL_URL)
  : mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
      waitForConnections: true,
      connectionLimit: 10,
    });

// Migrasi skema idempoten saat startup agar database lama maupun baru selalu punya kolom, enum, dan indeks yang dibutuhkan.
async function ensureSchema(hashPassword) {
  try {
    // Perpanjang kolom password karena hash scrypt$salt$hex membutuhkan >160 karakter.
    await pool.query('ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NOT NULL');
    await pool.query(
      "ALTER TABLE users MODIFY COLUMN role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student'"
    );
    const [uCreatedCol] = await pool.query("SHOW COLUMNS FROM users LIKE 'created_at'");
    if (uCreatedCol.length === 0) {
      await pool.query(
        'ALTER TABLE users ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP'
      );
    }
    const [uTutCol] = await pool.query("SHOW COLUMNS FROM users LIKE 'tutorial_seen'");
    if (uTutCol.length === 0) {
      await pool.query(
        'ALTER TABLE users ADD COLUMN tutorial_seen TINYINT(1) NOT NULL DEFAULT 0'
      );
      // Tandai akun yang sudah ada sebelum migrasi agar tur interaktif hanya otomatis muncul pada akun baru.
      await pool.query('UPDATE users SET tutorial_seen = 1');
    }
    const [cbCol] = await pool.query("SHOW COLUMNS FROM levels LIKE 'created_by'");
    if (cbCol.length === 0) {
      await pool.query('ALTER TABLE levels ADD COLUMN created_by INT NULL AFTER target_equation');
      await pool.query('ALTER TABLE levels ADD INDEX idx_levels_created_by (created_by)');
    }
    const [clsCol] = await pool.query("SHOW COLUMNS FROM levels LIKE 'class_id'");
    if (clsCol.length === 0) {
      await pool.query('ALTER TABLE levels ADD COLUMN class_id INT NULL AFTER created_by');
      await pool.query('ALTER TABLE levels ADD INDEX idx_levels_class_id (class_id)');
    }
    const [opCol] = await pool.query("SHOW COLUMNS FROM cards LIKE 'operation_type'");
    if (opCol.length === 0) {
      await pool.query(
        "ALTER TABLE cards ADD COLUMN operation_type ENUM('ADD', 'SUB', 'MUL', 'DIV') NULL AFTER quantity"
      );
      // Isi operation_type kartu CHANGE lama berdasarkan simbol rumus soal agar evaluasi operasi tetap akurat.
      await pool.query(
        `UPDATE cards c
         JOIN questions q ON q.id = c.question_id
         SET c.operation_type = IF(q.target_equation LIKE '%-%', 'SUB', 'ADD')
         WHERE c.card_role = 'CHANGE' AND c.operation_type IS NULL`
      );
    } else if (!String(opCol[0].Type || '').includes('MUL')) {
      // Perluas enum database lama (ADD, SUB) agar mendukung perkalian dan pembagian.
      await pool.query(
        "ALTER TABLE cards MODIFY COLUMN operation_type ENUM('ADD', 'SUB', 'MUL', 'DIV') NULL"
      );
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        teacher_id INT NOT NULL,
        name VARCHAR(100) NOT NULL,
        join_code VARCHAR(12) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_classes_teacher (teacher_id)
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS class_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        class_id INT NOT NULL,
        student_id INT NOT NULL,
        joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_class_student (class_id, student_id),
        INDEX idx_cm_student (student_id)
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attempt_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        level_id INT NOT NULL,
        question_id INT NOT NULL,
        is_correct TINYINT(1) NOT NULL DEFAULT 0,
        error_type ENUM('SYNTAX', 'OBJECT', 'OPERATION', 'NUMBER_ORDER', 'NUMBER_VALUE') NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_logs_user_level (user_id, level_id),
        INDEX idx_logs_error (error_type)
      )
    `);

    // Seed akun demo guru1 dan Kelas 1A hanya di lingkungan dev agar database produksi tetap bersih.
    if (process.env.NODE_ENV !== 'production') {
      const [guruRows] = await pool.query("SELECT id FROM users WHERE username = 'guru1'");
      let guruId;
      if (guruRows.length === 0) {
        const [res] = await pool.query(
          "INSERT INTO users (username, password, role) VALUES ('guru1', ?, 'teacher')",
          [hashPassword('guru123')]
        );
        guruId = res.insertId;
      } else {
        guruId = guruRows[0].id;
      }

      const [clsRows] = await pool.query('SELECT id FROM classes WHERE teacher_id = ? LIMIT 1', [
        guruId,
      ]);
      if (clsRows.length === 0) {
        await pool.query(
          "INSERT IGNORE INTO classes (teacher_id, name, join_code) VALUES (?, 'Kelas 1A', 'MONSA1')",
          [guruId]
        );
      }
    }

    // Upgrade otomatis password plaintext peninggalan dump SQL lama ke hash scrypt.
    const [plainUsers] = await pool.query(
      "SELECT id, password FROM users WHERE password NOT LIKE 'scrypt$%'"
    );
    for (const u of plainUsers) {
      await pool.query('UPDATE users SET password = ? WHERE id = ?', [
        hashPassword(u.password),
        u.id,
      ]);
    }

    // Seed Level 3 (Cerita Perkalian Dasar) sekali secara idempoten agar tersedia di lokal maupun produksi.
    const [lvl3Rows] = await pool.query(
      'SELECT id FROM levels WHERE class_id IS NULL AND level_number = 3 LIMIT 1'
    );
    if (lvl3Rows.length === 0) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [lvlRes] = await conn.query(
          'INSERT INTO levels (level_number, title, instruction, target_equation, created_by, class_id) VALUES (?, ?, ?, ?, NULL, NULL)',
          [
            LEVEL_3_DATA.level_number,
            LEVEL_3_DATA.title,
            LEVEL_3_DATA.instruction,
            LEVEL_3_DATA.target_equation,
          ]
        );
        const levelId = lvlRes.insertId;
        for (const q of LEVEL_3_DATA.questions) {
          const [qRes] = await conn.query(
            'INSERT INTO questions (level_id, question_number, instruction, target_equation) VALUES (?, ?, ?, ?)',
            [levelId, q.question_number, LEVEL_3_DATA.instruction, q.target_equation]
          );
          for (const c of q.cards) {
            await conn.query(
              'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity, operation_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [
                levelId,
                qRes.insertId,
                c.sentence_text,
                c.card_role,
                c.object_name,
                c.quantity,
                c.operation_type,
              ]
            );
          }
        }
        await conn.commit();
      } catch (seedErr) {
        await conn.rollback();
        throw seedErr;
      } finally {
        conn.release();
      }
    }
  } catch (err) {
    console.warn('Lewati inisialisasi skema otomatis (MySQL belum aktif):', err.code || err.message);
  }
}

// Hapus berurutan dari tabel anak ke induk di dalam transaksi pemanggil karena tabel tidak memakai ON DELETE CASCADE.
async function deleteLevelsByIds(conn, levelIds) {
  if (!Array.isArray(levelIds) || levelIds.length === 0) return;
  await conn.query('DELETE FROM attempt_logs WHERE level_id IN (?)', [levelIds]);
  await conn.query('DELETE FROM user_question_progress WHERE level_id IN (?)', [levelIds]);
  await conn.query('DELETE FROM user_progress WHERE level_id IN (?)', [levelIds]);
  await conn.query('DELETE FROM cards WHERE level_id IN (?)', [levelIds]);
  await conn.query('DELETE FROM questions WHERE level_id IN (?)', [levelIds]);
  await conn.query('DELETE FROM levels WHERE id IN (?)', [levelIds]);
}

module.exports = { pool, ensureSchema, deleteLevelsByIds };

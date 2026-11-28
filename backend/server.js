require('dotenv').config();
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

const MAX_QUESTIONS_PER_LEVEL = 10;
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Koneksi Pool ke MySQL Laragon
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

function generateJoinCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += JOIN_CODE_ALPHABET[bytes[i] % JOIN_CODE_ALPHABET.length];
  }
  return out;
}

// Pastikan skema role teacher & tabel kelas tersedia saat MySQL aktif
async function ensureTeacherAndClassSchema() {
  try {
    await pool.query(
      "ALTER TABLE users MODIFY COLUMN role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student'"
    );
    const [cbCol] = await pool.query("SHOW COLUMNS FROM levels LIKE 'created_by'");
    if (cbCol.length === 0) {
      await pool.query('ALTER TABLE levels ADD COLUMN created_by INT NULL AFTER target_equation');
      await pool.query('ALTER TABLE levels ADD INDEX idx_levels_created_by (created_by)');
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

    const [guruRows] = await pool.query("SELECT id FROM users WHERE username = 'guru1'");
    let guruId;
    if (guruRows.length === 0) {
      const [res] = await pool.query(
        "INSERT INTO users (username, password, role) VALUES ('guru1', 'guru123', 'teacher')"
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
  } catch (err) {
    console.warn('Lewati inisialisasi skema otomatis (MySQL belum aktif):', err.code || err.message);
  }
}

// shortcut: role check uses x-user-id header / userId query without signed JWT; replace with JWT verification before production
function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    const rawId = req.headers['x-user-id'] || req.query.userId;
    const actorId = Number(rawId);
    if (!Number.isInteger(actorId) || actorId <= 0) {
      return res.status(401).json({ message: 'Autentikasi diperlukan.' });
    }
    try {
      const [rows] = await pool.query('SELECT id, username, role FROM users WHERE id = ?', [
        actorId,
      ]);
      if (rows.length === 0) {
        return res.status(401).json({ message: 'Akun tidak ditemukan.' });
      }
      if (!allowedRoles.includes(rows[0].role)) {
        return res.status(403).json({ message: 'Akses ditolak untuk peran ini.' });
      }
      req.actor = rows[0];
      return next();
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  };
}

function validateAndNormalizeCards(cards) {
  const validRoles = new Set(['INITIAL', 'CHANGE', 'QUESTION']);
  if (!Array.isArray(cards) || cards.length < 3) {
    return { error: 'Minimal harus ada 3 kartu kalimat.' };
  }

  const normalized = cards.map((c) => ({
    sentence_text: String(c.sentence_text || '').trim(),
    card_role: String(c.card_role || '').trim(),
    object_name: String(c.object_name || '').trim().toLowerCase(),
    quantity:
      c.quantity === '' || c.quantity === null || c.quantity === undefined
        ? null
        : Number(c.quantity),
  }));

  for (const c of normalized) {
    if (!c.sentence_text || !validRoles.has(c.card_role) || !c.object_name) {
      return { error: 'Setiap kartu wajib memiliki kalimat, peran valid, dan nama objek.' };
    }
    if (c.card_role !== 'QUESTION' && (!Number.isFinite(c.quantity) || c.quantity < 0)) {
      return { error: 'Kartu Keadaan Awal dan Perubahan wajib memiliki angka yang valid.' };
    }
  }

  const rolesPresent = new Set(normalized.map((c) => c.card_role));
  if (!rolesPresent.has('INITIAL') || !rolesPresent.has('CHANGE') || !rolesPresent.has('QUESTION')) {
    return { error: 'Harus ada minimal 1 kartu Keadaan Awal, 1 Perubahan, dan 1 Pertanyaan.' };
  }

  return { cards: normalized };
}

async function syncLevelProgress(userId, levelId) {
  if (!userId) return { levelCompleted: false, completedQuestions: 0, totalQuestions: 0 };

  const [[qCountRow]] = await pool.query(
    'SELECT COUNT(*) AS total FROM questions WHERE level_id = ?',
    [levelId]
  );
  const totalQuestions = Number(qCountRow.total) || 0;

  const [[uqpRow]] = await pool.query(
    `SELECT
       SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completedCount,
       COALESCE(SUM(attempts), 0) AS totalAttempts
     FROM user_question_progress
     WHERE user_id = ? AND level_id = ?`,
    [userId, levelId]
  );

  const completedQuestions = Number(uqpRow.completedCount) || 0;
  const totalAttempts = Number(uqpRow.totalAttempts) || 0;
  const levelCompleted = totalQuestions > 0 && completedQuestions >= totalQuestions;

  await pool.query(
    `INSERT INTO user_progress (user_id, level_id, is_completed, attempts, completed_at)
     VALUES (?, ?, ?, ?, ${levelCompleted ? 'CURRENT_TIMESTAMP' : 'NULL'})
     ON DUPLICATE KEY UPDATE
       is_completed = VALUES(is_completed),
       attempts = VALUES(attempts),
       completed_at = IF(VALUES(is_completed) = 1, COALESCE(completed_at, CURRENT_TIMESTAMP), NULL)`,
    [userId, levelId, levelCompleted ? 1 : 0, totalAttempts]
  );

  return { levelCompleted, completedQuestions, totalQuestions };
}

// 1. ENDPOINT LOGIN
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT id, username, role FROM users WHERE username = ? AND password = ?',
      [username, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Username atau password salah!' });
    }

    res.json({ user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. ENDPOINT DAFTAR LEVEL & PROGRES USER
app.get('/api/levels', async (req, res) => {
  const userId = Number(req.query.userId);
  try {
    let userRole = 'student';
    if (Number.isInteger(userId) && userId > 0) {
      const [uRows] = await pool.query('SELECT role FROM users WHERE id = ?', [userId]);
      if (uRows.length > 0) userRole = uRows[0].role;
    }

    let levelsQuery = 'SELECT * FROM levels ORDER BY level_number ASC';
    let levelsParams = [];
    if (userRole === 'teacher') {
      // Guru hanya melihat soal/level yang dia buat sendiri
      levelsQuery = 'SELECT * FROM levels WHERE created_by = ? ORDER BY level_number ASC';
      levelsParams = [userId];
    } else if (userRole === 'student') {
      // Siswa melihat soal utama (created_by IS NULL) + soal dari guru kelas yang diikuti
      levelsQuery = `
        SELECT DISTINCT l.*
        FROM levels l
        LEFT JOIN classes c ON c.teacher_id = l.created_by
        LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.student_id = ?
        WHERE l.created_by IS NULL OR cm.student_id IS NOT NULL
        ORDER BY l.level_number ASC
      `;
      levelsParams = [Number.isInteger(userId) ? userId : 0];
    }

    const [[levelsRows], [questionCounts], [progressRows], [qProgressRows]] = await Promise.all([
      pool.query(levelsQuery, levelsParams),
      pool.query('SELECT level_id, COUNT(*) AS total FROM questions GROUP BY level_id'),
      pool.query('SELECT level_id, is_completed FROM user_progress WHERE user_id = ?', [userId || 0]),
      pool.query(
        'SELECT level_id, COUNT(*) AS done FROM user_question_progress WHERE user_id = ? AND is_completed = 1 GROUP BY level_id',
        [userId || 0]
      ),
    ]);

    const totalQMap = {};
    questionCounts.forEach((r) => {
      totalQMap[r.level_id] = Number(r.total) || 0;
    });

    const doneQMap = {};
    qProgressRows.forEach((r) => {
      doneQMap[r.level_id] = Number(r.done) || 0;
    });

    const completedMap = {};
    progressRows.forEach((p) => {
      completedMap[p.level_id] = Boolean(p.is_completed);
    });

    const levels = levelsRows.map((lvl, index) => {
      const totalQuestions = totalQMap[lvl.id] || 0;
      const completedQuestions = doneQMap[lvl.id] || 0;
      const isCompleted =
        totalQuestions > 0 ? completedQuestions >= totalQuestions : !!completedMap[lvl.id];
      return {
        ...lvl,
        totalQuestions,
        completedQuestions,
        isCompleted,
        isUnlocked: index === 0 || !!completedMap[levelsRows[index - 1].id],
      };
    });

    res.json(levels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. ENDPOINT DETAIL LEVEL, DAFTAR SOAL (1..10), & KARTU (DIACAK)
app.get('/api/levels/:id', async (req, res) => {
  const { id } = req.params;
  const { userId } = req.query;
  try {
    const [levelRows] = await pool.query('SELECT * FROM levels WHERE id = ?', [id]);
    if (levelRows.length === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan' });
    }

    const [[questionRows], [cardsRows], [uqpRows]] = await Promise.all([
      pool.query('SELECT * FROM questions WHERE level_id = ? ORDER BY question_number ASC', [id]),
      pool.query('SELECT id, question_id, sentence_text FROM cards WHERE level_id = ? ORDER BY RAND()', [
        id,
      ]),
      userId
        ? pool.query(
            'SELECT question_id, is_completed FROM user_question_progress WHERE user_id = ? AND level_id = ?',
            [userId, id]
          )
        : Promise.resolve([[]]),
    ]);

    const doneSet = new Set(uqpRows.filter((r) => Boolean(r.is_completed)).map((r) => r.question_id));
    const cardsByQuestion = {};
    for (const card of cardsRows) {
      if (!cardsByQuestion[card.question_id]) cardsByQuestion[card.question_id] = [];
      cardsByQuestion[card.question_id].push({
        id: card.id,
        sentence_text: card.sentence_text,
      });
    }

    const questions = questionRows.map((q) => ({
      id: q.id,
      question_number: q.question_number,
      instruction: q.instruction,
      target_equation: q.target_equation,
      isCompleted: doneSet.has(q.id),
      cards: cardsByQuestion[q.id] || [],
    }));

    res.json({
      level: levelRows[0],
      questions,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. ENDPOINT VALIDASI SUSUNAN KARTU MONSAKUN PER SOAL
app.post('/api/levels/:id/check', async (req, res) => {
  const { id } = req.params;
  const { userId, questionId, slotCardIds } = req.body;

  if (!slotCardIds || slotCardIds.length !== 3 || slotCardIds.includes(null)) {
    return res.status(400).json({
      isCorrect: false,
      feedback: 'Lengkapi ketiga slot kalimat terlebih dahulu sebelum memeriksa!',
    });
  }

  try {
    const [questionRows] = questionId
      ? await pool.query('SELECT * FROM questions WHERE id = ? AND level_id = ?', [questionId, id])
      : await pool.query(
          'SELECT * FROM questions WHERE level_id = ? ORDER BY question_number ASC LIMIT 1',
          [id]
        );

    if (questionRows.length === 0) {
      return res.status(404).json({
        isCorrect: false,
        feedback: 'Soal tidak ditemukan pada level ini.',
      });
    }
    const question = questionRows[0];

    const [cardsRows] = await pool.query(
      'SELECT * FROM cards WHERE id IN (?) AND question_id = ?',
      [slotCardIds, question.id]
    );

    const orderedCards = slotCardIds.map((cardId) =>
      cardsRows.find((c) => c.id === cardId)
    );
    const [slot1, slot2, slot3] = orderedCards;

    if (!slot1 || !slot2 || !slot3) {
      return res.status(400).json({
        isCorrect: false,
        feedback: 'Kartu tidak valid untuk soal ini.',
      });
    }

    const recordFailedAttempt = async () => {
      if (!userId) return;
      await pool.query(
        `INSERT INTO user_question_progress (user_id, level_id, question_id, is_completed, attempts)
         VALUES (?, ?, ?, FALSE, 1)
         ON DUPLICATE KEY UPDATE attempts = attempts + 1`,
        [userId, id, question.id]
      );
      await syncLevelProgress(userId, id);
    };

    // Tahap 1: Cek Struktur Cerita (Sintaks)
    if (slot1.card_role !== 'INITIAL') {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: 'Slot 1 salah: Mulailah cerita dengan kalimat yang menjelaskan keadaan awal.',
      });
    }
    if (slot2.card_role !== 'CHANGE') {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: 'Slot 2 salah: Bagian tengah harus berisi kejadian perubahan atau penambahan.',
      });
    }
    if (slot3.card_role !== 'QUESTION') {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: 'Slot 3 salah: Akhiri soal cerita dengan kalimat pertanyaan.',
      });
    }

    // Tahap 2: Cek Konsistensi Objek (Semantik)
    if (
      slot1.object_name !== slot2.object_name ||
      slot2.object_name !== slot3.object_name
    ) {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: `Objek cerita tidak konsisten! Kamu mencampur "${slot1.object_name}" dengan "${slot2.object_name}".`,
      });
    }

    // Tahap 3: Cek Kesesuaian Angka dengan Target Operasi Soal
    const eqMatch = String(question.target_equation || '').match(/(\d+)\s*[+\-x×*÷/]\s*(\d+)/);
    const expectedFirst = eqMatch ? Number(eqMatch[1]) : 3;
    const expectedSecond = eqMatch ? Number(eqMatch[2]) : 4;

    if (
      expectedFirst !== expectedSecond &&
      slot1.quantity === expectedSecond &&
      slot2.quantity === expectedFirst
    ) {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: `Urutan angka terbalik! Sesuai rumus ${question.target_equation}, keadaan awal harus berjumlah ${expectedFirst}.`,
      });
    }

    if (slot1.quantity !== expectedFirst || slot2.quantity !== expectedSecond) {
      await recordFailedAttempt();
      return res.json({
        isCorrect: false,
        feedback: `Angka pada kartu belum sesuai dengan rumus target (${question.target_equation}).`,
      });
    }

    let progressSummary = { levelCompleted: false, completedQuestions: 0, totalQuestions: 0 };
    if (userId) {
      await pool.query(
        `INSERT INTO user_question_progress (user_id, level_id, question_id, is_completed, attempts, completed_at)
         VALUES (?, ?, ?, TRUE, 1, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE
           is_completed = TRUE,
           attempts = attempts + 1,
           completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)`,
        [userId, id, question.id]
      );
      progressSummary = await syncLevelProgress(userId, id);
    }

    return res.json({
      isCorrect: true,
      feedback: `Tepat sekali! Susunan soal ceritamu sudah logis dan sesuai dengan rumus ${question.target_equation}.`,
      ...progressSummary,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. ENDPOINT KELAS (TEACHER BUAT KELAS, STUDENT JOIN VIA KODE)
app.get('/api/classes', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const isTeacher = req.actor.role === 'teacher';
    const [rows] = await pool.query(
      `SELECT
         c.id,
         c.teacher_id,
         u.username AS teacher_name,
         c.name,
         c.join_code,
         c.created_at,
         COUNT(cm.student_id) AS student_count
       FROM classes c
       JOIN users u ON u.id = c.teacher_id
       LEFT JOIN class_members cm ON cm.class_id = c.id
       ${isTeacher ? 'WHERE c.teacher_id = ?' : ''}
       GROUP BY c.id
       ORDER BY c.created_at DESC, c.id DESC`,
      isTeacher ? [req.actor.id] : []
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/classes', requireRole('teacher', 'admin'), async (req, res) => {
  const cleanName = String(req.body.name || '').trim();
  if (!cleanName) {
    return res.status(400).json({ message: 'Nama kelas wajib diisi.' });
  }

  try {
    let joinCode = '';
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = generateJoinCode(6);
      const [exists] = await pool.query('SELECT id FROM classes WHERE join_code = ?', [candidate]);
      if (exists.length === 0) {
        joinCode = candidate;
        break;
      }
    }
    if (!joinCode) {
      return res.status(500).json({ message: 'Gagal membuat kode kelas unik. Coba lagi.' });
    }

    const [result] = await pool.query(
      'INSERT INTO classes (teacher_id, name, join_code) VALUES (?, ?, ?)',
      [req.actor.id, cleanName, joinCode]
    );
    res.status(201).json({
      id: result.insertId,
      teacher_id: req.actor.id,
      teacher_name: req.actor.username,
      name: cleanName,
      join_code: joinCode,
      student_count: 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/classes/:id', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [clsRows] = await conn.query('SELECT * FROM classes WHERE id = ?', [id]);
    if (clsRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && clsRows[0].teacher_id !== req.actor.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Kamu hanya bisa menghapus kelas milikmu sendiri.' });
    }

    await conn.query('DELETE FROM class_members WHERE class_id = ?', [id]);
    await conn.query('DELETE FROM classes WHERE id = ?', [id]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.get('/api/student/classes', async (req, res) => {
  const studentId = Number(req.query.userId);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.json([]);
  }
  try {
    const [rows] = await pool.query(
      `SELECT
         c.id,
         c.name,
         c.join_code,
         u.username AS teacher_name,
         cm.joined_at
       FROM class_members cm
       JOIN classes c ON c.id = cm.class_id
       JOIN users u ON u.id = c.teacher_id
       WHERE cm.student_id = ?
       ORDER BY cm.joined_at DESC`,
      [studentId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/student/join-class', async (req, res) => {
  const studentId = Number(req.body.userId);
  const cleanCode = String(req.body.joinCode || '').trim().toUpperCase();

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ message: 'Akun siswa tidak valid.' });
  }
  if (!cleanCode) {
    return res.status(400).json({ message: 'Masukkan kode kelas terlebih dahulu.' });
  }

  try {
    const [clsRows] = await pool.query(
      `SELECT c.id, c.name, c.join_code, u.username AS teacher_name
       FROM classes c
       JOIN users u ON u.id = c.teacher_id
       WHERE UPPER(c.join_code) = ?`,
      [cleanCode]
    );
    if (clsRows.length === 0) {
      return res.status(404).json({ message: `Kode kelas "${cleanCode}" tidak ditemukan.` });
    }
    const cls = clsRows[0];

    const [already] = await pool.query(
      'SELECT id FROM class_members WHERE class_id = ? AND student_id = ?',
      [cls.id, studentId]
    );
    if (already.length > 0) {
      return res.json({
        alreadyJoined: true,
        message: `Kamu sudah tergabung di ${cls.name}.`,
        classItem: cls,
      });
    }

    await pool.query('INSERT INTO class_members (class_id, student_id) VALUES (?, ?)', [
      cls.id,
      studentId,
    ]);
    res.status(201).json({
      alreadyJoined: false,
      message: `Berhasil bergabung ke ${cls.name} (Guru: ${cls.teacher_name}).`,
      classItem: cls,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper bersama untuk menghitung data dashboard & analitik nilai (mendukung filter kelas / scope guru)
async function buildAdminDashboardData(actor, classIdParam) {
  const classId = Number(classIdParam);
  const hasClassFilter = Number.isInteger(classId) && classId > 0;

  let studentRows = [];
  if (actor.role === 'teacher') {
    if (hasClassFilter) {
      const [rows] = await pool.query(
        `SELECT DISTINCT u.id, u.username
         FROM users u
         JOIN class_members cm ON cm.student_id = u.id
         JOIN classes c ON c.id = cm.class_id
         WHERE u.role = 'student' AND c.teacher_id = ? AND c.id = ?
         ORDER BY u.id ASC`,
        [actor.id, classId]
      );
      studentRows = rows;
    } else {
      const [rows] = await pool.query(
        `SELECT DISTINCT u.id, u.username
         FROM users u
         JOIN class_members cm ON cm.student_id = u.id
         JOIN classes c ON c.id = cm.class_id
         WHERE u.role = 'student' AND c.teacher_id = ?
         ORDER BY u.id ASC`,
        [actor.id]
      );
      studentRows = rows;
    }
  } else if (hasClassFilter) {
    const [rows] = await pool.query(
      `SELECT DISTINCT u.id, u.username
       FROM users u
       JOIN class_members cm ON cm.student_id = u.id
       WHERE u.role = 'student' AND cm.class_id = ?
       ORDER BY u.id ASC`,
      [classId]
    );
    studentRows = rows;
  } else {
    const [rows] = await pool.query(
      "SELECT id, username FROM users WHERE role = 'student' ORDER BY id ASC"
    );
    studentRows = rows;
  }

  const isTeacher = actor.role === 'teacher';
  const [[levelRows], [allQuestionRows], [qProgressRows]] = await Promise.all([
    isTeacher
      ? pool.query(
          'SELECT id, level_number, title, target_equation, created_by FROM levels WHERE created_by = ? ORDER BY level_number ASC',
          [actor.id]
        )
      : pool.query(
          'SELECT id, level_number, title, target_equation, created_by FROM levels ORDER BY level_number ASC'
        ),
    pool.query(
      'SELECT id, level_id, question_number, target_equation FROM questions ORDER BY level_id ASC, question_number ASC'
    ),
    pool.query(
      'SELECT user_id, level_id, question_id, is_completed, attempts, completed_at FROM user_question_progress'
    ),
  ]);

  const allowedLevelIds = new Set(levelRows.map((l) => l.id));
  const questionRows = allQuestionRows.filter((q) => allowedLevelIds.has(q.level_id));
  const allowedStudentIds = new Set(studentRows.map((s) => s.id));
  const totalLevels = levelRows.length;
  const totalQuestions = questionRows.length;
  const questionsPerLevel = {};
  for (const q of questionRows) {
    questionsPerLevel[q.level_id] = (questionsPerLevel[q.level_id] || 0) + 1;
  }

  const progressByUser = {};
  const progressByLevel = {};
  for (const row of qProgressRows) {
    if (!allowedStudentIds.has(row.user_id) || !allowedLevelIds.has(row.level_id)) continue;
    if (!progressByUser[row.user_id]) progressByUser[row.user_id] = [];
    progressByUser[row.user_id].push(row);

    if (!progressByLevel[row.level_id]) progressByLevel[row.level_id] = [];
    progressByLevel[row.level_id].push(row);
  }

  const students = studentRows.map((student) => {
    const records = progressByUser[student.id] || [];
    const completedRecords = records.filter((r) => Boolean(r.is_completed));
    const completedQuestions = completedRecords.length;
    const totalAttempts = records.reduce((sum, r) => sum + (Number(r.attempts) || 0), 0);
    const incompleteHighAttempts = records.some(
      (r) => !r.is_completed && (Number(r.attempts) || 0) >= 3
    );

    const completedByLevel = {};
    for (const r of completedRecords) {
      completedByLevel[r.level_id] = (completedByLevel[r.level_id] || 0) + 1;
    }
    const completedLevels = levelRows.filter((lvl) => {
      const needed = questionsPerLevel[lvl.id] || 0;
      return needed > 0 && (completedByLevel[lvl.id] || 0) >= needed;
    }).length;

    const completionRate =
      totalQuestions > 0 ? Math.round((completedQuestions / totalQuestions) * 100) : 0;

    // Nilai per soal tuntas: 100 - 10*(attempts-1), minimal 60
    const scoreSum = completedRecords.reduce((sum, r) => {
      const att = Math.max(1, Number(r.attempts) || 1);
      return sum + Math.max(60, 100 - (att - 1) * 10);
    }, 0);
    const score = totalQuestions > 0 ? Math.round(scoreSum / totalQuestions) : 0;

    const completedDates = records
      .map((r) => r.completed_at)
      .filter(Boolean)
      .sort((a, b) => new Date(b) - new Date(a));

    let status = 'Belum Mulai';
    let note = 'Belum mencoba soal';
    if (totalQuestions > 0 && completedQuestions >= totalQuestions) {
      status = 'Tuntas';
      note = `Selesai ${completedQuestions}/${totalQuestions} soal (${totalAttempts} percobaan)`;
    } else if (incompleteHighAttempts || (completedQuestions === 0 && totalAttempts > 0)) {
      status = 'Perlu Pendampingan';
      note = `Baru ${completedQuestions}/${totalQuestions} soal (${totalAttempts} percobaan)`;
    } else if (totalAttempts > 0 || completedQuestions > 0) {
      status = 'Sedang Berjalan';
      note = `${completedQuestions}/${totalQuestions} soal selesai`;
    }

    return {
      id: student.id,
      username: student.username,
      completedLevels,
      totalLevels,
      completedQuestions,
      totalQuestions,
      completionRate,
      totalAttempts,
      score,
      lastCompletedAt: completedDates[0] || null,
      status,
      note,
    };
  });

  const totalStudents = students.length;
  const avgCompletionRate =
    totalStudents > 0
      ? Math.round(students.reduce((sum, s) => sum + s.completionRate, 0) / totalStudents)
      : 0;
  const scores = students.map((s) => s.score);
  const avgScore =
    totalStudents > 0
      ? Math.round(scores.reduce((sum, v) => sum + v, 0) / totalStudents)
      : 0;
  const highestScore = totalStudents > 0 ? Math.max(...scores) : 0;
  const lowestScore = totalStudents > 0 ? Math.min(...scores) : 0;

  const completedAllCount = students.filter((s) => s.status === 'Tuntas').length;
  const needsGuidanceCount = students.filter((s) => s.status === 'Perlu Pendampingan').length;
  const inProgressCount = students.filter((s) => s.status === 'Sedang Berjalan').length;
  const notStartedCount = students.filter((s) => s.status === 'Belum Mulai').length;
  const activeStudents = students.filter((s) => s.totalAttempts > 0);
  const avgAttempts =
    activeStudents.length > 0
      ? Number(
          (
            activeStudents.reduce((sum, s) => sum + s.totalAttempts, 0) /
            activeStudents.length
          ).toFixed(1)
        )
      : 0;

  const statusDistribution = [
    { label: 'Tuntas', count: completedAllCount, tone: 'success' },
    { label: 'Sedang Berjalan', count: inProgressCount, tone: 'warning' },
    { label: 'Perlu Pendampingan', count: needsGuidanceCount, tone: 'danger' },
    { label: 'Belum Mulai', count: notStartedCount, tone: 'muted' },
  ].map((item) => ({
    ...item,
    percent: totalStudents > 0 ? Math.round((item.count / totalStudents) * 100) : 0,
  }));

  const levelStats = levelRows.map((lvl) => {
    const records = progressByLevel[lvl.id] || [];
    const levelQCount = questionsPerLevel[lvl.id] || 0;
    const doneByUser = {};
    for (const r of records) {
      if (r.is_completed) {
        doneByUser[r.user_id] = (doneByUser[r.user_id] || 0) + 1;
      }
    }
    const completedCount = Object.values(doneByUser).filter(
      (cnt) => levelQCount > 0 && cnt >= levelQCount
    ).length;
    const attemptSum = records.reduce((sum, r) => sum + (Number(r.attempts) || 0), 0);
    return {
      id: lvl.id,
      levelNumber: lvl.level_number,
      title: lvl.title,
      targetEquation: lvl.target_equation,
      totalQuestions: levelQCount,
      completedCount,
      totalStudents,
      completionRate:
        totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0,
      avgAttempts:
        records.length > 0 ? Number((attemptSum / records.length).toFixed(1)) : 0,
    };
  });

  return {
    summary: {
      totalStudents,
      totalLevels,
      totalQuestions,
      avgCompletionRate,
      avgScore,
      highestScore,
      lowestScore,
      completedAllCount,
      needsGuidanceCount,
      notStartedCount,
      avgAttempts,
    },
    statusDistribution,
    students,
    levelStats,
  };
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// 6. ENDPOINT DASHBOARD & EKSPOR NILAI CSV (TEACHER & ADMIN)
app.get('/api/admin/dashboard', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const data = await buildAdminDashboardData(req.actor, req.query.classId);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/export-csv', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const { students } = await buildAdminDashboardData(req.actor, req.query.classId);
    const header = [
      'No',
      'Username',
      'Soal Selesai',
      'Total Soal',
      'Level Selesai',
      'Total Level',
      'Ketuntasan (%)',
      'Total Percobaan',
      'Nilai',
      'Status',
      'Terakhir Selesai',
      'Catatan',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...students.map((s, idx) =>
        [
          idx + 1,
          s.username,
          s.completedQuestions,
          s.totalQuestions,
          s.completedLevels,
          s.totalLevels,
          s.completionRate,
          s.totalAttempts,
          s.score,
          s.status,
          s.lastCompletedAt ? new Date(s.lastCompletedAt).toISOString() : '',
          s.note,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nilai-monsakun.csv"');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. ENDPOINT KELOLA SOAL (GURU HANYA SOAL BUATANNYA; SOAL UTAMA KHUSUS ADMIN)
app.get('/api/admin/levels', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const isTeacher = req.actor.role === 'teacher';
    const [[levelRows], [questionRows], [cardRows]] = await Promise.all([
      pool.query(
        `SELECT l.*, u.username AS creator_name
         FROM levels l
         LEFT JOIN users u ON u.id = l.created_by
         ${isTeacher ? 'WHERE l.created_by = ?' : ''}
         ORDER BY l.level_number ASC`,
        isTeacher ? [req.actor.id] : []
      ),
      pool.query('SELECT * FROM questions ORDER BY level_id ASC, question_number ASC'),
      pool.query('SELECT * FROM cards ORDER BY question_id ASC, id ASC'),
    ]);

    const cardsByQuestion = {};
    for (const card of cardRows) {
      if (!cardsByQuestion[card.question_id]) cardsByQuestion[card.question_id] = [];
      cardsByQuestion[card.question_id].push(card);
    }

    const questionsByLevel = {};
    for (const q of questionRows) {
      if (!questionsByLevel[q.level_id]) questionsByLevel[q.level_id] = [];
      questionsByLevel[q.level_id].push({
        ...q,
        cards: cardsByQuestion[q.id] || [],
      });
    }

    res.json(
      levelRows.map((lvl) => ({
        ...lvl,
        is_main: lvl.created_by === null,
        questions: questionsByLevel[lvl.id] || [],
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/levels', requireRole('teacher', 'admin'), async (req, res) => {
  const { title, instruction, target_equation, cards } = req.body;
  const cleanTitle = String(title || '').trim();
  const cleanInstruction = String(instruction || '').trim();
  const cleanEquation = String(target_equation || '').trim();

  if (!cleanTitle || !cleanInstruction || !cleanEquation) {
    return res.status(400).json({ message: 'Judul level, instruksi, dan target operasi wajib diisi.' });
  }
  const validated = validateAndNormalizeCards(cards);
  if (validated.error) {
    return res.status(400).json({ message: validated.error });
  }

  const createdBy = req.actor.role === 'teacher' ? req.actor.id : null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[maxRow]] = await conn.query('SELECT COALESCE(MAX(level_number), 0) AS maxNum FROM levels');
    const nextLevelNumber = Number(maxRow.maxNum) + 1;

    const [levelResult] = await conn.query(
      'INSERT INTO levels (level_number, title, instruction, target_equation, created_by) VALUES (?, ?, ?, ?, ?)',
      [nextLevelNumber, cleanTitle, cleanInstruction, cleanEquation, createdBy]
    );
    const newLevelId = levelResult.insertId;

    const [qResult] = await conn.query(
      'INSERT INTO questions (level_id, question_number, instruction, target_equation) VALUES (?, 1, ?, ?)',
      [newLevelId, cleanInstruction, cleanEquation]
    );

    for (const c of validated.cards) {
      await conn.query(
        'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        [newLevelId, qResult.insertId, c.sentence_text, c.card_role, c.object_name, c.card_role === 'QUESTION' ? null : c.quantity]
      );
    }

    await conn.commit();
    res.status(201).json({
      id: newLevelId,
      level_number: nextLevelNumber,
      title: cleanTitle,
      question_id: qResult.insertId,
      question_number: 1,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.post('/api/admin/levels/:id/questions', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { instruction, target_equation, cards } = req.body;
  const cleanInstruction = String(instruction || '').trim();
  const cleanEquation = String(target_equation || '').trim();

  if (!cleanInstruction || !cleanEquation) {
    return res.status(400).json({ message: 'Instruksi dan target operasi wajib diisi.' });
  }
  const validated = validateAndNormalizeCards(cards);
  if (validated.error) {
    return res.status(400).json({ message: validated.error });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [lvlRows] = await conn.query('SELECT * FROM levels WHERE id = ?', [id]);
    if (lvlRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Level tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && lvlRows[0].created_by !== req.actor.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Kamu hanya bisa menambah soal di level buatanmu sendiri.' });
    }

    const [[countRow]] = await conn.query(
      'SELECT COUNT(*) AS cnt, COALESCE(MAX(question_number), 0) AS maxNum FROM questions WHERE level_id = ?',
      [id]
    );
    if (Number(countRow.cnt) >= MAX_QUESTIONS_PER_LEVEL) {
      await conn.rollback();
      return res.status(400).json({
        message: `Level ini sudah memiliki ${MAX_QUESTIONS_PER_LEVEL} soal (batas maksimal).`,
      });
    }

    const nextQNum = Number(countRow.maxNum) + 1;
    const [qResult] = await conn.query(
      'INSERT INTO questions (level_id, question_number, instruction, target_equation) VALUES (?, ?, ?, ?)',
      [id, nextQNum, cleanInstruction, cleanEquation]
    );

    for (const c of validated.cards) {
      await conn.query(
        'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        [id, qResult.insertId, c.sentence_text, c.card_role, c.object_name, c.card_role === 'QUESTION' ? null : c.quantity]
      );
    }

    await conn.commit();
    res.status(201).json({
      id: qResult.insertId,
      level_id: Number(id),
      question_number: nextQNum,
      target_equation: cleanEquation,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.put('/api/admin/levels/:id', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const cleanTitle = String(req.body.title || '').trim();
  if (!cleanTitle) {
    return res.status(400).json({ message: 'Judul level wajib diisi.' });
  }
  try {
    const [lvlRows] = await pool.query('SELECT created_by FROM levels WHERE id = ?', [id]);
    if (lvlRows.length === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && lvlRows[0].created_by !== req.actor.id) {
      return res.status(403).json({ message: 'Kamu hanya bisa mengubah level buatanmu sendiri.' });
    }
    await pool.query('UPDATE levels SET title = ? WHERE id = ?', [cleanTitle, id]);
    res.json({ id: Number(id), title: cleanTitle });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/questions/:id', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { instruction, target_equation, cards } = req.body;
  const cleanInstruction = String(instruction || '').trim();
  const cleanEquation = String(target_equation || '').trim();

  if (!cleanInstruction || !cleanEquation) {
    return res.status(400).json({ message: 'Instruksi dan target operasi wajib diisi.' });
  }
  const validated = validateAndNormalizeCards(cards);
  if (validated.error) {
    return res.status(400).json({ message: validated.error });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [qRows] = await conn.query(
      'SELECT q.*, l.created_by FROM questions q JOIN levels l ON l.id = q.level_id WHERE q.id = ?',
      [id]
    );
    if (qRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Soal tidak ditemukan.' });
    }
    const q = qRows[0];
    if (req.actor.role === 'teacher' && q.created_by !== req.actor.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Kamu hanya bisa mengedit soal buatanmu sendiri.' });
    }

    await conn.query(
      'UPDATE questions SET instruction = ?, target_equation = ? WHERE id = ?',
      [cleanInstruction, cleanEquation, id]
    );

    if (q.question_number === 1) {
      await conn.query('UPDATE levels SET instruction = ?, target_equation = ? WHERE id = ?', [
        cleanInstruction,
        cleanEquation,
        q.level_id,
      ]);
    }

    await conn.query('DELETE FROM cards WHERE question_id = ?', [id]);
    for (const c of validated.cards) {
      await conn.query(
        'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        [
          q.level_id,
          id,
          c.sentence_text,
          c.card_role,
          c.object_name,
          c.card_role === 'QUESTION' ? null : c.quantity,
        ]
      );
    }

    await conn.commit();
    res.json({
      id: Number(id),
      level_id: q.level_id,
      question_number: q.question_number,
      target_equation: cleanEquation,
      cardsCount: validated.cards.length,
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.delete('/api/admin/questions/:id', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [qRows] = await conn.query(
      'SELECT q.id, l.created_by FROM questions q JOIN levels l ON l.id = q.level_id WHERE q.id = ?',
      [id]
    );
    if (qRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Soal tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && qRows[0].created_by !== req.actor.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Kamu hanya bisa menghapus soal buatanmu sendiri.' });
    }
    await conn.query('DELETE FROM user_question_progress WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM cards WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM questions WHERE id = ?', [id]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// Admin bisa hapus level mana saja; guru hanya bisa hapus level buatannya sendiri
app.delete('/api/admin/levels/:id', requireRole('teacher', 'admin'), async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [lvlRows] = await conn.query('SELECT id, created_by FROM levels WHERE id = ?', [id]);
    if (lvlRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Level tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && lvlRows[0].created_by !== req.actor.id) {
      await conn.rollback();
      return res.status(403).json({ message: 'Kamu hanya bisa menghapus level buatanmu sendiri.' });
    }
    await conn.query('DELETE FROM user_question_progress WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM user_progress WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM cards WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM questions WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM levels WHERE id = ?', [id]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// 8. ENDPOINT KELOLA USER (KHUSUS ADMIN)
app.get('/api/admin/users', requireRole('admin'), async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, username, role FROM users ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/users', requireRole('admin'), async (req, res) => {
  const cleanUsername = String(req.body.username || '').trim();
  const cleanPassword = String(req.body.password || '').trim();
  const role = String(req.body.role || 'student').trim();
  const validRoles = new Set(['student', 'teacher', 'admin']);

  if (!cleanUsername || !cleanPassword || !validRoles.has(role)) {
    return res.status(400).json({ message: 'Username, password, dan role valid wajib diisi.' });
  }

  try {
    const [exists] = await pool.query('SELECT id FROM users WHERE username = ?', [cleanUsername]);
    if (exists.length > 0) {
      return res.status(409).json({ message: `Username "${cleanUsername}" sudah terdaftar.` });
    }
    const [result] = await pool.query(
      'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
      [cleanUsername, cleanPassword, role]
    );
    res.status(201).json({ id: result.insertId, username: cleanUsername, role });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:id', requireRole('admin'), async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.actor.id) {
    return res.status(400).json({ message: 'Tidak bisa menghapus akun yang sedang login.' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM class_members WHERE student_id = ?', [targetId]);
    await conn.query('DELETE FROM user_question_progress WHERE user_id = ?', [targetId]);
    await conn.query('DELETE FROM user_progress WHERE user_id = ?', [targetId]);
    const [result] = await conn.query('DELETE FROM users WHERE id = ?', [targetId]);
    await conn.commit();
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server API berjalan di http://localhost:${PORT}`);
  ensureTeacherAndClassSchema();
});

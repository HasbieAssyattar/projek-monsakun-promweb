require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

const MAX_QUESTIONS_PER_LEVEL = 10;

// Koneksi Pool ke MySQL Laragon
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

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
  const { userId } = req.query;
  try {
    const [[levelsRows], [questionCounts], [progressRows], [qProgressRows]] = await Promise.all([
      pool.query('SELECT * FROM levels ORDER BY level_number ASC'),
      pool.query('SELECT level_id, COUNT(*) AS total FROM questions GROUP BY level_id'),
      pool.query('SELECT level_id, is_completed FROM user_progress WHERE user_id = ?', [userId]),
      pool.query(
        'SELECT level_id, COUNT(*) AS done FROM user_question_progress WHERE user_id = ? AND is_completed = 1 GROUP BY level_id',
        [userId]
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

    // Simpan progres soal & sinkronkan progres level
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

// Helper bersama untuk menghitung data dashboard & analitik nilai
async function buildAdminDashboardData() {
  const [[studentRows], [levelRows], [questionRows], [qProgressRows]] = await Promise.all([
    pool.query("SELECT id, username FROM users WHERE role = 'student' ORDER BY id ASC"),
    pool.query('SELECT id, level_number, title, target_equation FROM levels ORDER BY level_number ASC'),
    pool.query('SELECT id, level_id, question_number, target_equation FROM questions ORDER BY level_id ASC, question_number ASC'),
    pool.query('SELECT user_id, level_id, question_id, is_completed, attempts, completed_at FROM user_question_progress'),
  ]);

  const totalLevels = levelRows.length;
  const totalQuestions = questionRows.length;
  const questionsPerLevel = {};
  for (const q of questionRows) {
    questionsPerLevel[q.level_id] = (questionsPerLevel[q.level_id] || 0) + 1;
  }

  const progressByUser = {};
  const progressByLevel = {};
  for (const row of qProgressRows) {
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

// 5. ENDPOINT DASHBOARD ADMIN & EKSPOR NILAI CSV
// shortcut: no JWT/session check on admin route, add auth middleware when moving to production
app.get('/api/admin/dashboard', async (req, res) => {
  try {
    const data = await buildAdminDashboardData();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/export-csv', async (req, res) => {
  try {
    const { students } = await buildAdminDashboardData();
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

// 6. ENDPOINT ADMIN KELOLA SOAL (LEVEL, PERTANYAAN 1..10, & KARTU)
app.get('/api/admin/levels', async (req, res) => {
  try {
    const [[levelRows], [questionRows], [cardRows]] = await Promise.all([
      pool.query('SELECT * FROM levels ORDER BY level_number ASC'),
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
        questions: questionsByLevel[lvl.id] || [],
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buat level baru sekaligus soal pertamanya
app.post('/api/admin/levels', async (req, res) => {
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

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[maxRow]] = await conn.query('SELECT COALESCE(MAX(level_number), 0) AS maxNum FROM levels');
    const nextLevelNumber = Number(maxRow.maxNum) + 1;

    const [levelResult] = await conn.query(
      'INSERT INTO levels (level_number, title, instruction, target_equation) VALUES (?, ?, ?, ?)',
      [nextLevelNumber, cleanTitle, cleanInstruction, cleanEquation]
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

// Tambah soal ke level yang sudah ada (maks 10 soal per level)
app.post('/api/admin/levels/:id/questions', async (req, res) => {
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

app.put('/api/admin/levels/:id', async (req, res) => {
  const { id } = req.params;
  const cleanTitle = String(req.body.title || '').trim();
  if (!cleanTitle) {
    return res.status(400).json({ message: 'Judul level wajib diisi.' });
  }
  try {
    const [result] = await pool.query('UPDATE levels SET title = ? WHERE id = ?', [cleanTitle, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan.' });
    }
    res.json({ id: Number(id), title: cleanTitle });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/questions/:id', async (req, res) => {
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
    const [qRows] = await conn.query('SELECT * FROM questions WHERE id = ?', [id]);
    if (qRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: 'Soal tidak ditemukan.' });
    }
    const q = qRows[0];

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

app.delete('/api/admin/questions/:id', async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM user_question_progress WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM cards WHERE question_id = ?', [id]);
    const [result] = await conn.query('DELETE FROM questions WHERE id = ?', [id]);
    await conn.commit();
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Soal tidak ditemukan.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

app.delete('/api/admin/levels/:id', async (req, res) => {
  const { id } = req.params;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM user_question_progress WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM user_progress WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM cards WHERE level_id = ?', [id]);
    await conn.query('DELETE FROM questions WHERE level_id = ?', [id]);
    const [result] = await conn.query('DELETE FROM levels WHERE id = ?', [id]);
    await conn.commit();
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan.' });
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
});

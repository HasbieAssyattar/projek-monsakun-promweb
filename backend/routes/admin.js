const express = require('express');
const { pool, deleteLevelsByIds } = require('../db');
const { hashPassword, requireAuth, requireRole } = require('../auth');
const { calcQuestionPoints } = require('./leaderboard');

const router = express.Router();
const MAX_QUESTIONS_PER_LEVEL = 10;

const ERROR_TYPE_LABELS = {
  SYNTAX: 'Struktur Kalimat (Urutan Slot)',
  OBJECT: 'Objek Cerita Tidak Konsisten',
  OPERATION: 'Jenis Operasi (+ / − / × / ÷) Tidak Sesuai',
  NUMBER_ORDER: 'Urutan Angka Terbalik',
  NUMBER_VALUE: 'Angka Tidak Sesuai Rumus',
};

const ERROR_TYPE_SHORT = {
  SYNTAX: 'Urutan Slot',
  OBJECT: 'Objek Cerita',
  OPERATION: 'Jenis Operasi',
  NUMBER_ORDER: 'Urutan Angka',
  NUMBER_VALUE: 'Nilai Angka',
};

// Normalisasi nama objek ke lowercase dan paksa operation_type hanya di kartu CHANGE agar evaluasi Triplet konsisten.
function validateAndNormalizeCards(cards) {
  const validRoles = new Set(['INITIAL', 'CHANGE', 'QUESTION']);
  const validOps = new Set(['ADD', 'SUB', 'MUL', 'DIV']);
  if (!Array.isArray(cards) || cards.length < 3) {
    return { error: 'Minimal harus ada 3 kartu kalimat.' };
  }

  const normalized = cards.map((c) => {
    const role = String(c.card_role || '').trim();
    const rawOp = c.operation_type ? String(c.operation_type).trim().toUpperCase() : null;
    return {
      sentence_text: String(c.sentence_text || '').trim(),
      card_role: role,
      object_name: String(c.object_name || '').trim().toLowerCase(),
      quantity:
        c.quantity === '' || c.quantity === null || c.quantity === undefined
          ? null
          : Number(c.quantity),
      operation_type: role === 'CHANGE' && validOps.has(rawOp) ? rawOp : null,
    };
  });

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

// Netralisasi karakter awal rumus (=, +, -, @) dengan tanda petik tunggal untuk mencegah CSV formula injection saat dibuka di Excel.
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

async function buildAdminDashboardData(actor, classIdParam) {
  const classId = Number(classIdParam);
  const hasClassFilter = Number.isInteger(classId) && classId > 0;
  const isTeacher = actor.role === 'teacher';

  let studentRows = [];
  if (isTeacher) {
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

  const [levelRows] = isTeacher
    ? hasClassFilter
      ? await pool.query(
          'SELECT id, level_number, title, target_equation, created_by, class_id FROM levels WHERE created_by = ? AND class_id = ? ORDER BY level_number ASC',
          [actor.id, classId]
        )
      : await pool.query(
          'SELECT id, level_number, title, target_equation, created_by, class_id FROM levels WHERE created_by = ? ORDER BY class_id ASC, level_number ASC',
          [actor.id]
        )
    : hasClassFilter
    ? await pool.query(
        'SELECT id, level_number, title, target_equation, created_by, class_id FROM levels WHERE class_id IS NULL OR class_id = ? ORDER BY (class_id IS NOT NULL) ASC, level_number ASC',
        [classId]
      )
    : await pool.query(
        'SELECT id, level_number, title, target_equation, created_by, class_id FROM levels ORDER BY (class_id IS NOT NULL) ASC, class_id ASC, level_number ASC'
      );

  const levelIds = levelRows.map((l) => l.id);
  const studentIds = studentRows.map((s) => s.id);

  const [questionRows] =
    levelIds.length > 0
      ? await pool.query(
          'SELECT id, level_id, question_number, target_equation FROM questions WHERE level_id IN (?) ORDER BY level_id ASC, question_number ASC',
          [levelIds]
        )
      : [[]];

  const [[qProgressRows], [errorLogRows]] =
    studentIds.length > 0 && levelIds.length > 0
      ? await Promise.all([
          pool.query(
            'SELECT user_id, level_id, question_id, is_completed, attempts, completed_at FROM user_question_progress WHERE user_id IN (?) AND level_id IN (?)',
            [studentIds, levelIds]
          ),
          pool.query(
            'SELECT user_id, level_id, error_type FROM attempt_logs WHERE is_correct = 0 AND error_type IS NOT NULL AND user_id IN (?) AND level_id IN (?)',
            [studentIds, levelIds]
          ),
        ])
      : [[[]], [[]]];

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

  const errorCounts = {
    SYNTAX: 0,
    OBJECT: 0,
    OPERATION: 0,
    NUMBER_ORDER: 0,
    NUMBER_VALUE: 0,
  };
  const errorsByUser = {};
  let totalErrorsLogged = 0;
  for (const log of errorLogRows) {
    if (errorCounts[log.error_type] !== undefined) {
      errorCounts[log.error_type] += 1;
      totalErrorsLogged += 1;
      if (!errorsByUser[log.user_id]) errorsByUser[log.user_id] = {};
      errorsByUser[log.user_id][log.error_type] =
        (errorsByUser[log.user_id][log.error_type] || 0) + 1;
    }
  }

  const errorAnalytics = Object.entries(errorCounts)
    .map(([type, count]) => ({
      type,
      label: ERROR_TYPE_LABELS[type] || type,
      count,
      percent: totalErrorsLogged > 0 ? Math.round((count / totalErrorsLogged) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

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
    const levelBreakdown = {};
    for (const lvl of levelRows) {
      levelBreakdown[lvl.id] = {
        done: completedByLevel[lvl.id] || 0,
        total: questionsPerLevel[lvl.id] || 0,
      };
    }
    const completedLevels = levelRows.filter((lvl) => {
      const needed = questionsPerLevel[lvl.id] || 0;
      return needed > 0 && (completedByLevel[lvl.id] || 0) >= needed;
    }).length;

    const completionRate =
      totalQuestions > 0 ? Math.round((completedQuestions / totalQuestions) * 100) : 0;

    const totalPoints = completedRecords.reduce(
      (sum, r) => sum + calcQuestionPoints(r.attempts),
      0
    );
    const score = totalQuestions > 0 ? Math.round(totalPoints / totalQuestions) : 0;
    const avgScorePerQuestion =
      completedQuestions > 0 ? Math.round(totalPoints / completedQuestions) : 0;

    const userErrs = errorsByUser[student.id] || {};
    const topErrEntry = Object.entries(userErrs).sort((a, b) => b[1] - a[1])[0] || null;
    const topError = topErrEntry
      ? {
          type: topErrEntry[0],
          label: ERROR_TYPE_SHORT[topErrEntry[0]] || topErrEntry[0],
          count: topErrEntry[1],
        }
      : null;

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
      levelBreakdown,
      completionRate,
      totalAttempts,
      totalPoints,
      avgScorePerQuestion,
      score,
      topError,
      lastCompletedAt: completedDates[0] || null,
      status,
      note,
    };
  });

  const rankedIds = [...students]
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.completedQuestions - a.completedQuestions ||
        b.avgScorePerQuestion - a.avgScorePerQuestion ||
        a.username.localeCompare(b.username)
    )
    .map((s) => s.id);
  const rankMap = {};
  rankedIds.forEach((id, idx) => {
    rankMap[id] = idx + 1;
  });
  for (const s of students) {
    s.rank = rankMap[s.id];
  }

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
  const highestScorer =
    totalStudents > 0
      ? [...students].sort((a, b) => b.score - a.score || b.totalPoints - a.totalPoints)[0]
      : null;
  const highestScorerName = highestScorer && highestScorer.score > 0 ? highestScorer.username : '';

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
      totalErrorsLogged,
      avgCompletionRate,
      avgScore,
      highestScore,
      highestScorerName,
      lowestScore,
      completedAllCount,
      needsGuidanceCount,
      notStartedCount,
      avgAttempts,
    },
    statusDistribution,
    errorAnalytics,
    students,
    levelStats,
  };
}

// Dashboard & CSV
router.get('/dashboard', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const data = await buildAdminDashboardData(req.actor, req.query.classId);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/export-csv', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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

    // Sertakan UTF-8 BOM (\uFEFF) agar Excel di Windows membaca karakter khusus Indonesia dan tanda hubung dengan benar.
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nilai-monimath.csv"');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (err) {
    next(err);
  }
});

// Kelola Soal & Level
router.get('/levels', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  try {
    const isTeacher = req.actor.role === 'teacher';
    const [[levelRows], [questionRows], [cardRows]] = await Promise.all([
      pool.query(
        `SELECT l.*, u.username AS creator_name, c.name AS class_name
         FROM levels l
         LEFT JOIN users u ON u.id = l.created_by
         LEFT JOIN classes c ON c.id = l.class_id
         ${isTeacher ? 'WHERE l.created_by = ?' : ''}
         ORDER BY (l.class_id IS NOT NULL) ASC, l.class_id ASC, l.level_number ASC`,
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
        is_main: lvl.class_id === null,
        questions: questionsByLevel[lvl.id] || [],
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.post('/levels', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  const { title, instruction, target_equation, cards, class_id } = req.body;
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

  const parsedClassId =
    class_id === '' || class_id === null || class_id === undefined ? null : Number(class_id);
  if (req.actor.role === 'teacher' && (!Number.isInteger(parsedClassId) || parsedClassId <= 0)) {
    return res.status(400).json({ message: 'Guru wajib memilih kelas tujuan untuk level baru.' });
  }

  const createdBy = req.actor.role === 'teacher' ? req.actor.id : null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (parsedClassId !== null) {
      const [clsRows] = await conn.query(
        'SELECT id, teacher_id FROM classes WHERE id = ? FOR UPDATE',
        [parsedClassId]
      );
      if (clsRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Kelas tujuan tidak ditemukan.' });
      }
      if (req.actor.role === 'teacher' && clsRows[0].teacher_id !== req.actor.id) {
        await conn.rollback();
        return res.status(403).json({ message: 'Kamu hanya bisa membuat soal di kelas milikmu.' });
      }
    }

    const [[maxRow]] =
      parsedClassId === null
        ? await conn.query(
            'SELECT COALESCE(MAX(level_number), 0) AS maxNum FROM levels WHERE class_id IS NULL'
          )
        : await conn.query(
            'SELECT COALESCE(MAX(level_number), 0) AS maxNum FROM levels WHERE class_id = ?',
            [parsedClassId]
          );
    const nextLevelNumber = Number(maxRow.maxNum) + 1;

    const [levelResult] = await conn.query(
      'INSERT INTO levels (level_number, title, instruction, target_equation, created_by, class_id) VALUES (?, ?, ?, ?, ?, ?)',
      [nextLevelNumber, cleanTitle, cleanInstruction, cleanEquation, createdBy, parsedClassId]
    );
    const newLevelId = levelResult.insertId;

    const [qResult] = await conn.query(
      'INSERT INTO questions (level_id, question_number, instruction, target_equation) VALUES (?, 1, ?, ?)',
      [newLevelId, cleanInstruction, cleanEquation]
    );

    for (const c of validated.cards) {
      await conn.query(
        'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity, operation_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          newLevelId,
          qResult.insertId,
          c.sentence_text,
          c.card_role,
          c.object_name,
          c.card_role === 'QUESTION' ? null : c.quantity,
          c.operation_type,
        ]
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
    next(err);
  } finally {
    conn.release();
  }
});

router.post(
  '/levels/:id/questions',
  requireAuth,
  requireRole('teacher', 'admin'),
  async (req, res, next) => {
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
      // Kunci baris level dengan FOR UPDATE agar batas MAX_QUESTIONS_PER_LEVEL tidak tertembus request paralel.
      const [lvlRows] = await conn.query('SELECT * FROM levels WHERE id = ? FOR UPDATE', [id]);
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
          'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity, operation_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            id,
            qResult.insertId,
            c.sentence_text,
            c.card_role,
            c.object_name,
            c.card_role === 'QUESTION' ? null : c.quantity,
            c.operation_type,
          ]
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
      next(err);
    } finally {
      conn.release();
    }
  }
);

router.put('/levels/:id', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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
    next(err);
  }
});

router.put('/questions/:id', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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

    await conn.query('UPDATE questions SET instruction = ?, target_equation = ? WHERE id = ?', [
      cleanInstruction,
      cleanEquation,
      id,
    ]);

    // Soal #1 menjadi metadata ringkasan level, jadi perbarui tabel levels juga saat soal pertama diedit.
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
        'INSERT INTO cards (level_id, question_id, sentence_text, card_role, object_name, quantity, operation_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          q.level_id,
          id,
          c.sentence_text,
          c.card_role,
          c.object_name,
          c.card_role === 'QUESTION' ? null : c.quantity,
          c.operation_type,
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
    next(err);
  } finally {
    conn.release();
  }
});

router.delete('/questions/:id', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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
    await conn.query('DELETE FROM attempt_logs WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM user_question_progress WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM cards WHERE question_id = ?', [id]);
    await conn.query('DELETE FROM questions WHERE id = ?', [id]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.delete('/levels/:id', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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
    await deleteLevelsByIds(conn, [Number(id)]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// Kelola User (khusus admin)
router.get('/users', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, role, created_at FROM users ORDER BY id ASC'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/users', requireAuth, requireRole('admin'), async (req, res, next) => {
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
      [cleanUsername, hashPassword(cleanPassword), role]
    );
    res.status(201).json({ id: result.insertId, username: cleanUsername, role });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  const targetId = Number(req.params.id);
  if (targetId === req.actor.id) {
    return res.status(400).json({ message: 'Tidak bisa menghapus akun yang sedang login.' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Jika user adalah guru, bersihkan juga kelas & level yang dia buat agar tidak yatim
    const [ownedClasses] = await conn.query('SELECT id FROM classes WHERE teacher_id = ?', [targetId]);
    const ownedClassIds = ownedClasses.map((c) => c.id);
    const [ownedLevels] =
      ownedClassIds.length > 0
        ? await conn.query('SELECT id FROM levels WHERE created_by = ? OR class_id IN (?)', [
            targetId,
            ownedClassIds,
          ])
        : await conn.query('SELECT id FROM levels WHERE created_by = ?', [targetId]);

    await deleteLevelsByIds(
      conn,
      ownedLevels.map((l) => l.id)
    );
    if (ownedClassIds.length > 0) {
      await conn.query('DELETE FROM class_members WHERE class_id IN (?)', [ownedClassIds]);
      await conn.query('DELETE FROM classes WHERE id IN (?)', [ownedClassIds]);
    }

    await conn.query('DELETE FROM attempt_logs WHERE user_id = ?', [targetId]);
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
    next(err);
  } finally {
    conn.release();
  }
});

router.validateAndNormalizeCards = validateAndNormalizeCards;
router.escapeCsvCell = escapeCsvCell;

module.exports = router;

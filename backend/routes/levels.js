const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

function parseEquation(equation) {
  const match = String(equation || '').match(/(\d+)\s*([+\-x×*÷/])\s*(\d+)/);
  if (!match) return { first: 3, second: 4, op: 'ADD' };
  const symbol = match[2];
  let op = null;
  if (symbol === '+') op = 'ADD';
  else if (symbol === '-') op = 'SUB';
  return { first: Number(match[1]), second: Number(match[3]), op };
}

async function canAccessLevel(actor, level) {
  if (!actor || !level) return false;
  if (actor.role === 'admin') return true;
  if (actor.role === 'teacher') return level.created_by === actor.id;
  if (level.class_id === null || level.class_id === undefined) return true;
  const [rows] = await pool.query(
    'SELECT 1 FROM class_members WHERE class_id = ? AND student_id = ? LIMIT 1',
    [level.class_id, actor.id]
  );
  return rows.length > 0;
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

router.get('/', requireAuth, async (req, res) => {
  const actor = req.actor;
  try {
    let levelsQuery = `
      SELECT l.*, c.name AS class_name
      FROM levels l
      LEFT JOIN classes c ON c.id = l.class_id
      ORDER BY (l.class_id IS NOT NULL) ASC, l.class_id ASC, l.level_number ASC
    `;
    let levelsParams = [];
    if (actor.role === 'teacher') {
      levelsQuery = `
        SELECT l.*, c.name AS class_name
        FROM levels l
        LEFT JOIN classes c ON c.id = l.class_id
        WHERE l.created_by = ?
        ORDER BY l.class_id ASC, l.level_number ASC
      `;
      levelsParams = [actor.id];
    } else if (actor.role === 'student') {
      levelsQuery = `
        SELECT l.*, c.name AS class_name
        FROM levels l
        LEFT JOIN classes c ON c.id = l.class_id
        LEFT JOIN class_members cm ON cm.class_id = l.class_id AND cm.student_id = ?
        WHERE l.class_id IS NULL OR cm.student_id IS NOT NULL
        ORDER BY (l.class_id IS NOT NULL) ASC, l.class_id ASC, l.level_number ASC
      `;
      levelsParams = [actor.id];
    }

    const [[levelsRows], [questionCounts], [progressRows], [qProgressRows]] = await Promise.all([
      pool.query(levelsQuery, levelsParams),
      pool.query('SELECT level_id, COUNT(*) AS total FROM questions GROUP BY level_id'),
      pool.query('SELECT level_id, is_completed FROM user_progress WHERE user_id = ?', [actor.id]),
      pool.query(
        'SELECT level_id, COUNT(*) AS done FROM user_question_progress WHERE user_id = ? AND is_completed = 1 GROUP BY level_id',
        [actor.id]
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

    const levels = levelsRows.map((lvl) => {
      const totalQuestions = totalQMap[lvl.id] || 0;
      const completedQuestions = doneQMap[lvl.id] || 0;
      const isCompleted =
        totalQuestions > 0 ? completedQuestions >= totalQuestions : !!completedMap[lvl.id];
      return {
        ...lvl,
        is_main: lvl.class_id === null,
        totalQuestions,
        completedQuestions,
        isCompleted,
      };
    });

    res.json(levels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const actor = req.actor;
  try {
    const [levelRows] = await pool.query('SELECT * FROM levels WHERE id = ?', [id]);
    if (levelRows.length === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan' });
    }
    const level = levelRows[0];

    if (!(await canAccessLevel(actor, level))) {
      return res.status(403).json({ message: 'Kamu tidak memiliki akses ke level ini.' });
    }

    const [[questionRows], [cardsRows], [uqpRows]] = await Promise.all([
      pool.query('SELECT * FROM questions WHERE level_id = ? ORDER BY question_number ASC', [id]),
      pool.query('SELECT id, question_id, sentence_text FROM cards WHERE level_id = ? ORDER BY RAND()', [
        id,
      ]),
      pool.query(
        'SELECT question_id, is_completed FROM user_question_progress WHERE user_id = ? AND level_id = ?',
        [actor.id, id]
      ),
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

    res.json({ level, questions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/check', requireAuth, async (req, res) => {
  const { id } = req.params;
  const actor = req.actor;
  const { questionId, slotCardIds } = req.body;

  if (!Array.isArray(slotCardIds) || slotCardIds.length !== 3 || slotCardIds.includes(null)) {
    return res.status(400).json({
      isCorrect: false,
      feedback: 'Lengkapi ketiga slot kalimat terlebih dahulu sebelum memeriksa!',
    });
  }

  try {
    const [levelRows] = await pool.query('SELECT * FROM levels WHERE id = ?', [id]);
    if (levelRows.length === 0) {
      return res.status(404).json({ isCorrect: false, feedback: 'Level tidak ditemukan.' });
    }
    if (!(await canAccessLevel(actor, levelRows[0]))) {
      return res.status(403).json({
        isCorrect: false,
        feedback: 'Kamu tidak memiliki akses ke level ini.',
      });
    }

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

    const recordFailedAttempt = async (errorType) => {
      await pool.query(
        `INSERT INTO user_question_progress (user_id, level_id, question_id, is_completed, attempts)
         VALUES (?, ?, ?, FALSE, 1)
         ON DUPLICATE KEY UPDATE attempts = attempts + 1`,
        [actor.id, id, question.id]
      );
      await pool.query(
        'INSERT INTO attempt_logs (user_id, level_id, question_id, is_correct, error_type) VALUES (?, ?, ?, 0, ?)',
        [actor.id, id, question.id, errorType]
      );
      await syncLevelProgress(actor.id, id);
    };

    if (slot1.card_role !== 'INITIAL') {
      await recordFailedAttempt('SYNTAX');
      return res.json({
        isCorrect: false,
        errorType: 'SYNTAX',
        feedback: 'Slot 1 salah: Mulailah cerita dengan kalimat yang menjelaskan keadaan awal.',
      });
    }
    if (slot2.card_role !== 'CHANGE') {
      await recordFailedAttempt('SYNTAX');
      return res.json({
        isCorrect: false,
        errorType: 'SYNTAX',
        feedback: 'Slot 2 salah: Bagian tengah harus berisi kejadian perubahan (bertambah/berkurang).',
      });
    }
    if (slot3.card_role !== 'QUESTION') {
      await recordFailedAttempt('SYNTAX');
      return res.json({
        isCorrect: false,
        errorType: 'SYNTAX',
        feedback: 'Slot 3 salah: Akhiri soal cerita dengan kalimat pertanyaan.',
      });
    }

    if (
      slot1.object_name !== slot2.object_name ||
      slot2.object_name !== slot3.object_name
    ) {
      await recordFailedAttempt('OBJECT');
      return res.json({
        isCorrect: false,
        errorType: 'OBJECT',
        feedback: `Objek cerita tidak konsisten! Kamu mencampur "${slot1.object_name}" dengan "${slot2.object_name}".`,
      });
    }

    const { first: expectedFirst, second: expectedSecond, op: expectedOp } = parseEquation(
      question.target_equation
    );
    if (expectedOp && slot2.operation_type && slot2.operation_type !== expectedOp) {
      await recordFailedAttempt('OPERATION');
      const expectedText = expectedOp === 'ADD' ? 'penjumlahan (+)' : 'pengurangan (-)';
      return res.json({
        isCorrect: false,
        errorType: 'OPERATION',
        feedback: `Jenis kejadian di Slot 2 belum sesuai! Rumus ${question.target_equation} membutuhkan kejadian ${expectedText}.`,
      });
    }

    if (
      expectedFirst !== expectedSecond &&
      slot1.quantity === expectedSecond &&
      slot2.quantity === expectedFirst
    ) {
      await recordFailedAttempt('NUMBER_ORDER');
      return res.json({
        isCorrect: false,
        errorType: 'NUMBER_ORDER',
        feedback: `Urutan angka terbalik! Sesuai rumus ${question.target_equation}, keadaan awal harus berjumlah ${expectedFirst}.`,
      });
    }

    if (slot1.quantity !== expectedFirst || slot2.quantity !== expectedSecond) {
      await recordFailedAttempt('NUMBER_VALUE');
      return res.json({
        isCorrect: false,
        errorType: 'NUMBER_VALUE',
        feedback: `Angka pada kartu belum sesuai dengan rumus target (${question.target_equation}).`,
      });
    }

    await pool.query(
      `INSERT INTO user_question_progress (user_id, level_id, question_id, is_completed, attempts, completed_at)
       VALUES (?, ?, ?, TRUE, 1, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         is_completed = TRUE,
         attempts = attempts + 1,
         completed_at = COALESCE(completed_at, CURRENT_TIMESTAMP)`,
      [actor.id, id, question.id]
    );
    await pool.query(
      'INSERT INTO attempt_logs (user_id, level_id, question_id, is_correct, error_type) VALUES (?, ?, ?, 1, NULL)',
      [actor.id, id, question.id]
    );
    const progressSummary = await syncLevelProgress(actor.id, id);

    return res.json({
      isCorrect: true,
      feedback: `Tepat sekali! Susunan soal ceritamu sudah logis dan sesuai dengan rumus ${question.target_equation}.`,
      ...progressSummary,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.parseEquation = parseEquation;

module.exports = router;

const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();

// Satu sumber aturan skor (100 poin percobaan pertama, -10 per ulang, minimal 60) agar Papan Peringkat dan Analitik selalu identik.
function calcQuestionPoints(attempts) {
  const att = Math.max(1, Number(attempts) || 1);
  return Math.max(60, 100 - (att - 1) * 10);
}

// Tie-breaker deterministik (poin -> jumlah soal tuntas -> rata-rata skor -> abjad) agar posisi peringkat tidak berubah acak saat nilai seri.
function rankLeaderboardEntries(rows) {
  return [...rows]
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.completedQuestions - a.completedQuestions ||
        b.avgScorePerQuestion - a.avgScorePerQuestion ||
        a.username.localeCompare(b.username)
    )
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

router.get('/', requireAuth, async (req, res, next) => {
  const actor = req.actor;
  const requestedScope = req.query.scope === 'class' ? 'class' : 'all';
  const rawClassId = Number(req.query.classId);

  try {
    // Batasi pilihan kelas sesuai peran (siswa hanya kelas yang diikuti, guru hanya kelas miliknya) agar data kelas lain tidak bocor.
    let availableClasses = [];
    if (actor.role === 'admin') {
      const [rows] = await pool.query('SELECT id, name, join_code FROM classes ORDER BY id ASC');
      availableClasses = rows;
    } else if (actor.role === 'teacher') {
      const [rows] = await pool.query(
        'SELECT id, name, join_code FROM classes WHERE teacher_id = ? ORDER BY id ASC',
        [actor.id]
      );
      availableClasses = rows;
    } else {
      const [rows] = await pool.query(
        `SELECT c.id, c.name, c.join_code
         FROM classes c
         JOIN class_members cm ON cm.class_id = c.id
         WHERE cm.student_id = ?
         ORDER BY c.id ASC`,
        [actor.id]
      );
      availableClasses = rows;
    }

    const allowedClassIds = new Set(availableClasses.map((c) => c.id));
    let activeClassId = null;
    if (requestedScope === 'class') {
      if (Number.isInteger(rawClassId) && allowedClassIds.has(rawClassId)) {
        activeClassId = rawClassId;
      } else if (availableClasses.length > 0) {
        activeClassId = availableClasses[0].id;
      }
    }

    if (requestedScope === 'class' && !activeClassId) {
      return res.json({
        scope: 'class',
        activeClassId: null,
        classes: availableClasses,
        entries: [],
      });
    }

    let studentRows = [];
    if (activeClassId) {
      const [rows] = await pool.query(
        `SELECT DISTINCT u.id, u.username
         FROM users u
         JOIN class_members cm ON cm.student_id = u.id
         WHERE u.role = 'student' AND cm.class_id = ?
         ORDER BY u.id ASC`,
        [activeClassId]
      );
      studentRows = rows;
    } else if (actor.role === 'teacher') {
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
    } else {
      const [rows] = await pool.query(
        "SELECT id, username FROM users WHERE role = 'student' ORDER BY id ASC"
      );
      studentRows = rows;
    }

    if (studentRows.length === 0) {
      return res.json({
        scope: activeClassId ? 'class' : 'all',
        activeClassId,
        classes: availableClasses,
        entries: [],
      });
    }

    const studentIds = studentRows.map((s) => s.id);
    const [levelRows] = activeClassId
      ? await pool.query('SELECT id, class_id FROM levels WHERE class_id IS NULL OR class_id = ?', [
          activeClassId,
        ])
      : await pool.query('SELECT id, class_id FROM levels');

    const levelIds = levelRows.map((l) => l.id);
    const mainLevelIds = new Set(levelRows.filter((l) => l.class_id === null).map((l) => l.id));

    const [[qCountRows], [progressRows], [memberClassRows]] = await Promise.all([
      levelIds.length > 0
        ? pool.query(
            'SELECT level_id, COUNT(*) AS total FROM questions WHERE level_id IN (?) GROUP BY level_id',
            [levelIds]
          )
        : [[]],
      levelIds.length > 0
        ? pool.query(
            `SELECT user_id, level_id, attempts
             FROM user_question_progress
             WHERE is_completed = 1 AND user_id IN (?) AND level_id IN (?)`,
            [studentIds, levelIds]
          )
        : [[]],
      pool.query(
        `SELECT cm.student_id, c.id AS class_id, c.name AS class_name
         FROM class_members cm
         JOIN classes c ON c.id = cm.class_id
         WHERE cm.student_id IN (?)
         ORDER BY cm.joined_at ASC`,
        [studentIds]
      ),
    ]);

    const qPerLevel = {};
    let mainTotalQuestions = 0;
    let scopedTotalQuestions = 0;
    for (const row of qCountRows) {
      const cnt = Number(row.total) || 0;
      qPerLevel[row.level_id] = cnt;
      scopedTotalQuestions += cnt;
      if (mainLevelIds.has(row.level_id)) mainTotalQuestions += cnt;
    }

    const classNameByStudent = {};
    for (const row of memberClassRows) {
      if (activeClassId && row.class_id === activeClassId) {
        classNameByStudent[row.student_id] = row.class_name;
      } else if (!classNameByStudent[row.student_id]) {
        classNameByStudent[row.student_id] = row.class_name;
      }
    }

    const progressByUser = {};
    for (const row of progressRows) {
      if (!progressByUser[row.user_id]) progressByUser[row.user_id] = [];
      progressByUser[row.user_id].push(row);
    }

    const baseTotalQ = activeClassId ? scopedTotalQuestions : mainTotalQuestions || scopedTotalQuestions;

    const rawEntries = studentRows.map((s) => {
      const doneRows = progressByUser[s.id] || [];
      const completedQuestions = doneRows.length;
      const totalPoints = doneRows.reduce((sum, r) => sum + calcQuestionPoints(r.attempts), 0);
      const avgScorePerQuestion =
        completedQuestions > 0 ? Math.round(totalPoints / completedQuestions) : 0;

      const doneByLevel = {};
      for (const r of doneRows) {
        doneByLevel[r.level_id] = (doneByLevel[r.level_id] || 0) + 1;
      }
      const completedLevels = Object.entries(doneByLevel).filter(([lvlId, cnt]) => {
        const needed = qPerLevel[lvlId] || 0;
        return needed > 0 && cnt >= needed;
      }).length;

      return {
        userId: s.id,
        username: s.username,
        className: classNameByStudent[s.id] || 'Umum',
        completedQuestions,
        // Pakai Math.max agar rasio ketuntasan tidak pernah melebihi pembilang (mis. 21/20) saat siswa menyelesaikan soal kelas tambahan.
        totalQuestions: Math.max(baseTotalQ, completedQuestions),
        completedLevels,
        avgScorePerQuestion,
        totalPoints,
        isCurrentUser: s.id === actor.id,
      };
    });

    res.json({
      scope: activeClassId ? 'class' : 'all',
      activeClassId,
      classes: availableClasses,
      entries: rankLeaderboardEntries(rawEntries),
    });
  } catch (err) {
    next(err);
  }
});

router.calcQuestionPoints = calcQuestionPoints;
router.rankLeaderboardEntries = rankLeaderboardEntries;

module.exports = router;

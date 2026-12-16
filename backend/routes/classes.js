const crypto = require('crypto');
const express = require('express');
const { pool, deleteLevelsByIds } = require('../db');
const { requireAuth, requireRole } = require('../auth');

const router = express.Router();
// Hilangkan karakter mirip (0/O, 1/I) agar kode kelas mudah dibaca siswa di papan tulis.
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Gunakan randomBytes kriptografis agar kode gabung kelas tidak mudah ditebak.
function generateJoinCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += JOIN_CODE_ALPHABET[bytes[i] % JOIN_CODE_ALPHABET.length];
  }
  return out;
}

router.get('/classes', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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
    next(err);
  }
});

router.post('/classes', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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
    next(err);
  }
});

router.get('/classes/:id/members', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
  const classId = Number(req.params.id);
  try {
    const [clsRows] = await pool.query('SELECT * FROM classes WHERE id = ?', [classId]);
    if (clsRows.length === 0) {
      return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
    }
    if (req.actor.role === 'teacher' && clsRows[0].teacher_id !== req.actor.id) {
      return res.status(403).json({ message: 'Kamu hanya bisa melihat anggota kelas milikmu.' });
    }

    const [members] = await pool.query(
      `SELECT
         u.id,
         u.username,
         cm.joined_at,
         COUNT(DISTINCT CASE WHEN uqp.is_completed = 1 AND l.class_id = ? THEN uqp.question_id END) AS completed_questions,
         COALESCE(SUM(CASE WHEN l.class_id = ? THEN uqp.attempts ELSE 0 END), 0) AS total_attempts
       FROM class_members cm
       JOIN users u ON u.id = cm.student_id
       LEFT JOIN user_question_progress uqp ON uqp.user_id = u.id
       LEFT JOIN levels l ON l.id = uqp.level_id
       WHERE cm.class_id = ?
       GROUP BY u.id, u.username, cm.joined_at
       ORDER BY cm.joined_at DESC`,
      [classId, classId, classId]
    );
    res.json(members);
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/classes/:id/members/:studentId',
  requireAuth,
  requireRole('teacher', 'admin'),
  async (req, res, next) => {
    const classId = Number(req.params.id);
    const studentId = Number(req.params.studentId);
    try {
      const [clsRows] = await pool.query('SELECT * FROM classes WHERE id = ?', [classId]);
      if (clsRows.length === 0) {
        return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
      }
      if (req.actor.role === 'teacher' && clsRows[0].teacher_id !== req.actor.id) {
        return res.status(403).json({ message: 'Kamu hanya bisa mengeluarkan siswa dari kelasmu.' });
      }
      await pool.query('DELETE FROM class_members WHERE class_id = ? AND student_id = ?', [
        classId,
        studentId,
      ]);
      res.json({ removed: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/classes/:id/members/:studentId/reset',
  requireAuth,
  requireRole('teacher', 'admin'),
  async (req, res, next) => {
    const classId = Number(req.params.id);
    const studentId = Number(req.params.studentId);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [clsRows] = await conn.query('SELECT * FROM classes WHERE id = ?', [classId]);
      if (clsRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ message: 'Kelas tidak ditemukan.' });
      }
      if (req.actor.role === 'teacher' && clsRows[0].teacher_id !== req.actor.id) {
        await conn.rollback();
        return res.status(403).json({ message: 'Kamu hanya bisa mereset progres siswa di kelasmu.' });
      }

      // Reset hanya progres pada level milik kelas ini agar progres siswa di Soal Utama atau kelas lain tidak ikut terhapus.
      const [classLevels] = await conn.query('SELECT id FROM levels WHERE class_id = ?', [classId]);
      const levelIds = classLevels.map((l) => l.id);
      if (levelIds.length > 0) {
        await conn.query(
          'DELETE FROM user_question_progress WHERE user_id = ? AND level_id IN (?)',
          [studentId, levelIds]
        );
        await conn.query('DELETE FROM user_progress WHERE user_id = ? AND level_id IN (?)', [
          studentId,
          levelIds,
        ]);
        await conn.query('DELETE FROM attempt_logs WHERE user_id = ? AND level_id IN (?)', [
          studentId,
          levelIds,
        ]);
      }
      await conn.commit();
      res.json({ reset: true, affectedLevels: levelIds.length });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

router.delete('/classes/:id', requireAuth, requireRole('teacher', 'admin'), async (req, res, next) => {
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

    const [classLevels] = await conn.query('SELECT id FROM levels WHERE class_id = ?', [id]);
    await deleteLevelsByIds(
      conn,
      classLevels.map((l) => l.id)
    );
    await conn.query('DELETE FROM class_members WHERE class_id = ?', [id]);
    await conn.query('DELETE FROM classes WHERE id = ?', [id]);
    await conn.commit();
    res.json({ deleted: true });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.get('/student/classes', requireAuth, requireRole('student'), async (req, res, next) => {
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
      [req.actor.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/student/join-class', requireAuth, requireRole('student'), async (req, res, next) => {
  const cleanCode = String(req.body.joinCode || '').trim().toUpperCase();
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

    // Pakai INSERT IGNORE agar double-click tombol Gabung tidak memicu error duplikat pada unique key uq_class_student.
    const [insRes] = await pool.query(
      'INSERT IGNORE INTO class_members (class_id, student_id) VALUES (?, ?)',
      [cls.id, req.actor.id]
    );
    if (insRes.affectedRows === 0) {
      return res.json({
        alreadyJoined: true,
        message: `Kamu sudah tergabung di ${cls.name}.`,
        classItem: cls,
      });
    }
    res.status(201).json({
      alreadyJoined: false,
      message: `Berhasil bergabung ke ${cls.name} (Guru: ${cls.teacher_name}).`,
      classItem: cls,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

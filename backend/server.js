require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

// Koneksi Pool ke MySQL Laragon
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

// 1. ENDPOINT LOGIN
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT id, username FROM users WHERE username = ? AND password = ?',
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
    const [levelsRows] = await pool.query(
      'SELECT * FROM levels ORDER BY level_number ASC'
    );
    const [progressRows] = await pool.query(
      'SELECT level_id, is_completed FROM user_progress WHERE user_id = ?',
      [userId]
    );

    const completedMap = {};
    progressRows.forEach((p) => {
      completedMap[p.level_id] = Boolean(p.is_completed);
    });

    const levels = levelsRows.map((lvl, index) => ({
      ...lvl,
      isCompleted: !!completedMap[lvl.id],
      isUnlocked: index === 0 || !!completedMap[levelsRows[index - 1].id],
    }));

    res.json(levels);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. ENDPOINT DETAIL LEVEL & KARTU (DIACAK DENGAN RAND())
app.get('/api/levels/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [levelRows] = await pool.query(
      'SELECT * FROM levels WHERE id = ?',
      [id]
    );
    if (levelRows.length === 0) {
      return res.status(404).json({ message: 'Level tidak ditemukan' });
    }

    const [cardsRows] = await pool.query(
      'SELECT id, sentence_text FROM cards WHERE level_id = ? ORDER BY RAND()',
      [id]
    );

    res.json({
      level: levelRows[0],
      cards: cardsRows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. ENDPOINT VALIDASI SUSUNAN KARTU MONSAKUN
app.post('/api/levels/:id/check', async (req, res) => {
  const { id } = req.params;
  const { userId, slotCardIds } = req.body; // Array berisi 3 ID kartu: [slot1, slot2, slot3]

  if (!slotCardIds || slotCardIds.length !== 3 || slotCardIds.includes(null)) {
    return res.status(400).json({
      isCorrect: false,
      feedback: 'Lengkapi ketiga slot kalimat terlebih dahulu sebelum memeriksa!',
    });
  }

  try {
    const [cardsRows] = await pool.query(
      'SELECT * FROM cards WHERE id IN (?) AND level_id = ?',
      [slotCardIds, id]
    );

    // Urutkan objek kartu sesuai urutan slot yang dipilih user
    const orderedCards = slotCardIds.map((cardId) =>
      cardsRows.find((c) => c.id === cardId)
    );

    const [slot1, slot2, slot3] = orderedCards;

    if (!slot1 || !slot2 || !slot3) {
      return res.status(400).json({
        isCorrect: false,
        feedback: 'Kartu tidak valid untuk level ini.',
      });
    }

    // Tahap 1: Cek Struktur Cerita (Sintaks)
    if (slot1.card_role !== 'INITIAL') {
      return res.json({
        isCorrect: false,
        feedback: 'Slot 1 salah: Mulailah cerita dengan kalimat yang menjelaskan keadaan awal.',
      });
    }
    if (slot2.card_role !== 'CHANGE') {
      return res.json({
        isCorrect: false,
        feedback: 'Slot 2 salah: Bagian tengah harus berisi kejadian perubahan atau penambahan.',
      });
    }
    if (slot3.card_role !== 'QUESTION') {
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
      return res.json({
        isCorrect: false,
        feedback: `Objek cerita tidak konsisten! Kamu mencampur "${slot1.object_name}" dengan "${slot2.object_name}".`,
      });
    }

    // Tahap 3: Cek Kesesuaian Angka dengan Target Level 1 (3 + 4 = 7)
    if (slot1.quantity === 4 && slot2.quantity === 3) {
      return res.json({
        isCorrect: false,
        feedback: 'Urutan angka terbalik! Sesuai rumus 3 + 4 = 7, keadaan awal harus berjumlah 3.',
      });
    }

    if (slot1.quantity !== 3 || slot2.quantity !== 4) {
      return res.json({
        isCorrect: false,
        feedback: 'Angka pada kartu belum sesuai dengan rumus target (3 + 4 = 7).',
      });
    }

    // Simpan progres ke MySQL jika validasi berhasil
    await pool.query(
      `INSERT INTO user_progress (user_id, level_id, is_completed, attempts, completed_at)
       VALUES (?, ?, TRUE, 1, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         is_completed = TRUE,
         attempts = attempts + 1,
         completed_at = CURRENT_TIMESTAMP`,
      [userId, id]
    );

    return res.json({
      isCorrect: true,
      feedback: 'Tepat sekali! Susunan soal ceritamu sudah logis dan sesuai dengan rumus 3 + 4 = 7.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server API berjalan di http://localhost:${PORT}`);
});
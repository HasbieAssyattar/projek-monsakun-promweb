const { pool, isDbUnavailableError } = require('../config/database');
const seedData = require('../data/seedData');

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function findUserByCredentials(username, password) {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, role FROM users WHERE username = ? AND password = ?',
      [username, password]
    );
    return rows[0] || null;
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    return (
      seedData.users.find(
        (u) => u.username === username && u.password === password
      ) || null
    );
  }
}

async function getAllLevelsWithProgress(userId) {
  try {
    const [levelsRows] = await pool.query(
      'SELECT id, level_number, title, instruction, target_equation FROM levels ORDER BY level_number ASC'
    );
    let progressRows = [];
    if (userId) {
      const [rows] = await pool.query(
        'SELECT level_id, is_completed FROM user_progress WHERE user_id = ?',
        [userId]
      );
      progressRows = rows;
    }
    return { levelsRows, progressRows };
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    const progressRows = [];
    if (userId) {
      for (const lvl of seedData.levels) {
        const key = `${userId}:${lvl.id}`;
        const entry = seedData.progress.get(key);
        if (entry?.is_completed) {
          progressRows.push({ level_id: lvl.id, is_completed: true });
        }
      }
    }
    return { levelsRows: seedData.levels, progressRows };
  }
}

async function getLevelById(levelId) {
  const numericId = Number(levelId);
  try {
    const [levelRows] = await pool.query(
      'SELECT id, level_number, title, instruction, target_equation FROM levels WHERE id = ?',
      [numericId]
    );
    if (!levelRows[0]) return null;

    const [cardsRows] = await pool.query(
      'SELECT id, sentence_text FROM cards WHERE level_id = ? ORDER BY RAND()',
      [numericId]
    );
    return { level: levelRows[0], cards: cardsRows };
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    const level = seedData.levels.find((l) => l.id === numericId);
    if (!level) return null;

    const cards = shuffleArray(
      seedData.cards
        .filter((c) => c.level_id === numericId)
        .map(({ id, sentence_text }) => ({ id, sentence_text }))
    );
    return { level, cards };
  }
}

async function getLevelAndCardsForCheck(levelId, cardIds) {
  const numericId = Number(levelId);
  const numericCardIds = cardIds.map(Number);

  try {
    const [levelRows] = await pool.query(
      'SELECT id, level_number, title, target_equation FROM levels WHERE id = ?',
      [numericId]
    );
    if (!levelRows[0]) return { level: null, cards: [] };

    const [cardsRows] = await pool.query(
      'SELECT id, level_id, sentence_text, card_role, object_name, quantity, operation FROM cards WHERE id IN (?) AND level_id = ?',
      [numericCardIds, numericId]
    );
    return { level: levelRows[0], cards: cardsRows };
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    const level = seedData.levels.find((l) => l.id === numericId) || null;
    if (!level) return { level: null, cards: [] };

    const idSet = new Set(numericCardIds);
    const cards = seedData.cards.filter(
      (c) => c.level_id === numericId && idSet.has(c.id)
    );
    return { level, cards };
  }
}

async function markLevelCompleted(userId, levelId) {
  if (!userId) return;
  const numericUserId = Number(userId);
  const numericLevelId = Number(levelId);

  try {
    await pool.query(
      `INSERT INTO user_progress (user_id, level_id, is_completed, attempts, completed_at)
       VALUES (?, ?, TRUE, 1, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         is_completed = TRUE,
         attempts = attempts + 1,
         completed_at = CURRENT_TIMESTAMP`,
      [numericUserId, numericLevelId]
    );
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    const key = `${numericUserId}:${numericLevelId}`;
    const existing = seedData.progress.get(key) || { attempts: 0 };
    seedData.progress.set(key, {
      is_completed: true,
      attempts: existing.attempts + 1,
    });
  }
}

module.exports = {
  findUserByCredentials,
  getAllLevelsWithProgress,
  getLevelById,
  getLevelAndCardsForCheck,
  markLevelCompleted,
};

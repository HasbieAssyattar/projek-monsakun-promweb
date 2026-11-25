const { pool, isDbUnavailableError } = require('../config/database');
const seedData = require('../data/seedData');

async function createLog({ userId, levelId, selectedCardIds, isCorrect, feedback }) {
  const numericLevelId = Number(levelId);
  const numericUserId = userId ? Number(userId) : null;

  try {
    await pool.query(
      `INSERT INTO interaction_logs (user_id, level_id, selected_card_ids, is_correct, feedback)
       VALUES (?, ?, ?, ?, ?)`,
      [
        numericUserId,
        numericLevelId,
        JSON.stringify(selectedCardIds),
        Boolean(isCorrect),
        feedback,
      ]
    );
  } catch (err) {
    if (!isDbUnavailableError(err)) throw err;
    seedData.logs.push({
      id: seedData.logs.length + 1,
      user_id: numericUserId,
      level_id: numericLevelId,
      selected_card_ids: selectedCardIds,
      is_correct: Boolean(isCorrect),
      feedback,
      created_at: new Date().toISOString(),
    });
  }
}

module.exports = { createLog };

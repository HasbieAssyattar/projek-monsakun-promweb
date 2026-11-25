const levelRepo = require('../repositories/levelRepo');
const logRepo = require('../repositories/logRepo');
const { diagnoseTriplet } = require('./diagnosisService');

async function listLevelsForUser(userId) {
  const { levelsRows, progressRows } = await levelRepo.getAllLevelsWithProgress(userId);
  const completedSet = new Set(
    progressRows.filter((p) => p.is_completed).map((p) => p.level_id)
  );

  return levelsRows.map((lvl, index) => ({
    ...lvl,
    isCompleted: completedSet.has(lvl.id),
    isUnlocked: index === 0 || completedSet.has(levelsRows[index - 1].id),
  }));
}

async function evaluateAttempt({ levelId, userId, slotCardIds }) {
  if (!Array.isArray(slotCardIds) || slotCardIds.length !== 3 || slotCardIds.some((id) => !id)) {
    return {
      status: 400,
      payload: {
        isCorrect: false,
        feedback: 'Lengkapi ketiga slot kalimat terlebih dahulu sebelum memeriksa!',
      },
    };
  }

  // Reject duplicate card IDs in the same triplet
  if (new Set(slotCardIds.map(Number)).size !== 3) {
    return {
      status: 400,
      payload: {
        isCorrect: false,
        feedback: 'Setiap slot harus diisi kartu yang berbeda.',
      },
    };
  }

  const { level, cards } = await levelRepo.getLevelAndCardsForCheck(levelId, slotCardIds);
  if (!level) {
    return {
      status: 404,
      payload: { isCorrect: false, feedback: 'Level tidak ditemukan.' },
    };
  }

  const cardById = new Map(cards.map((c) => [c.id, c]));
  const orderedCards = slotCardIds.map((cardId) => cardById.get(Number(cardId)));
  const result = diagnoseTriplet(level, orderedCards);

  if (result.isCorrect) {
    await levelRepo.markLevelCompleted(userId, level.id);
  }

  await logRepo.createLog({
    userId,
    levelId: level.id,
    selectedCardIds: slotCardIds,
    isCorrect: result.isCorrect,
    feedback: result.feedback,
  });

  return { status: 200, payload: result };
}

module.exports = { listLevelsForUser, evaluateAttempt };

const express = require('express');
const levelService = require('../services/levelService');

const router = express.Router();

router.post('/', async (req, res, next) => {
  const { levelId, userId, selectedCardIds, slotCardIds } = req.body || {};
  if (!levelId) {
    return res.status(400).json({ isCorrect: false, feedback: 'levelId wajib diisi.' });
  }

  try {
    const { status, payload } = await levelService.evaluateAttempt({
      levelId,
      userId,
      slotCardIds: selectedCardIds || slotCardIds,
    });
    return res.status(status).json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

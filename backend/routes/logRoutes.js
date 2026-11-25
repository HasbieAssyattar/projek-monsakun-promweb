const express = require('express');
const logRepo = require('../repositories/logRepo');

const router = express.Router();

router.post('/', async (req, res, next) => {
  const { userId, levelId, selectedCardIds, isCorrect, feedback } = req.body || {};
  if (!levelId || !Array.isArray(selectedCardIds)) {
    return res.status(400).json({ message: 'levelId dan selectedCardIds wajib diisi.' });
  }

  try {
    await logRepo.createLog({
      userId,
      levelId,
      selectedCardIds,
      isCorrect: Boolean(isCorrect),
      feedback: feedback || '',
    });
    return res.status(201).json({ saved: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

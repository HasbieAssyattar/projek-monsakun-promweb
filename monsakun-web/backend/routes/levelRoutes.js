const express = require('express');
const levelRepo = require('../repositories/levelRepo');
const levelService = require('../services/levelService');

const router = express.Router();

router.get('/', async (req, res, next) => {
  const userId = req.query.userId ? Number(req.query.userId) : null;
  try {
    const levels = await levelService.listLevelsForUser(userId);
    return res.json(levels);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const data = await levelRepo.getLevelById(req.params.id);
    if (!data) {
      return res.status(404).json({ message: 'Level tidak ditemukan' });
    }
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/check', async (req, res, next) => {
  const { userId, slotCardIds } = req.body || {};
  try {
    const { status, payload } = await levelService.evaluateAttempt({
      levelId: req.params.id,
      userId,
      slotCardIds,
    });
    return res.status(status).json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

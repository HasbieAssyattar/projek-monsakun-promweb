const express = require('express');
const levelRepo = require('../repositories/levelRepo');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ message: 'Username dan password wajib diisi.' });
  }

  try {
    const user = await levelRepo.findUserByCredentials(username.trim(), password);
    if (!user) {
      return res.status(401).json({ message: 'Username atau password salah!' });
    }
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

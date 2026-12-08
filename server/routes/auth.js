const express = require('express');
const rateLimit = require('express-rate-limit');
const { signup, signin, signout, me } = require('../controllers/authController');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'rate_limited', message: 'Too many authentication attempts, please try again later.' },
});

router.post('/signup', authLimiter, signup);
router.post('/signin', authLimiter, signin);
router.post('/signout', signout);
router.get('/me', me);

module.exports = router;

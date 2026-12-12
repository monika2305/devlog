const express = require('express');
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/authController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators');

const router = express.Router();

// Slows down password guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.post('/register', authLimiter, rules.register, validate, controller.register);
router.post('/login', authLimiter, rules.login, validate, controller.login);
router.get('/me', requireAuth, controller.me);

module.exports = router;

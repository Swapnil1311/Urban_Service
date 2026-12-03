const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

/**
 * Slows down password guessing and OTP spamming on login, signup and reset.
 * Each IP gets AUTH_RATE_LIMIT_MAX requests per 15 minutes on these routes.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

module.exports = { authLimiter };

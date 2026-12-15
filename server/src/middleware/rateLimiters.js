const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 failed attempts per minute
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    message: 'Too many failed login attempts. Please wait a minute before trying again.',
  },
});

// Limits failed guesses against one account, whatever IP they come from.
const accountLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 failed attempts per account
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `account:${String(req.body?.email || '').trim().toLowerCase()}`,
  message: {
    success: false,
    data: null,
    message: 'Too many failed login attempts for this account. Please wait 15 minutes and try again.',
  },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    message: 'Rate limit exceeded. Please slow down requests.',
  },
});

module.exports = { loginLimiter, accountLoginLimiter, apiLimiter };

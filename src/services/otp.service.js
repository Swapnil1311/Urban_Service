const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const Otp = require('../models/Otp');

/**
 * Creates a fresh 6-digit code, replacing any earlier one for the same email.
 * Uses crypto.randomInt (secure) instead of Math.random (predictable).
 */
async function createOtp(email, purpose) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await Otp.deleteMany({ email, purpose });
  await Otp.create({
    email,
    purpose,
    codeHash: await bcrypt.hash(code, 10),
    expiresAt: new Date(Date.now() + config.otp.ttlMinutes * 60 * 1000),
  });
  return code;
}

/**
 * Checks a code. Wrong guesses are counted, and the code is destroyed after too many.
 *
 * By default a correct code is used up at once. With { consume: false } it is kept, so the
 * caller can still reject the request (e.g. "pick a different password") and let the person
 * try again with the same code; the caller then calls consumeOtp() when the action succeeds.
 */
async function verifyOtp(email, purpose, code, { consume = true } = {}) {
  const otp = await Otp.findOne({ email, purpose });
  if (!otp || otp.expiresAt <= new Date()) return false;

  const matches = await bcrypt.compare(code, otp.codeHash);
  if (matches) {
    if (consume) await otp.deleteOne();
    return true;
  }

  otp.attempts += 1;
  if (otp.attempts >= config.otp.maxAttempts) await otp.deleteOne();
  else await otp.save();
  return false;
}

/**
 * Uses up a verified code. Returns false if it was already used (two requests at once),
 * so only one of them can go ahead.
 */
async function consumeOtp(email, purpose) {
  const { deletedCount } = await Otp.deleteOne({ email, purpose });
  return deletedCount === 1;
}

module.exports = { createOtp, verifyOtp, consumeOtp };

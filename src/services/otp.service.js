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
 * Checks a code. Returns true once, then the code is gone.
 * Wrong guesses are counted, and the code is destroyed after too many.
 */
async function verifyOtp(email, purpose, code) {
  const otp = await Otp.findOne({ email, purpose });
  if (!otp || otp.expiresAt <= new Date()) return false;

  const matches = await bcrypt.compare(code, otp.codeHash);
  if (matches) {
    await otp.deleteOne();
    return true;
  }

  otp.attempts += 1;
  if (otp.attempts >= config.otp.maxAttempts) await otp.deleteOne();
  else await otp.save();
  return false;
}

module.exports = { createOtp, verifyOtp };

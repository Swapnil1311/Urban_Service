const mongoose = require('mongoose');
const { OTP_PURPOSE } = require('../constants');

/**
 * One-time codes for password reset.
 * - Only a hash of the code is stored (like a password).
 * - `expiresAt` has a TTL index: MongoDB deletes the document automatically.
 * - `attempts` stops someone guessing all 1,000,000 codes.
 */
const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, enum: Object.values(OTP_PURPOSE), required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

otpSchema.index({ email: 1, purpose: 1 });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Otp', otpSchema);

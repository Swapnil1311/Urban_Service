const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const config = require('../config/env');
const { sendSuccess } = require('../utils/response');
const { signAccessToken } = require('../services/token.service');
const { sendMailInBackground, templates } = require('../services/mail.service');
const { createOtp, verifyOtp, consumeOtp } = require('../services/otp.service');
const { OTP_PURPOSE } = require('../constants');

/** A 400 that the web app shows under the "New password" field. */
const samePasswordError = () =>
  ApiError.badRequest('Choose a new password', [
    {
      field: 'body.newPassword',
      message: 'This is your current password. Choose a different one.',
    },
  ]);

// Compared against when the email does not exist, so a wrong email and a
// wrong password take the same time (prevents discovering registered emails).
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 10);

/** POST /api/auth/register */
async function register(req, res) {
  const user = await User.create(req.valid.body); // password hashed by the model hook
  sendMailInBackground({ to: user.email, ...templates.welcome(user) });

  sendSuccess(res, {
    status: 201,
    message: 'Account created',
    data: { user, token: signAccessToken(user) },
  });
}

/** POST /api/auth/login */
async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+password');

  const passwordMatches = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  // Same message for "no such email" and "wrong password".
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated');
  }

  sendSuccess(res, {
    message: 'Logged in',
    data: { user, token: signAccessToken(user) },
  });
}

/** GET /api/auth/me */
function getMe(req, res) {
  sendSuccess(res, { message: 'Current account', data: req.user });
}

/** PATCH /api/auth/me */
async function updateMe(req, res) {
  Object.assign(req.user, req.valid.body);
  await req.user.save();
  sendSuccess(res, { message: 'Profile updated', data: req.user });
}

/** PATCH /api/auth/me/password */
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  if (newPassword === currentPassword) throw samePasswordError();
  user.password = newPassword;
  await user.save();
  sendSuccess(res, { message: 'Password changed' });
}

/** POST /api/auth/forgot-password */
async function forgotPassword(req, res) {
  const { email } = req.valid.body;
  const user = await User.findOne({ email });

  if (user && user.isActive) {
    const code = await createOtp(email, OTP_PURPOSE.PASSWORD_RESET);
    sendMailInBackground({
      to: email,
      ...templates.passwordResetOtp(code, config.otp.ttlMinutes, email),
    });
  }

  // Same answer whether or not the email exists.
  sendSuccess(res, {
    message: 'If an account exists for this email, a reset code has been sent',
  });
}

/** POST /api/auth/reset-password */
async function resetPassword(req, res) {
  const { email, otp, newPassword } = req.valid.body;

  const invalid = () => ApiError.badRequest('The code is invalid or has expired');

  // The code is checked FIRST. Comparing passwords before that would let anyone test
  // guesses of someone's current password without their code.
  const valid = await verifyOtp(email, OTP_PURPOSE.PASSWORD_RESET, otp, { consume: false });
  const user = valid ? await User.findOne({ email }).select('+password') : null;
  if (!user) throw invalid();

  // The code is kept, so the person can pick another password without a new email.
  if (await user.comparePassword(newPassword)) throw samePasswordError();

  if (!(await consumeOtp(email, OTP_PURPOSE.PASSWORD_RESET))) throw invalid();
  user.password = newPassword;
  await user.save();
  sendSuccess(res, { message: 'Password reset. You can now log in.' });
}

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  resetPassword,
};

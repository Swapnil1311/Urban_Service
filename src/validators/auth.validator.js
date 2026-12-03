const { SELF_REGISTER_ROLES } = require('../constants');
const { z, email, password, phone, text, notEmpty } = require('./common');

const register = z.object({
  name: text(2, 80),
  email,
  password,
  phone,
  // Only "customer" or "provider". Nobody can sign themselves up as admin.
  role: z.enum(SELF_REGISTER_ROLES).default('customer'),
});

const login = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(200),
});

const updateProfile = notEmpty(
  z.object({
    name: text(2, 80).optional(),
    phone: phone.optional(),
  }),
);

const changePassword = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: password,
});

const forgotPassword = z.object({ email });

const resetPassword = z.object({
  email,
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Code must be 6 digits'),
  newPassword: password,
});

module.exports = { register, login, updateProfile, changePassword, forgotPassword, resetPassword };

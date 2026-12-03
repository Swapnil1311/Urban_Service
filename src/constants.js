/**
 * Fixed values used across the app. Keeping them here avoids "magic strings"
 * (the old code compared roles against hardcoded MongoDB ObjectIds).
 */
const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  PROVIDER: 'provider',
  ADMIN: 'admin',
});

/** Roles a person may choose when signing up. Admins are created by the seed script only. */
const SELF_REGISTER_ROLES = Object.freeze([ROLES.CUSTOMER, ROLES.PROVIDER]);

const BOOKING_STATUS = Object.freeze({
  PENDING: 'pending', // created, waiting for payment
  BOOKED: 'booked', // paid and confirmed
  COMPLETED: 'completed', // provider finished the job
  CANCELLED: 'cancelled',
});

const PAYMENT_STATUS = Object.freeze({
  UNPAID: 'unpaid',
  PAID: 'paid',
  REFUNDED: 'refunded',
});

const OTP_PURPOSE = Object.freeze({
  PASSWORD_RESET: 'password_reset',
});

module.exports = { ROLES, SELF_REGISTER_ROLES, BOOKING_STATUS, PAYMENT_STATUS, OTP_PURPOSE };

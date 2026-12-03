const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../services/token.service');

/**
 * Requires a valid "Authorization: Bearer <token>" header.
 * Loads the account fresh from the database, so a deactivated or deleted
 * account is locked out immediately, even if its token has not expired.
 * Sets `req.user` for the controllers.
 */
async function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized();
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Your session is invalid or has expired. Please log in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('This account is not available');
  }

  req.user = user;
  next();
}

/** Allows only the listed roles. Use after `authenticate`. */
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden();
    }
    next();
  };
}

module.exports = { authenticate, authorize };

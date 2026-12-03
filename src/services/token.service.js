const jwt = require('jsonwebtoken');
const config = require('../config/env');

/**
 * JSON Web Tokens replace the old "store the user id in localStorage" login.
 * The token is signed with JWT_SECRET, so it cannot be forged or edited
 * without the server noticing.
 */
function signAccessToken(user) {
  return jwt.sign({ role: user.role }, config.jwt.secret, {
    subject: String(user._id),
    expiresIn: config.jwt.expiresIn,
  });
}

/** Returns the decoded payload, or throws if the token is invalid or expired. */
function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.secret);
}

module.exports = { signAccessToken, verifyAccessToken };

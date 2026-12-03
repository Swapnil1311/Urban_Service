const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { escapeRegex } = require('../utils/regex');

/*
 * Admin-only account management. In the old API, GET /users/user returned
 * every user, with password hashes, to anyone who asked.
 */

/** GET /api/users?role=&q=&page=&limit= */
async function list(req, res) {
  const { role, q } = req.valid.query;
  const filter = {};
  if (role) filter.role = role;
  if (q) {
    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const page = getPagination(req.valid.query);
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    User.countDocuments(filter),
  ]);
  sendSuccess(res, { message: 'Users', data: items, meta: buildMeta(page, total) });
}

/** GET /api/users/:id */
async function getById(req, res) {
  const user = await User.findById(req.valid.params.id);
  if (!user) throw ApiError.notFound('User not found');
  sendSuccess(res, { message: 'User', data: user });
}

/**
 * PATCH /api/users/:id/status { isActive }
 * Deactivating (instead of deleting) keeps booking history intact
 * and locks the account out on its very next request.
 */
async function setStatus(req, res) {
  const { id } = req.valid.params;
  if (req.user._id.equals(id)) {
    throw ApiError.badRequest('You cannot change the status of your own account');
  }
  const user = await User.findByIdAndUpdate(
    id,
    { isActive: req.valid.body.isActive },
    { new: true },
  );
  if (!user) throw ApiError.notFound('User not found');
  sendSuccess(res, {
    message: user.isActive ? 'Account activated' : 'Account deactivated',
    data: user,
  });
}

module.exports = { list, getById, setStatus };

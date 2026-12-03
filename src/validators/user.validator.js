const { ROLES } = require('../constants');
const { z, paginationQuery } = require('./common');

const listUsers = z.object({
  role: z.enum(Object.values(ROLES)).optional(),
  q: z.string().trim().max(100).optional(),
  ...paginationQuery,
});

const setStatus = z.object({ isActive: z.boolean() });

module.exports = { listUsers, setStatus };

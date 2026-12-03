/**
 * Turns validated `page` and `limit` query values into Mongo skip/limit,
 * and builds the `meta` block returned with list responses.
 */
function getPagination({ page = 1, limit = 20 } = {}) {
  return { page, limit, skip: (page - 1) * limit };
}

function buildMeta({ page, limit }, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

module.exports = { getPagination, buildMeta };

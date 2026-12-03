const { z } = require('zod');
const ApiError = require('../utils/ApiError');

/**
 * Validates and cleans request input with zod schemas before the controller runs.
 *
 *   router.post('/', validate({ body: createServiceSchema }), controller.create)
 *
 * The cleaned values (trimmed, converted to numbers, unknown fields removed)
 * are placed on `req.valid.body`, `req.valid.query` and `req.valid.params`.
 * Controllers read only from `req.valid`, never from raw input. This also
 * blocks NoSQL injection such as { "email": { "$ne": null } }, because
 * every field must be the exact type the schema declares.
 */
function validate(schemas) {
  return (req, _res, next) => {
    req.valid = req.valid || {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        throw ApiError.badRequest('Validation failed', formatIssues(result.error, part));
      }
      req.valid[part] = result.data;
    }
    next();
  };
}

function formatIssues(error, part) {
  return error.issues.map((issue) => ({
    field: [part, ...issue.path].join('.'),
    message: issue.message,
  }));
}

module.exports = { validate, z };

const mongoose = require('mongoose');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const config = require('../config/env');

/** Any URL that no route matched. */
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * The single place where errors become HTTP responses.
 * Express 5 forwards errors thrown in async handlers here automatically,
 * so controllers do not need try/catch blocks.
 */
function errorHandler(err, req, res, _next) {
  const error = toApiError(err);

  if (error.statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl}`, err);
  }

  const body = { success: false, message: error.message };
  if (error.details) body.details = error.details;
  if (!config.isProduction && error.statusCode >= 500) body.stack = err.stack;

  res.status(error.statusCode).json(body);
}

function toApiError(err) {
  if (err instanceof ApiError) return err;

  // Invalid ObjectId in a URL, e.g. /api/services/123
  if (err instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for ${err.path}`);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return ApiError.badRequest('Validation failed', details);
  }

  // Unique index violation, e.g. email already registered.
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'value';
    return ApiError.conflict(`An account or record with this ${field} already exists`);
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be 2 MB or smaller'
        : `Upload error: ${err.message}`;
    return ApiError.badRequest(message);
  }

  // Malformed JSON body.
  if (err && err.type === 'entity.parse.failed') {
    return ApiError.badRequest('Request body is not valid JSON');
  }

  if (err && err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large');
  }

  return new ApiError(500, 'Something went wrong on our side');
}

module.exports = { notFound, errorHandler };

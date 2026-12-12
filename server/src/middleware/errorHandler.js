const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler. Every error leaves the API in the same shape:
 *   { message: string, details?: { field: message } }
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = {};
    for (const [field, e] of Object.entries(err.errors)) details[field] = e.message;
    error = ApiError.unprocessable('Please fix the highlighted fields', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = ApiError.unprocessable(`Invalid value for ${err.path}`);
  } else if (err && err.code === 11000) {
    error = ApiError.conflict('A record with that value already exists');
  } else if (err && err.type === 'entity.parse.failed') {
    error = new ApiError(400, 'Request body is not valid JSON');
  }

  const status = error instanceof ApiError ? error.statusCode : 500;
  if (status === 500 && process.env.NODE_ENV !== 'test') console.error('[error]', err);

  const body = { message: status === 500 ? 'Something went wrong on the server' : error.message };
  if (error.details) body.details = error.details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };

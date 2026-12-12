const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Runs after express-validator chains. Collects the first error per field
 * and responds 422 with { message, details: { field: message } }.
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = {};
  for (const err of result.array()) {
    const field = err.path || 'request';
    if (!details[field]) details[field] = err.msg;
  }
  return next(ApiError.unprocessable('Please fix the highlighted fields', details));
}

module.exports = validate;

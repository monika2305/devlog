const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Requires a valid "Authorization: Bearer <token>" header.
 * Sets req.user to the logged-in user (without the password hash).
 */
const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Your session has expired, please log in again' : 'Invalid token';
    throw ApiError.unauthorized(message);
  }

  // The user may have been deleted since the token was issued.
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists');

  req.user = user;
  next();
});

module.exports = requireAuth;

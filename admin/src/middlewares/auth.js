'use strict';

const { verifyToken } = require('../utils/jwt');
const ApiResponse     = require('../utils/apiResponse');
const User            = require('../models/User');

/**
 * Middleware: verifyToken
 * Validates the JWT from the Authorization header.
 * Attaches the full user document to req.user.
 */
const verifyTokenMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.unauthorized(res, 'No token provided');
    }

    const token   = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const user = await User.findById(decoded.id).select('-password').lean();
    if (!user) return ApiResponse.unauthorized(res, 'User no longer exists');
    if (user.status === 'banned') return ApiResponse.forbidden(res, 'Your account has been banned');

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return ApiResponse.unauthorized(res, 'Token expired');
    }
    return ApiResponse.unauthorized(res, 'Invalid token');
  }
};

/**
 * Middleware: isAdmin
 * Ensures the authenticated user has role = 'admin'.
 * Must be used AFTER verifyTokenMiddleware.
 */
const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return ApiResponse.forbidden(res, 'Admin access required');
};

module.exports = { verifyTokenMiddleware, isAdmin };

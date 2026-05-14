'use strict';

const authService  = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse  = require('../utils/apiResponse');

/**
 * POST /api/auth/login
 * Admin login — returns JWT token.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authService.adminLogin(email, password);
  return ApiResponse.ok(res, 'Login successful', { user, token });
});

/**
 * GET /api/auth/me
 * Returns current authenticated admin user.
 */
const getMe = asyncHandler(async (req, res) => {
  return ApiResponse.ok(res, 'Authenticated user', req.user);
});

module.exports = { login, getMe };

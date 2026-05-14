'use strict';

const mongoose     = require('mongoose');
const userService  = require('../services/user.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse  = require('../utils/apiResponse');

/** Validate MongoDB ObjectId param */
const assertValidId = (res, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    ApiResponse.badRequest(res, `Invalid user ID: ${id}`);
    return false;
  }
  return true;
};

/**
 * GET /api/users
 * List users with pagination, role/status filters, and server-side name/email search.
 *
 * Query params: page, limit, role, status, search
 */
const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, role, status, search } = req.query;
  const { docs, meta } = await userService.getUsers({ page, limit, role, status, search });
  return ApiResponse.ok(res, 'Users retrieved', docs, meta);
});

/**
 * GET /api/users/:id
 * Get a single user by Mongo ID.
 */
const getUserById = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const user = await userService.getUserById(req.params.id);
  return ApiResponse.ok(res, 'User retrieved', user);
});

/**
 * PATCH /api/users/:id/status
 * Ban or unban a user.
 * Body: { status: 'active' | 'banned' }
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const { status } = req.body;
  const user = await userService.updateUserStatus(req.params.id, status);
  return ApiResponse.ok(res, `User status updated to '${status}'`, user);
});

/**
 * DELETE /api/users/:id
 * Permanently delete a user account.
 */
const deleteUser = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  await userService.deleteUser(req.params.id);
  return ApiResponse.ok(res, 'User deleted successfully');
});

module.exports = { getUsers, getUserById, updateUserStatus, deleteUser };

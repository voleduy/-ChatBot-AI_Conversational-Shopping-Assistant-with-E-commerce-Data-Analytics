'use strict';

const notificationService = require('../services/notification.service');
const asyncHandler        = require('../utils/asyncHandler');
const ApiResponse         = require('../utils/apiResponse');

/**
 * POST /api/notifications
 * Body: { user_id, title, message, type }
 */
const createNotification = asyncHandler(async (req, res) => {
  const notification = await notificationService.create(req.body);
  return ApiResponse.created(res, 'Notification sent', notification);
});

/**
 * GET /api/notifications
 * Query: page, limit, user_id, is_read
 */
const getNotifications = asyncHandler(async (req, res) => {
  const { page, limit, user_id, is_read } = req.query;
  const { docs, meta } = await notificationService.getNotifications({
    page, limit, user_id, is_read,
  });
  return ApiResponse.ok(res, 'Notifications retrieved', docs, meta);
});

/**
 * PATCH /api/notifications/:id/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(req.params.id);
  return ApiResponse.ok(res, 'Notification marked as read', notification);
});

module.exports = { createNotification, getNotifications, markAsRead };

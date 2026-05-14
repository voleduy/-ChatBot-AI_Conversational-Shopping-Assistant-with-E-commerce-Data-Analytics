'use strict';

const conversationService = require('../services/conversation.service');
const asyncHandler        = require('../utils/asyncHandler');
const ApiResponse         = require('../utils/apiResponse');

/**
 * GET /api/conversations
 * Query: page, limit
 */
const getAllConversations = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const { docs, meta } = await conversationService.getAll({ page, limit });
  return ApiResponse.ok(res, 'Conversations retrieved', docs, meta);
});

/**
 * GET /api/conversations/:user_id
 * Query: page, limit
 */
const getConversationsByUser = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const { docs, meta } = await conversationService.getByUserId(
    req.params.user_id,
    { page, limit }
  );
  return ApiResponse.ok(res, 'User conversations retrieved', docs, meta);
});

module.exports = { getAllConversations, getConversationsByUser };

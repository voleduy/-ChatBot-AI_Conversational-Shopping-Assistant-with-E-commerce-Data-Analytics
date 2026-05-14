'use strict';

const clickLogService = require('../services/clicklog.service');
const asyncHandler    = require('../utils/asyncHandler');
const ApiResponse     = require('../utils/apiResponse');

/**
 * GET /api/clicklogs
 * Query: page, limit, user_id?, product_id?, platform?, from?, to?
 */
const getAllClickLogs = asyncHandler(async (req, res) => {
  const { page, limit, user_id, product_id, platform, from, to } = req.query;
  const { docs, meta } = await clickLogService.getAll({
    page, limit, user_id, product_id, platform, from, to,
  });
  return ApiResponse.ok(res, 'Click logs retrieved', docs, meta);
});

/**
 * GET /api/clicklogs/summary
 */
const getClickSummary = asyncHandler(async (_req, res) => {
  const data = await clickLogService.getSummary();
  return ApiResponse.ok(res, 'Click summary', data);
});

module.exports = { getAllClickLogs, getClickSummary };

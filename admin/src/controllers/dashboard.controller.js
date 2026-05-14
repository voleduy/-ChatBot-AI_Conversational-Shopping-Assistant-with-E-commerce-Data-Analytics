'use strict';

const dashboardService = require('../services/dashboard.service');
const asyncHandler     = require('../utils/asyncHandler');
const ApiResponse      = require('../utils/apiResponse');

/**
 * GET /api/dashboard/stats
 */
const getStats = asyncHandler(async (_req, res) => {
  const stats = await dashboardService.getStats();
  return ApiResponse.ok(res, 'Dashboard stats retrieved', stats);
});

/**
 * GET /api/dashboard/user-trend
 * Query: days (default 7)
 */
const getUserRegistrationTrend = asyncHandler(async (req, res) => {
  const { days } = req.query;
  const trend = await dashboardService.getUserRegistrationTrend(days);
  return ApiResponse.ok(res, 'User registration trend retrieved', trend);
});

/**
 * GET /api/search/top-keywords
 * Query: limit (default 10)
 */
const getTopKeywords = asyncHandler(async (req, res) => {
  const { limit } = req.query;
  const keywords = await dashboardService.getTopKeywords(limit);
  return ApiResponse.ok(res, 'Top keywords retrieved', keywords);
});

/**
 * GET /api/search/trends
 * Query: days (default 7)
 */
const getSearchTrends = asyncHandler(async (req, res) => {
  const { days } = req.query;
  const trends = await dashboardService.getSearchTrends(days);
  return ApiResponse.ok(res, 'Search trends retrieved', trends);
});

module.exports = { getStats, getUserRegistrationTrend, getTopKeywords, getSearchTrends };

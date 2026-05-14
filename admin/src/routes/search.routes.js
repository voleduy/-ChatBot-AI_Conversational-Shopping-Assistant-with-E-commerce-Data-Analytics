'use strict';

const { Router } = require('express');
const { getTopKeywords, getSearchTrends } = require('../controllers/dashboard.controller');
const { verifyTokenMiddleware, isAdmin }  = require('../middlewares/auth');
const SearchLog = require('../models/SearchLog');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse  = require('../utils/apiResponse');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

// POST /api/search/log  — record a search keyword in the DB
router.post('/log', asyncHandler(async (req, res) => {
  const { keyword, user_id } = req.body;
  if (!keyword || !keyword.trim()) {
    return ApiResponse.badRequest(res, 'keyword is required');
  }
  const log = await SearchLog.create({
    keyword: keyword.trim().toLowerCase(),
    user_id: user_id || null,
    timestamp: new Date(),
  });
  return ApiResponse.created(res, 'Search logged', log.toObject());
}));

// GET /api/search/top-keywords
router.get('/top-keywords', getTopKeywords);

// GET /api/search/trends
router.get('/trends', getSearchTrends);

module.exports = router;

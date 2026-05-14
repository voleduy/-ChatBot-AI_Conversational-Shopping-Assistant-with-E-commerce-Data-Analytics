'use strict';

const reviewService = require('../services/review.service');
const asyncHandler  = require('../utils/asyncHandler');
const ApiResponse   = require('../utils/apiResponse');

/**
 * GET /api/reviews
 * Query: page, limit, product_id, user_id
 */
const getReviews = asyncHandler(async (req, res) => {
  const { page, limit, product_id, user_id } = req.query;
  const { docs, meta } = await reviewService.getReviews({ page, limit, product_id, user_id });
  return ApiResponse.ok(res, 'Reviews retrieved', docs, meta);
});

/**
 * DELETE /api/reviews/:id
 */
const deleteReview = asyncHandler(async (req, res) => {
  await reviewService.deleteReview(req.params.id);
  return ApiResponse.ok(res, 'Review deleted successfully');
});

module.exports = { getReviews, deleteReview };

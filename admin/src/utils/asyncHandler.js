'use strict';

/**
 * Wraps an async route handler and forwards errors to next().
 * Eliminates repetitive try/catch in every controller.
 * @param {Function} fn
 * @returns {Function}
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;

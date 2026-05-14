'use strict';

const mongoose       = require('mongoose');
const productService = require('../services/product.service');
const asyncHandler   = require('../utils/asyncHandler');
const ApiResponse    = require('../utils/apiResponse');
const validate       = require('../middlewares/validate');
const { updateProductSchema, createProductSchema } = require('../utils/validators');

/** Validate MongoDB ObjectId param — return 400 early if invalid */
const assertValidId = (res, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    ApiResponse.badRequest(res, `Invalid product ID: ${id}`);
    return false;
  }
  return true;
};

/**
 * GET /api/products
 * Query: page, limit, category, approval_status, is_active, search
 */
const getProducts = asyncHandler(async (req, res) => {
  const { page, limit, category, approval_status, is_active, search } = req.query;
  const { docs, meta } = await productService.getProducts({
    page, limit, category, approval_status, is_active, search,
  });
  return ApiResponse.ok(res, 'Products retrieved', docs, meta);
});

/**
 * GET /api/products/:id
 */
const getProductById = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const product = await productService.getProductById(req.params.id);
  return ApiResponse.ok(res, 'Product retrieved', product);
});

/**
 * POST /api/products
 * Body: { name, description, category, price, origin, owner_id, images }
 */
const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  return ApiResponse.created(res, 'Product created', product);
});

/**
 * PATCH /api/products/:id/approve
 */
const approveProduct = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const product = await productService.approveProduct(req.params.id);
  return ApiResponse.ok(res, 'Product approved', product);
});

/**
 * PATCH /api/products/:id/reject
 */
const rejectProduct = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const product = await productService.rejectProduct(req.params.id);
  return ApiResponse.ok(res, 'Product rejected', product);
});

/**
 * PATCH /api/products/:id/toggle-active
 */
const toggleActive = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const product = await productService.toggleActive(req.params.id);
  const state   = product.is_active ? 'activated' : 'deactivated';
  return ApiResponse.ok(res, `Product ${state}`, product);
});

/**
 * PUT /api/products/:id
 */
const updateProduct = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  const product = await productService.updateProduct(req.params.id, req.body);
  return ApiResponse.ok(res, 'Product updated', product);
});

/**
 * DELETE /api/products/:id
 */
const deleteProduct = asyncHandler(async (req, res) => {
  if (!assertValidId(res, req.params.id)) return;
  await productService.deleteProduct(req.params.id);
  return ApiResponse.ok(res, 'Product deleted successfully');
});

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  approveProduct,
  rejectProduct,
  toggleActive,
  updateProduct,
  deleteProduct,
};

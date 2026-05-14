'use strict';

const categoryService = require('../services/category.service');
const asyncHandler    = require('../utils/asyncHandler');
const ApiResponse     = require('../utils/apiResponse');

const getCategories = asyncHandler(async (_req, res) => {
  const categories = await categoryService.getAll();
  return ApiResponse.ok(res, 'Categories retrieved', categories);
});

const getCategoryById = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.params.id);
  return ApiResponse.ok(res, 'Category retrieved', category);
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  return ApiResponse.created(res, 'Category created', category);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body);
  return ApiResponse.ok(res, 'Category updated', category);
});

const deleteCategory = asyncHandler(async (req, res) => {
  await categoryService.delete(req.params.id);
  return ApiResponse.ok(res, 'Category deleted successfully');
});

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};

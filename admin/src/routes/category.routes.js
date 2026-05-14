'use strict';

const { Router } = require('express');
const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/category.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');
const validate   = require('../middlewares/validate');
const { createCategorySchema, updateCategorySchema } = require('../utils/validators');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

router.get('/',      getCategories);
router.get('/:id',   getCategoryById);
router.post('/',     validate(createCategorySchema), createCategory);
router.put('/:id',   validate(updateCategorySchema), updateCategory);
router.delete('/:id', deleteCategory);

module.exports = router;

'use strict';

const { Router } = require('express');
const {
  getProducts,
  getProductById,
  createProduct,
  approveProduct,
  rejectProduct,
  toggleActive,
  updateProduct,
  deleteProduct,
} = require('../controllers/product.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');
const validate   = require('../middlewares/validate');
const { updateProductSchema, createProductSchema } = require('../utils/validators');

const router = Router();

// All product routes require admin auth
router.use(verifyTokenMiddleware, isAdmin);

router.get('/',                    getProducts);
router.get('/:id',                 getProductById);
router.post('/',                   validate(createProductSchema), createProduct);
router.patch('/:id/approve',       approveProduct);
router.patch('/:id/reject',        rejectProduct);
router.patch('/:id/toggle-active', toggleActive);
router.put('/:id',                 validate(updateProductSchema), updateProduct);
router.delete('/:id',              deleteProduct);

module.exports = router;

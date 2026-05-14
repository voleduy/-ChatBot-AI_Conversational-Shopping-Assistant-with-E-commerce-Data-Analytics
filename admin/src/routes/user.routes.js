'use strict';

const { Router } = require('express');
const {
  getUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
} = require('../controllers/user.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');
const validate   = require('../middlewares/validate');
const { updateUserStatusSchema } = require('../utils/validators');

const router = Router();

// All user routes require admin auth
router.use(verifyTokenMiddleware, isAdmin);

// GET /api/users
router.get('/', getUsers);

// GET /api/users/:id
router.get('/:id', getUserById);

// PATCH /api/users/:id/status
router.patch('/:id/status', validate(updateUserStatusSchema), updateUserStatus);

// DELETE /api/users/:id
router.delete('/:id', deleteUser);

module.exports = router;

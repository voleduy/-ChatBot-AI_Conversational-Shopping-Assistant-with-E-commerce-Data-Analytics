'use strict';

const { Router } = require('express');
const { login, getMe }       = require('../controllers/auth.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');
const validate                = require('../middlewares/validate');
const { loginSchema }         = require('../utils/validators');

const router = Router();

// POST /api/auth/login
router.post('/login', validate(loginSchema), login);

// GET /api/auth/me  (protected)
router.get('/me', verifyTokenMiddleware, isAdmin, getMe);

module.exports = router;

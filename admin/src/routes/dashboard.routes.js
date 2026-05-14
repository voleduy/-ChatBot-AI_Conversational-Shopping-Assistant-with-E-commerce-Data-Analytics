'use strict';

const { Router } = require('express');
const { getStats, getUserRegistrationTrend } = require('../controllers/dashboard.controller');
const { verifyTokenMiddleware, isAdmin }      = require('../middlewares/auth');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

// GET /api/dashboard/stats
router.get('/stats', getStats);

// GET /api/dashboard/user-trend?days=7
router.get('/user-trend', getUserRegistrationTrend);

module.exports = router;

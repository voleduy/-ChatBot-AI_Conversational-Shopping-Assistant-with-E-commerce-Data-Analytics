'use strict';

const { Router } = require('express');
const { getAllClickLogs, getClickSummary } = require('../controllers/clicklog.controller');
const { verifyTokenMiddleware, isAdmin }   = require('../middlewares/auth');

const router = Router();

// Tất cả endpoint clicklog yêu cầu admin role
router.use(verifyTokenMiddleware, isAdmin);

// GET /api/clicklogs/summary  (đặt TRƯỚC /:something để khớp đúng)
router.get('/summary', getClickSummary);

// GET /api/clicklogs
router.get('/', getAllClickLogs);

module.exports = router;

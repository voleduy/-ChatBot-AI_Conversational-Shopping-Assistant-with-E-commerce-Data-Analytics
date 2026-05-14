'use strict';

const { Router } = require('express');
const {
  getAllConversations,
  getConversationsByUser,
} = require('../controllers/conversation.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

// GET /api/conversations
router.get('/', getAllConversations);

// GET /api/conversations/:user_id
router.get('/:user_id', getConversationsByUser);

module.exports = router;

'use strict';

const { Router } = require('express');
const {
  createNotification,
  getNotifications,
  markAsRead,
} = require('../controllers/notification.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');
const validate   = require('../middlewares/validate');
const { createNotificationSchema } = require('../utils/validators');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

router.post('/',         validate(createNotificationSchema), createNotification);
router.get('/',          getNotifications);
router.patch('/:id/read', markAsRead);

module.exports = router;

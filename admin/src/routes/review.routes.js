'use strict';

const { Router } = require('express');
const { getReviews, deleteReview } = require('../controllers/review.controller');
const { verifyTokenMiddleware, isAdmin } = require('../middlewares/auth');

const router = Router();

router.use(verifyTokenMiddleware, isAdmin);

router.get('/',      getReviews);
router.delete('/:id', deleteReview);

module.exports = router;

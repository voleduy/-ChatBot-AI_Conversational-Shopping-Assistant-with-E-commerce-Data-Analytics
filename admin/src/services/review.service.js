'use strict';

const Review       = require('../models/Review');
const { paginate } = require('../utils/paginate');

class ReviewService {
  async getReviews({ page, limit, product_id, user_id }) {
    const filter = {};
    if (product_id) filter.product_id = product_id;
    if (user_id)    filter.user_id    = user_id;

    return paginate(Review, filter, {
      page,
      limit,
      sort:     { created_at: -1 },
      populate: [
        { path: 'user_id',    select: 'email profile.full_name' },
        { path: 'product_id', select: 'name' },
      ],
    });
  }

  async deleteReview(id) {
    const review = await Review.findByIdAndDelete(id);
    if (!review) throw Object.assign(new Error('Review not found'), { statusCode: 404 });
    return true;
  }
}

module.exports = new ReviewService();

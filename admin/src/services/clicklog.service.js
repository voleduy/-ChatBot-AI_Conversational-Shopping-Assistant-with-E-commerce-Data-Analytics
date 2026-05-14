'use strict';

const ClickLog = require('../models/ClickLog');
const { paginate } = require('../utils/paginate');

class ClickLogService {
  /**
   * List click logs với filter tùy chọn.
   * @param {object} opts - { page, limit, user_id?, product_id?, platform?, from?, to? }
   */
  async getAll({ page, limit, user_id, product_id, platform, from, to } = {}) {
    const filter = {};
    if (user_id)    filter.user_id    = user_id;
    if (product_id) filter.product_id = product_id;
    if (platform)   filter['product_snapshot.platform'] = platform;

    if (from || to) {
      filter.timestamp = {};
      if (from) filter.timestamp.$gte = new Date(from);
      if (to)   filter.timestamp.$lte = new Date(to);
    }

    return paginate(ClickLog, filter, {
      page,
      limit,
      sort:     { timestamp: -1 },
      populate: { path: 'user_id', select: 'email profile.full_name' },
    });
  }

  /**
   * Tổng quan: tổng click, click 7 ngày, top sản phẩm, top user, breakdown nền tảng.
   */
  async getSummary() {
    const now = new Date();
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalClicks,
      clicks7d,
      uniqueProducts,
      topProducts,
      topUsers,
      byPlatform,
    ] = await Promise.all([
      ClickLog.countDocuments({}),
      ClickLog.countDocuments({ timestamp: { $gte: last7d } }),
      ClickLog.distinct('product_id').then(arr => arr.length),

      // Top 10 sản phẩm được click nhiều nhất
      ClickLog.aggregate([
        {
          $group: {
            _id:      '$product_id',
            count:    { $sum: 1 },
            name:     { $last: '$product_snapshot.name' },
            price:    { $last: '$product_snapshot.price' },
            platform: { $last: '$product_snapshot.platform' },
            image:    { $last: '$product_snapshot.image' },
            last_click: { $max: '$timestamp' },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),

      // Top 10 user click nhiều nhất
      ClickLog.aggregate([
        { $match: { user_id: { $ne: null } } },
        { $group: { _id: '$user_id', count: { $sum: 1 }, last_click: { $max: '$timestamp' } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from:         'user',
            localField:   '_id',
            foreignField: '_id',
            as:           'user',
          },
        },
        { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id:        1,
            count:      1,
            last_click: 1,
            email:      '$user.email',
            full_name:  '$user.profile.full_name',
          },
        },
      ]),

      // Breakdown theo platform
      ClickLog.aggregate([
        { $group: { _id: '$product_snapshot.platform', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    return {
      totals: {
        total_clicks:    totalClicks,
        clicks_7d:       clicks7d,
        unique_products: uniqueProducts,
      },
      top_products: topProducts,
      top_users:    topUsers,
      by_platform:  byPlatform.map(p => ({ platform: p._id || 'unknown', count: p.count })),
    };
  }
}

module.exports = new ClickLogService();

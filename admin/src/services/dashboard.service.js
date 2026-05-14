'use strict';

const User       = require('../models/User');
const Product    = require('../models/Product');
const Review     = require('../models/Review');
const SearchLog  = require('../models/SearchLog');

class DashboardService {
  /**
   * Aggregate key platform statistics — all from DB.
   */
  async getStats() {
    const [
      totalUsers,
      totalProducts,
      totalReviews,
      pendingApprovals,
      activeUsers,
      bannedUsers,
    ] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Review.countDocuments(),
      Product.countDocuments({ approval_status: 'pending' }),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: 'banned' }),
    ]);

    if (process.env.NODE_ENV !== 'production') {
      console.log('[DB] DashboardService.getStats completed');
    }

    return {
      totalUsers,
      totalProducts,
      totalReviews,
      pendingApprovals,
      activeUsers,
      bannedUsers,
    };
  }

  /**
   * User registration trend: daily registrations over the last N days.
   * Returns real DB data — no mock values.
   * @param {number} days - number of days to look back (default 7)
   */
  async getUserRegistrationTrend(days = 7) {
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));
    since.setHours(0, 0, 0, 0);

    const raw = await User.aggregate([
      { $match: { created_at: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } },
          users: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', users: 1 } },
    ]);

    // Fill in missing days with 0 so the chart always has N points
    const result = [];
    for (let i = parseInt(days) - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const found   = raw.find((r) => r.date === dateStr);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      result.push({ name: dayName, date: dateStr, users: found ? found.users : 0 });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DB] DashboardService.getUserRegistrationTrend since=${since.toISOString()}`);
    }

    return result;
  }

  /**
   * Top N searched keywords — from SearchLog collection.
   */
  async getTopKeywords(limit = 10) {
    return SearchLog.aggregate([
      { $group: { _id: '$keyword', count: { $sum: 1 } } },
      { $sort:  { count: -1 } },
      { $limit: parseInt(limit) },
      { $project: { _id: 0, keyword: '$_id', count: 1 } },
    ]);
  }

  /**
   * Search trend: daily volume over the last N days — from SearchLog collection.
   */
  async getSearchTrends(days = 7) {
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    return SearchLog.aggregate([
      { $match: { timestamp: { $gte: since } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$timestamp' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort:    { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } },
    ]);
  }
}

module.exports = new DashboardService();

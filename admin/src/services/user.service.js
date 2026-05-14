'use strict';

const User         = require('../models/User');
const { paginate } = require('../utils/paginate');

class UserService {
  /**
   * List users with pagination and filters — all data from DB.
   * Server-side search across email and profile.full_name.
   */
  async getUsers({ page, limit, role, status, search }) {
    const filter = {};
    if (role)   filter.role   = role;
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { email:              { $regex: search, $options: 'i' } },
        { 'profile.full_name': { $regex: search, $options: 'i' } },
      ];
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log('[DB] User.getUsers filter:', JSON.stringify(filter));
    }

    return paginate(User, filter, {
      page,
      limit,
      sort:   { created_at: -1 },
      select: '-password',
    });
  }

  /**
   * Get a single user by ID.
   */
  async getUserById(id) {
    const user = await User.findById(id).select('-password').lean();
    if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
    return user;
  }

  /**
   * Ban or unban a user.
   * @param {string} id
   * @param {'active'|'banned'} status
   */
  async updateUserStatus(id, status) {
    const user = await User.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    ).select('-password').lean();

    if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
    return user;
  }

  /**
   * Permanently delete a user.
   */
  async deleteUser(id) {
    const user = await User.findByIdAndDelete(id);
    if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });
    return true;
  }
}

module.exports = new UserService();

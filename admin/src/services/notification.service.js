'use strict';

const Notification = require('../models/Notification');
const { paginate } = require('../utils/paginate');

class NotificationService {
  async create(data) {
    const notification = await Notification.create(data);
    return notification.toObject();
  }

  async getNotifications({ page, limit, user_id, is_read }) {
    const filter = {};
    if (user_id)            filter.user_id = user_id;
    if (is_read !== undefined) filter.is_read = is_read === 'true' || is_read === true;

    return paginate(Notification, filter, {
      page,
      limit,
      sort:     { created_at: -1 },
      populate: { path: 'user_id', select: 'email profile.full_name' },
    });
  }

  async markAsRead(id) {
    const notification = await Notification.findByIdAndUpdate(
      id,
      { is_read: true },
      { new: true }
    ).lean();
    if (!notification) throw Object.assign(new Error('Notification not found'), { statusCode: 404 });
    return notification;
  }
}

module.exports = new NotificationService();

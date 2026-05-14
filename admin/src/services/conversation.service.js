'use strict';

const Conversation = require('../models/Conversation');
const { paginate } = require('../utils/paginate');

class ConversationService {
  async getAll({ page, limit }) {
    return paginate(Conversation, {}, {
      page,
      limit,
      sort:     { created_at: -1 },
      populate: { path: 'user_id', select: 'email profile.full_name' },
    });
  }

  async getByUserId(user_id, { page, limit }) {
    return paginate(Conversation, { user_id }, {
      page,
      limit,
      sort: { created_at: -1 },
    });
  }
}

module.exports = new ConversationService();

'use strict';

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role:    { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    user_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'User is required'],
    },
    session_id: {
      type:     String,
      required: [true, 'Session ID is required'],
      trim:     true,
    },
    title: { type: String, default: '' },              // tiêu đề cho Recents
    last_active: { type: Date, default: Date.now },    // sắp xếp Recents
    messages: [messageSchema],
    created_at: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    versionKey: false,
    strict: false,                                     // chấp nhận field thêm từ Flask
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
conversationSchema.index({ user_id: 1 });
conversationSchema.index({ session_id: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);

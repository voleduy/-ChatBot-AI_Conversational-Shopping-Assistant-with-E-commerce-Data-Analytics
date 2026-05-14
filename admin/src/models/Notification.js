'use strict';

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'User is required'],
    },
    title: {
      type:     String,
      required: [true, 'Title is required'],
      trim:     true,
    },
    message: {
      type:     String,
      required: [true, 'Message is required'],
      trim:     true,
    },
    type: {
      type:    String,
      enum:    ['info', 'warning', 'success', 'error', 'promotion'],
      default: 'info',
    },
    is_read: {
      type:    Boolean,
      default: false,
    },
    created_at: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
notificationSchema.index({ user_id: 1 });
notificationSchema.index({ is_read: 1 });

module.exports = mongoose.model('Notification', notificationSchema);

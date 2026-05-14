'use strict';

const mongoose = require('mongoose');

const searchLogSchema = new mongoose.Schema(
  {
    user_id: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null, // allow anonymous searches
    },
    keyword: {
      type:     String,
      required: [true, 'Keyword is required'],
      trim:     true,
      lowercase: true,
    },
    timestamp: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
searchLogSchema.index({ keyword: 1 });
searchLogSchema.index({ timestamp: -1 });
searchLogSchema.index({ user_id: 1 });

module.exports = mongoose.model('SearchLog', searchLogSchema);

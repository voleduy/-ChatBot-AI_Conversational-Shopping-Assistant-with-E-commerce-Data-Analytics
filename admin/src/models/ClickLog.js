'use strict';

/**
 * ClickLog model — chỉ ĐỌC từ admin.
 * Chatbot Flask ghi vào collection này.
 * Schema chỉ định nghĩa các field admin quan tâm + strict:false để không drop field thêm.
 */
const mongoose = require('mongoose');

const productSnapshotSchema = new mongoose.Schema(
  {
    name:     { type: String, default: '' },
    price:    { type: Number, default: 0 },
    platform: { type: String, default: '' },
    image:    { type: String, default: '' },
    url:      { type: String, default: '' },
    category: { type: String, default: '' },
  },
  { _id: false }
);

const clickLogSchema = new mongoose.Schema(
  {
    user_id: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },
    product_id:       { type: String, required: true },
    product_snapshot: { type: productSnapshotSchema, default: {} },
    session_id:       { type: String, default: '' },
    timestamp:        { type: Date,   default: Date.now },
  },
  {
    collection: 'clicklogs',   // đúng tên collection Flask ghi
    timestamps: false,
    versionKey: false,
    strict:     false,
  }
);

// ── Indexes ──────────────────────────────────────────────────────────────────
clickLogSchema.index({ user_id: 1, timestamp: -1 });
clickLogSchema.index({ product_id: 1 });
clickLogSchema.index({ timestamp: -1 });

module.exports = mongoose.model('ClickLog', clickLogSchema);

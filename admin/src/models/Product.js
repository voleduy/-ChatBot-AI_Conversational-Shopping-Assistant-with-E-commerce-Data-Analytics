'use strict';

const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, 'Product name is required'],
      trim:     true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    description: {
      type:    String,
      default: '',
      trim:    true,
    },
    category: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Category',
      required: [true, 'Category is required'],
    },
    price: {
      type:    Number,
      required: [true, 'Price is required'],
      min:     [0, 'Price cannot be negative'],
    },
    origin: {
      type:    String,
      trim:    true,
      default: '',
    },
    owner_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'Owner is required'],
    },
    approval_status: {
      type:    String,
      enum:    ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    is_active: {
      type:    Boolean,
      default: true,
    },
    images: [{ type: String }],
    created_at: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
productSchema.index({ category: 1 });
productSchema.index({ approval_status: 1 });
productSchema.index({ owner_id: 1 });
productSchema.index({ is_active: 1 });
productSchema.index({ name: 'text', description: 'text' }); // full-text search

module.exports = mongoose.model('Product', productSchema);

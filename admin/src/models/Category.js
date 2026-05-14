'use strict';

const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: [true, 'Category name is required'],
      trim:     true,
      unique:   true,
    },
    slug: {
      type:     String,
      required: [true, 'Slug is required'],
      unique:   true,
      lowercase: true,
      trim:     true,
    },
    parent_id: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Category',
      default: null,
    },
    is_active: {
      type:    Boolean,
      default: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
// slug is already indexed via unique:true on the field definition
categorySchema.index({ parent_id: 1 });

module.exports = mongoose.model('Category', categorySchema);

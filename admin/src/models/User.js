'use strict';

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const profileSchema = new mongoose.Schema(
  {
    full_name: { type: String, trim: true, default: '' },
    avatar:    { type: String, default: '' },
    phone:     { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: {
      type:     String,
      required: [true, 'Email is required'],
      unique:   true,
      lowercase: true,
      trim:     true,
      match:    [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    password: {
      type:     String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select:   false, // never returned by default
    },
    profile: {
      type:    profileSchema,
      default: {},
    },
    role: {
      type:    String,
      enum:    ['user', 'seller', 'admin'],
      default: 'user',
    },
    status: {
      type:    String,
      enum:    ['active', 'banned', 'inactive'],
      default: 'active',
    },
    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref:  'Product',
      },
    ],
    created_at: { type: Date, default: Date.now },
  },
  {
    collection: 'user',
    timestamps: false,
    versionKey: false,
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
// email is already indexed via unique:true on the field definition

// ── Pre-save hook: hash password ──────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const rounds   = parseInt(process.env.BCRYPT_ROUNDS) || 12;
  this.password  = await bcrypt.hash(this.password, rounds);
  next();
});

// ── Instance method: compare password ────────────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// ── Remove password from JSON output ─────────────────────────────────────────
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);

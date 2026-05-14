'use strict';

/**
 * Seed script — creates a default admin user.
 * Usage: node src/utils/seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('../models/User');

const seedAdmin = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const existing = await User.findOne({ email: 'admin@dashboard.com' });
  if (existing) {
    console.log('ℹ️  Admin user already exists');
    process.exit(0);
  }

  const admin = await User.create({
    email:    'admin@dashboard.com',
    password: 'Admin@12345',  // will be hashed by pre-save hook
    role:     'admin',
    status:   'active',
    profile:  { full_name: 'Super Admin' },
  });

  console.log(`🎉 Admin user created: ${admin.email}`);
  console.log('   Password: Admin@12345');
  process.exit(0);
};

seedAdmin().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});

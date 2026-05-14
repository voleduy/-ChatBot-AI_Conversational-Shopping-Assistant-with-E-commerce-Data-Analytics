'use strict';

const bcrypt      = require('bcryptjs');
const User        = require('../models/User');
const { signToken } = require('../utils/jwt');

class AuthService {
  /**
   * Login admin user and return JWT.
   * Single DB query — fetches with password, compares inline, then strips it.
   * @param {string} email
   * @param {string} password
   * @returns {{ user: object, token: string }}
   */
  async adminLogin(email, password) {
    if (!email || !password) {
      throw Object.assign(new Error('Email and password are required'), { statusCode: 400 });
    }

    // Single query — select +password so we can compare
    const userDoc = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!userDoc) throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 });

    if (userDoc.role !== 'admin') {
      throw Object.assign(new Error('Admin access only'), { statusCode: 403 });
    }
    if (userDoc.status === 'banned') {
      throw Object.assign(new Error('Account is banned'), { statusCode: 403 });
    }

    const isMatch = await bcrypt.compare(password, userDoc.password);
    if (!isMatch) throw Object.assign(new Error('Invalid credentials'), { statusCode: 401 });

    const token = signToken({ id: userDoc._id, role: userDoc.role });

    // Return safe user (no password)
    const safeUser = userDoc.toObject();
    delete safeUser.password;

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[AUTH] Admin login: ${userDoc.email} at ${new Date().toISOString()}`);
    }

    return { user: safeUser, token };
  }
}

module.exports = new AuthService();

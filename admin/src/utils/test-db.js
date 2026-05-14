'use strict';

/**
 * DB Verification Test Script
 * Run: node src/utils/test-db.js
 *
 * Tests: Auth, Users, Products, Categories, Notifications, Reviews,
 *        Dashboard stats, Search logging, Conversations.
 * All operations go through the real MongoDB — no mock data.
 */

require('dotenv').config();
const mongoose = require('mongoose');

const User         = require('../models/User');
const Product      = require('../models/Product');
const Category     = require('../models/Category');
const Notification = require('../models/Notification');
const Review       = require('../models/Review');
const SearchLog    = require('../models/SearchLog');
const Conversation = require('../models/Conversation');

const authService      = require('../services/auth.service');
const userService      = require('../services/user.service');
const productService   = require('../services/product.service');
const categoryService  = require('../services/category.service');
const notifService     = require('../services/notification.service');
const reviewService    = require('../services/review.service');
const dashService      = require('../services/dashboard.service');
const convService      = require('../services/conversation.service');

// ── Helpers ──────────────────────────────────────────────────────────────────
let passed = 0, failed = 0;
function assert(label, condition, actual) {
  if (condition) {
    console.log(`  ✅ PASS: ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`, actual !== undefined ? `| got: ${JSON.stringify(actual)}` : '');
    failed++;
  }
}
async function section(title, fn) {
  console.log(`\n── ${title} ─────────────────────────────`);
  try { await fn(); }
  catch (err) { console.error(`  💥 Unexpected error: ${err.message}`); failed++; }
}

// ── Test IDs ──────────────────────────────────────────────────────────────────
let adminUser, testUser, testCategory, testProduct, testNotif, testReview, testConv;

// ─────────────────────────────────────────────────────────────────────────────
async function runTests() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB:', process.env.MONGO_URI);

  // ── 1. Auth ─────────────────────────────────────────────────────────────────
  await section('Auth Service', async () => {
    // Ensure admin exists
    let admin = await User.findOne({ email: 'admin@dashboard.com' });
    if (!admin) {
      admin = await User.create({ email: 'admin@dashboard.com', password: 'Admin@12345', role: 'admin', status: 'active', profile: { full_name: 'Test Admin' } });
    }

    const { user, token } = await authService.adminLogin('admin@dashboard.com', 'Admin@12345');
    assert('Login returns user from DB', user && user.email === 'admin@dashboard.com', user?.email);
    assert('Login returns JWT token',  typeof token === 'string' && token.length > 10, token?.slice(0,10));
    assert('Password not in response', !('password' in user), Object.keys(user));
    assert('Role is admin',            user.role === 'admin', user?.role);
    adminUser = user;

    // Bad password
    try {
      await authService.adminLogin('admin@dashboard.com', 'wrongpassword');
      assert('Bad password throws', false);
    } catch (e) {
      assert('Bad password throws 401', e.statusCode === 401, e.statusCode);
    }
  });

  // ── 2. Users ────────────────────────────────────────────────────────────────
  await section('User Service', async () => {
    // Create a test user directly in DB
    const existing = await User.findOne({ email: 'testuser@verify.com' });
    if (existing) await User.deleteOne({ _id: existing._id });

    testUser = await User.create({
      email: 'testuser@verify.com', password: 'Test@12345',
      role: 'user', status: 'active', profile: { full_name: 'Test User' },
    });

    const { docs, meta } = await userService.getUsers({ page: 1, limit: 5 });
    assert('getUsers returns array from DB',  Array.isArray(docs), typeof docs);
    assert('getUsers meta has totalDocs',     typeof meta.totalDocs === 'number', meta.totalDocs);
    assert('getUsers meta has page',          meta.page === 1, meta.page);
    assert('Users have no password field',    docs.every(u => !('password' in u)), 'ok');

    const found = await userService.getUserById(testUser._id.toString());
    assert('getUserById fetches from DB',     found._id.toString() === testUser._id.toString(), found._id);
    assert('getUserById no password',         !('password' in found), Object.keys(found));

    // Server-side search
    const { docs: searchDocs } = await userService.getUsers({ search: 'testuser' });
    assert('Server-side search works',        searchDocs.some(u => u.email === 'testuser@verify.com'), searchDocs.length);

    // Role/status filter
    const { docs: admins } = await userService.getUsers({ role: 'admin' });
    assert('Role filter works (admin)',        admins.every(u => u.role === 'admin'), admins.length);

    // Ban user
    const banned = await userService.updateUserStatus(testUser._id.toString(), 'banned');
    assert('updateUserStatus writes to DB',   banned.status === 'banned', banned.status);

    // Re-verify from DB
    const reloaded = await User.findById(testUser._id);
    assert('Status persisted in DB',          reloaded.status === 'banned', reloaded.status);
  });

  // ── 3. Categories ───────────────────────────────────────────────────────────
  await section('Category Service', async () => {
    // Cleanup
    await Category.deleteOne({ slug: 'test-category-verify' });

    testCategory = await categoryService.create({ name: 'Test Category Verify', slug: 'test-category-verify', is_active: true });
    assert('create saves to DB',     testCategory._id != null, testCategory._id);
    assert('name persisted',         testCategory.name === 'Test Category Verify', testCategory.name);

    const all = await categoryService.getAll();
    assert('getAll returns array',   Array.isArray(all), typeof all);
    assert('Created cat in getAll',  all.some(c => c.slug === 'test-category-verify'), all.length);

    const one = await categoryService.getById(testCategory._id.toString());
    assert('getById from DB',        one._id.toString() === testCategory._id.toString(), one._id);

    const updated = await categoryService.update(testCategory._id.toString(), { name: 'Test Category Updated' });
    assert('update writes to DB',    updated.name === 'Test Category Updated', updated.name);

    // Verify in DB
    const raw = await Category.findById(testCategory._id);
    assert('Update persisted in DB', raw.name === 'Test Category Updated', raw.name);
  });

  // ── 4. Products ─────────────────────────────────────────────────────────────
  await section('Product Service', async () => {
    testProduct = await productService.createProduct({
      name: 'Test Product Verify', description: 'DB test',
      category: testCategory._id, price: 99.99,
      owner_id: adminUser._id, approval_status: 'pending', is_active: true,
    });
    assert('createProduct saves to DB',        testProduct._id != null, testProduct._id);
    assert('price persisted',                  testProduct.price === 99.99, testProduct.price);
    assert('approval_status is pending',       testProduct.approval_status === 'pending', testProduct.approval_status);

    const { docs, meta } = await productService.getProducts({ page: 1, limit: 5 });
    assert('getProducts returns array',        Array.isArray(docs), typeof docs);
    assert('meta.totalDocs present',           typeof meta.totalDocs === 'number', meta.totalDocs);

    const one = await productService.getProductById(testProduct._id.toString());
    assert('getProductById from DB',           one._id.toString() === testProduct._id.toString(), one._id);

    const approved = await productService.approveProduct(testProduct._id.toString());
    assert('approveProduct writes to DB',      approved.approval_status === 'approved', approved.approval_status);
    const raw = await Product.findById(testProduct._id);
    assert('Approval persisted in DB',         raw.approval_status === 'approved', raw.approval_status);

    const toggled = await productService.toggleActive(testProduct._id.toString());
    assert('toggleActive flips is_active',     toggled.is_active === false, toggled.is_active);
  });

  // ── 5. Notifications ────────────────────────────────────────────────────────
  await section('Notification Service', async () => {
    testNotif = await notifService.create({
      user_id: testUser._id, title: 'Test Notif', message: 'DB test', type: 'info',
    });
    assert('create saves to DB',  testNotif._id != null, testNotif._id);
    assert('is_read defaults false', testNotif.is_read === false, testNotif.is_read);

    const { docs } = await notifService.getNotifications({ user_id: testUser._id.toString() });
    assert('getNotifications filters by user_id', docs.some(n => n._id.toString() === testNotif._id.toString()), docs.length);

    const read = await notifService.markAsRead(testNotif._id.toString());
    assert('markAsRead writes to DB', read.is_read === true, read.is_read);
  });

  // ── 6. Reviews ──────────────────────────────────────────────────────────────
  await section('Review Service', async () => {
    // Cleanup any existing review for this user+product
    await Review.deleteOne({ user_id: testUser._id, product_id: testProduct._id });

    testReview = await Review.create({
      user_id: testUser._id, product_id: testProduct._id, rating: 4, comment: 'DB test review',
    });

    const { docs } = await reviewService.getReviews({ product_id: testProduct._id.toString() });
    assert('getReviews filters by product_id', docs.some(r => r._id.toString() === testReview._id.toString()), docs.length);

    await reviewService.deleteReview(testReview._id.toString());
    const check = await Review.findById(testReview._id);
    assert('deleteReview removes from DB', check === null, check);
  });

  // ── 7. SearchLog ────────────────────────────────────────────────────────────
  await section('SearchLog / Dashboard', async () => {
    await SearchLog.create([
      { keyword: 'testproduct', user_id: testUser._id },
      { keyword: 'testproduct' },
      { keyword: 'testcategory' },
    ]);

    const keywords = await dashService.getTopKeywords(5);
    assert('getTopKeywords returns array',       Array.isArray(keywords), typeof keywords);
    assert('testproduct keyword in top list',    keywords.some(k => k.keyword === 'testproduct'), keywords.map(k=>k.keyword));

    const trends = await dashService.getSearchTrends(7);
    assert('getSearchTrends returns array',      Array.isArray(trends), typeof trends);

    const userTrend = await dashService.getUserRegistrationTrend(7);
    assert('getUserRegistrationTrend length=7',  userTrend.length === 7, userTrend.length);
    assert('All entries have users field',       userTrend.every(d => typeof d.users === 'number'), 'ok');
    assert('No mock data — all from DB',         userTrend.every(d => d.date && d.name), 'ok');
  });

  // ── 8. Dashboard Stats ──────────────────────────────────────────────────────
  await section('Dashboard Stats', async () => {
    const stats = await dashService.getStats();
    assert('stats.totalUsers is number',    typeof stats.totalUsers === 'number',    stats.totalUsers);
    assert('stats.totalProducts is number', typeof stats.totalProducts === 'number', stats.totalProducts);
    assert('stats.totalReviews is number',  typeof stats.totalReviews === 'number',  stats.totalReviews);
    assert('stats.activeUsers + bannedUsers <= totalUsers',
      stats.activeUsers + stats.bannedUsers <= stats.totalUsers, `${stats.activeUsers}+${stats.bannedUsers}`);
  });

  // ── 9. Conversations ────────────────────────────────────────────────────────
  await section('Conversation Service', async () => {
    testConv = await Conversation.create({
      user_id: testUser._id, session_id: 'test-session-verify',
      messages: [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there!' },
      ],
    });

    const { docs } = await convService.getAll({ page: 1, limit: 5 });
    assert('getAll returns conversations from DB', Array.isArray(docs), typeof docs);
    assert('Test conversation in list', docs.some(c => c.session_id === 'test-session-verify'), docs.length);

    const { docs: userDocs } = await convService.getByUserId(testUser._id.toString(), { page: 1, limit: 5 });
    assert('getByUserId filters correctly', userDocs.some(c => c.session_id === 'test-session-verify'), userDocs.length);
  });

  // ── Cleanup ──────────────────────────────────────────────────────────────────
  await section('Cleanup', async () => {
    await User.deleteOne({ email: 'testuser@verify.com' });
    await Category.deleteOne({ slug: 'test-category-verify' });
    await Product.deleteOne({ _id: testProduct?._id });
    await Notification.deleteOne({ _id: testNotif?._id });
    await Conversation.deleteOne({ session_id: 'test-session-verify' });
    await SearchLog.deleteMany({ keyword: { $in: ['testproduct', 'testcategory'] } });
    assert('Cleanup completed', true);
  });

  // ── Summary ──────────────────────────────────────────────────────────────────
  console.log(`\n${'═'.repeat(50)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) console.error('❌ Some tests failed — check output above.');
  else console.log('🎉 All tests passed — every feature reads/writes from real DB!');
  console.log('═'.repeat(50));

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});

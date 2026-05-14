'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./utils/db');
const errorHandler = require('./middlewares/errorHandler');
const { notFound } = require('./middlewares/notFound');

// ── Route imports ────────────────────────────────────────────────────────────
const authRoutes         = require('./routes/auth.routes');
const userRoutes         = require('./routes/user.routes');
const productRoutes      = require('./routes/product.routes');
const categoryRoutes     = require('./routes/category.routes');
const reviewRoutes       = require('./routes/review.routes');
const notificationRoutes = require('./routes/notification.routes');
const dashboardRoutes    = require('./routes/dashboard.routes');
const searchRoutes       = require('./routes/search.routes');
const conversationRoutes = require('./routes/conversation.routes');
const clickLogRoutes     = require('./routes/clicklog.routes');

const app = express();

// ── Connect Database ─────────────────────────────────────────────────────────
connectDB();

// ── Global Rate Limiter ───────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) =>
  res.json({ success: true, status: 'OK', timestamp: new Date().toISOString() })
);

// ── API Routes ────────────────────────────────────────────────────────────────
const API = '/api';
app.use(`${API}/auth`,          authRoutes);
app.use(`${API}/users`,         userRoutes);
app.use(`${API}/products`,      productRoutes);
app.use(`${API}/categories`,    categoryRoutes);
app.use(`${API}/reviews`,       reviewRoutes);
app.use(`${API}/notifications`, notificationRoutes);
app.use(`${API}/dashboard`,     dashboardRoutes);
app.use(`${API}/search`,        searchRoutes);
app.use(`${API}/conversations`, conversationRoutes);
app.use(`${API}/clicklogs`,     clickLogRoutes);

// ── Error Handling ────────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Admin Dashboard API running on port ${PORT} [${process.env.NODE_ENV}]`);
});

module.exports = app;

# Admin Dashboard API

A scalable, production-ready RESTful API for an e-commerce admin dashboard, built with **Node.js**, **Express.js**, **MongoDB (Mongoose)**, and **JWT Authentication**.

---

## 📁 Project Structure

```
e:\Admin dashboard\
├── .env                     # Environment variables (do NOT commit)
├── .env.example             # Environment template
├── .gitignore
├── package.json
└── src/
    ├── app.js               # Entry point — Express bootstrap
    ├── controllers/         # Request handlers (thin layer)
    │   ├── auth.controller.js
    │   ├── user.controller.js
    │   ├── product.controller.js
    │   ├── category.controller.js
    │   ├── review.controller.js
    │   ├── notification.controller.js
    │   ├── dashboard.controller.js
    │   └── conversation.controller.js
    ├── middlewares/         # Cross-cutting concerns
    │   ├── auth.js          # verifyToken + isAdmin
    │   ├── errorHandler.js  # Global error handler
    │   ├── notFound.js      # 404 handler
    │   └── validate.js      # Joi validation factory
    ├── models/              # Mongoose schemas
    │   ├── User.js
    │   ├── Product.js
    │   ├── Category.js
    │   ├── Review.js
    │   ├── Notification.js
    │   ├── SearchLog.js
    │   └── Conversation.js
    ├── routes/              # Express routers
    │   ├── auth.routes.js
    │   ├── user.routes.js
    │   ├── product.routes.js
    │   ├── category.routes.js
    │   ├── review.routes.js
    │   ├── notification.routes.js
    │   ├── dashboard.routes.js
    │   ├── search.routes.js
    │   └── conversation.routes.js
    ├── services/            # Business logic layer
    │   ├── auth.service.js
    │   ├── user.service.js
    │   ├── product.service.js
    │   ├── category.service.js
    │   ├── review.service.js
    │   ├── notification.service.js
    │   ├── dashboard.service.js
    │   └── conversation.service.js
    └── utils/               # Shared utilities
        ├── apiResponse.js   # Standardized response helper
        ├── asyncHandler.js  # Async error wrapper
        ├── db.js            # MongoDB connection
        ├── jwt.js           # JWT sign/verify
        ├── paginate.js      # Generic pagination
        ├── seed.js          # DB seeder (admin user)
        └── validators.js    # Joi schemas
```

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
```

### 3. Seed the admin user
```bash
node src/utils/seed.js
```

### 4. Start dev server
```bash
npm run dev
```

The API will be running at `http://localhost:5000`.

---

## Authentication

All admin routes require:
```
Authorization: Bearer <jwt_token>
```

**Login endpoint (public):**
```
POST /api/auth/login
Body: { "email": "admin@dashboard.com", "password": "Admin@12345" }
```

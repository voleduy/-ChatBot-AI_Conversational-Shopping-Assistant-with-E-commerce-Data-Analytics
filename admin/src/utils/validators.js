'use strict';

const Joi = require('joi');

// ── Auth ──────────────────────────────────────────────────────────────────────
const loginSchema = Joi.object({
  email:    Joi.string().email().required().label('Email'),
  password: Joi.string().min(1).required().label('Password'),
});

// ── User Status ───────────────────────────────────────────────────────────────
const updateUserStatusSchema = Joi.object({
  status: Joi.string().valid('active', 'banned', 'inactive').required().label('Status'),
});

// ── Category ──────────────────────────────────────────────────────────────────
const createCategorySchema = Joi.object({
  name:      Joi.string().trim().min(2).max(100).required().label('Name'),
  slug:      Joi.string().trim().min(2).max(120).lowercase().required().label('Slug'),
  parent_id: Joi.string().hex().length(24).allow(null, '').optional().label('Parent ID'),
  is_active: Joi.boolean().optional(),
});

const updateCategorySchema = Joi.object({
  name:      Joi.string().trim().min(2).max(100).optional().label('Name'),
  slug:      Joi.string().trim().min(2).max(120).lowercase().optional().label('Slug'),
  parent_id: Joi.string().hex().length(24).allow(null, '').optional().label('Parent ID'),
  is_active: Joi.boolean().optional(),
}).min(1);

// ── Notification ──────────────────────────────────────────────────────────────
const createNotificationSchema = Joi.object({
  user_id: Joi.string().hex().length(24).required().label('User ID'),
  title:   Joi.string().trim().min(1).max(200).required().label('Title'),
  message: Joi.string().trim().min(1).required().label('Message'),
  type:    Joi.string().valid('info', 'warning', 'success', 'error', 'promotion').optional(),
});

// ── Product Create ────────────────────────────────────────────────────────────
const createProductSchema = Joi.object({
  name:        Joi.string().trim().min(1).max(200).required().label('Name'),
  description: Joi.string().trim().optional().allow(''),
  category:    Joi.string().hex().length(24).required().label('Category'),
  price:       Joi.number().min(0).required().label('Price'),
  origin:      Joi.string().trim().optional().allow(''),
  owner_id:    Joi.string().hex().length(24).required().label('Owner ID'),
  images:      Joi.array().items(Joi.string().uri()).optional(),
  is_active:   Joi.boolean().optional(),
});

// ── Product Update ────────────────────────────────────────────────────────────
const updateProductSchema = Joi.object({
  name:        Joi.string().trim().max(200).optional(),
  description: Joi.string().trim().optional().allow(''),
  category:    Joi.string().hex().length(24).optional(),
  price:       Joi.number().min(0).optional(),
  origin:      Joi.string().trim().optional().allow(''),
  is_active:   Joi.boolean().optional(),
}).min(1);

module.exports = {
  loginSchema,
  updateUserStatusSchema,
  createCategorySchema,
  updateCategorySchema,
  createNotificationSchema,
  createProductSchema,
  updateProductSchema,
};

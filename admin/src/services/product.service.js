'use strict';

const Product      = require('../models/Product');
const { paginate } = require('../utils/paginate');

class ProductService {
  /**
   * List products with filters and pagination — all data from DB.
   */
  async getProducts({ page, limit, category, approval_status, is_active, search }) {
    const filter = {};
    if (category)        filter.category        = category;
    if (approval_status) filter.approval_status = approval_status;
    if (is_active !== undefined) filter.is_active = is_active === 'true' || is_active === true;
    if (search) filter.$text = { $search: search };

    if (process.env.NODE_ENV !== 'production') {
      console.log('[DB] Product.getProducts filter:', JSON.stringify(filter));
    }

    return paginate(Product, filter, {
      page,
      limit,
      sort:     { created_at: -1 },
      populate: [
        { path: 'category', select: 'name slug' },
        { path: 'owner_id', select: 'email profile.full_name' },
      ],
    });
  }

  async getProductById(id) {
    const product = await Product.findById(id)
      .populate('category', 'name slug')
      .populate('owner_id', 'email profile.full_name')
      .lean();
    if (!product) throw Object.assign(new Error('Product not found'), { statusCode: 404 });
    return product;
  }

  /**
   * Create a new product — saves to DB.
   */
  async createProduct(data) {
    const product = await Product.create(data);
    return product.toObject();
  }

  async approveProduct(id) {
    return this._updateApprovalStatus(id, 'approved');
  }

  async rejectProduct(id) {
    return this._updateApprovalStatus(id, 'rejected');
  }

  async _updateApprovalStatus(id, status) {
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { approval_status: status } },
      { new: true, runValidators: true }
    ).lean();
    if (!product) throw Object.assign(new Error('Product not found'), { statusCode: 404 });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DB] Product ${id} approval_status => ${status}`);
    }

    return product;
  }

  async toggleActive(id) {
    const product = await Product.findById(id);
    if (!product) throw Object.assign(new Error('Product not found'), { statusCode: 404 });
    product.is_active = !product.is_active;
    await product.save();

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DB] Product ${id} is_active => ${product.is_active}`);
    }

    return product.toObject();
  }

  async updateProduct(id, data) {
    // Use $set so only provided fields are updated
    const product = await Product.findByIdAndUpdate(id, { $set: data }, {
      new:          true,
      runValidators: true,
    }).lean();
    if (!product) throw Object.assign(new Error('Product not found'), { statusCode: 404 });
    return product;
  }

  async deleteProduct(id) {
    const product = await Product.findByIdAndDelete(id);
    if (!product) throw Object.assign(new Error('Product not found'), { statusCode: 404 });
    return true;
  }
}

module.exports = new ProductService();

'use strict';

const Category = require('../models/Category');

class CategoryService {
  async getAll() {
    return Category.find().populate('parent_id', 'name slug').sort({ name: 1 }).lean();
  }

  async getById(id) {
    const cat = await Category.findById(id).populate('parent_id', 'name slug').lean();
    if (!cat) throw Object.assign(new Error('Category not found'), { statusCode: 404 });
    return cat;
  }

  async create(data) {
    const category = await Category.create(data);
    return category.toObject();
  }

  async update(id, data) {
    const category = await Category.findByIdAndUpdate(id, data, {
      new:          true,
      runValidators: true,
    }).lean();
    if (!category) throw Object.assign(new Error('Category not found'), { statusCode: 404 });
    return category;
  }

  async delete(id) {
    // Prevent deletion if children exist
    const hasChildren = await Category.exists({ parent_id: id });
    if (hasChildren) {
      throw Object.assign(
        new Error('Cannot delete category with sub-categories'),
        { statusCode: 400 }
      );
    }
    const category = await Category.findByIdAndDelete(id);
    if (!category) throw Object.assign(new Error('Category not found'), { statusCode: 404 });
    return true;
  }
}

module.exports = new CategoryService();

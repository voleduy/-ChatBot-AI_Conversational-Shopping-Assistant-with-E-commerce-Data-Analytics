'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

const Category = require('../models/Category');
const Product = require('../models/Product');

async function cleanup() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for cleanup');

    // Find and delete categories with invalid parent_id
    const badCategories = await Category.find({ parent_id: { $type: 'string' } });
    console.log(`Found ${badCategories.length} categories with string parent_id. Deleting them...`);
    for (const cat of badCategories) {
        if (!mongoose.Types.ObjectId.isValid(cat.parent_id)) {
            console.log(`Deleting bad category: ${cat.name}, parent_id: ${cat.parent_id}`);
            await Category.deleteOne({ _id: cat._id });
        }
    }

    // Find and delete products with invalid category or owner_id
    const badProducts = await Product.find({ $or: [{ category: { $type: 'string' } }, { owner_id: { $type: 'string' } }] });
    console.log(`Found ${badProducts.length} products with string category or owner_id.`);
    for (const prod of badProducts) {
        let isBad = false;
        if (prod.category && !mongoose.Types.ObjectId.isValid(prod.category)) {
            isBad = true;
        }
        if (prod.owner_id && !mongoose.Types.ObjectId.isValid(prod.owner_id)) {
            isBad = true;
        }
        if (isBad) {
            console.log(`Deleting bad product: ${prod.name}, category: ${prod.category}`);
            await Product.deleteOne({ _id: prod._id });
        }
    }

    // Since Mongoose might throw CastError before even finding them if schema is strict,
    // we might need to bypass mongoose schema and use raw collection.
    const db = mongoose.connection.db;
    
    console.log('Cleaning up bad categories directly via MongoDB driver...');
    const catResult = await db.collection('categories').deleteMany({
      parent_id: { $not: { $type: 'objectId' }, $ne: null }
    });
    console.log(`Deleted ${catResult.deletedCount} bad categories.`);

    console.log('Cleaning up bad products directly via MongoDB driver...');
    const prodResult = await db.collection('products').deleteMany({
      $or: [
        { category: { $not: { $type: 'objectId' } } },
        { owner_id: { $not: { $type: 'objectId' } } }
      ]
    });
    console.log(`Deleted ${prodResult.deletedCount} bad products.`);

  } catch (err) {
    console.error('Cleanup error:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected');
  }
}

cleanup();

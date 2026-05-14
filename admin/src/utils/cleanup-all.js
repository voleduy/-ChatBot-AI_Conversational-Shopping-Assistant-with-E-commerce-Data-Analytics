'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

async function cleanupAll() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for thorough cleanup');

    const db = mongoose.connection.db;

    // Clean up reviews
    const reviewResult = await db.collection('reviews').deleteMany({
      $or: [
        { user_id: { $not: { $type: 'objectId' } } },
        { product_id: { $not: { $type: 'objectId' } } }
      ]
    });
    console.log(`Deleted ${reviewResult.deletedCount} bad reviews.`);

    // Clean up notifications
    const notifResult = await db.collection('notifications').deleteMany({
      user_id: { $not: { $type: 'objectId' } }
    });
    console.log(`Deleted ${notifResult.deletedCount} bad notifications.`);

    // Clean up conversations
    const convResult = await db.collection('conversations').deleteMany({
      user_id: { $not: { $type: 'objectId' } }
    });
    console.log(`Deleted ${convResult.deletedCount} bad conversations.`);

  } catch (err) {
    console.error('Cleanup error:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected');
  }
}

cleanupAll();

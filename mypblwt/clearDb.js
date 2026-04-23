require('dotenv').config();
const mongoose = require('mongoose');

const mongoUri = process.env.MONGODB_URI;

async function clearDatabase() {
  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    // Clear collections
    const MenuItem = require('./models/MenuItem');
    const Order = require('./models/Order');
    const User = require('./models/User');

    await MenuItem.deleteMany({});
    console.log('Cleared MenuItem collection');

    await Order.deleteMany({});
    console.log('Cleared Order collection');

    await User.deleteMany({});
    console.log('Cleared User collection');

    console.log('Database cleared successfully');
  } catch (err) {
    console.error('Error clearing database:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

clearDatabase();
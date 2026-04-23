require('dotenv').config();
const mongoose = require('mongoose');

const mongoUri = process.env.MONGODB_URI;

mongoose.connect(mongoUri).then(async () => {
  console.log('Connected to MongoDB');
  await mongoose.connection.db.dropDatabase();
  console.log('Database cleared');
  process.exit(0);
}).catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
const mongoose = require('mongoose');

async function connectDB(uri) {
  mongoose.connection.on('disconnected', () => console.warn('[db] MongoDB disconnected'));
  await mongoose.connect(uri);
  console.log(`[db] Connected to MongoDB database "${mongoose.connection.name}"`);
}

module.exports = connectDB;

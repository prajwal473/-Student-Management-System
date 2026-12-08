const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Redacts credentials from any MongoDB URI that may appear in driver error messages.
 */
const sanitizeErrorMessage = (message) =>
  String(message || 'Unknown database error').replace(
    /(mongodb(?:\+srv)?:\/\/)([^@\s]+)@/gi,
    '$1***:***@'
  );

/**
 * Establishes an asynchronous connection to MongoDB (local or Atlas) using Mongoose.
 * Reads the connection string from process.env.MONGO_URI without hardcoding credentials.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri || mongoUri === 'your_mongodb_connection_string') {
    throw new Error('MONGO_URI is not configured in environment variables.');
  }

  try {
    // Configure reliable DNS resolvers before Atlas SRV lookup to prevent ECONNREFUSED on Windows
    dns.setServers(['8.8.8.8', '1.1.1.1']);

    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    const safeMessage = sanitizeErrorMessage(error.message);
    console.error(`MongoDB connection error: ${safeMessage}`);
    throw new Error(safeMessage);
  }
};

module.exports = connectDB;

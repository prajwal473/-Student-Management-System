const dns = require('dns');
const mongoose = require('mongoose');

const WINDOWS_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

/**
 * Redacts credentials from any MongoDB URI that may appear in driver error messages.
 */
const sanitizeErrorMessage = (message) =>
  String(message || 'Unknown database error').replace(
    /(mongodb(?:\+srv)?:\/\/)([^@\s]+)@/gi,
    '$1***:***@'
  );

/**
 * Applies the custom DNS resolver workaround only on Windows hosts.
 * Linux/cloud environments (such as Render) use the system default DNS resolver.
 */
const configureDnsForPlatform = (platform = process.platform, dnsModule = dns) => {
  if (platform === 'win32') {
    dnsModule.setServers(WINDOWS_DNS_SERVERS);
    return true;
  }

  return false;
};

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
    configureDnsForPlatform();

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

connectDB.configureDnsForPlatform = configureDnsForPlatform;

module.exports = connectDB;

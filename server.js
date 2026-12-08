// Load environment variables from .env before initializing the application
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { getJwtConfig } = require('./config/jwt');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');

const app = express();

// Read server port from environment variables with a safe local fallback
const PORT = Number(process.env.PORT) || 3001;

// Enable Cross-Origin Resource Sharing (CORS)
app.use(cors());

// Parse incoming JSON request bodies
app.use(express.json());

/**
 * Health check endpoint.
 * Returns HTTP 200 with { "status": "ok" } when the server is healthy.
 */
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Mount authentication routes (public) and protected student CRUD routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);

/**
 * 404 handler for unmatched routes.
 * Forwards a 404 error to the centralized error-handling middleware.
 */
app.use((req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

/**
 * Centralized error-handling middleware.
 * Formats error responses consistently without exposing internal details or environment variables.
 */
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Handle MongoDB duplicate-key errors (e.g., unique rollNumber or email)
  if (err.code === 11000 || err.cause?.code === 11000) {
    const keySource = err.keyPattern || err.keyValue || err.cause?.keyPattern || {};
    const duplicateField = Object.keys(keySource)[0] || 'field';
    return res.status(409).json({
      status: 'error',
      message: `Duplicate ${duplicateField}: a student with this ${duplicateField} already exists`,
    });
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      status: 'error',
      message: errors[0]?.message || 'Validation failed',
      errors,
    });
  }

  // Handle Mongoose cast errors (e.g., malformed ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      status: 'error',
      message: `Invalid value for ${err.path || 'parameter'}`,
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const message = statusCode === 500 ? 'Internal Server Error' : err.message;

  console.error(`[Error ${statusCode}] ${err.message}`);

  return res.status(statusCode).json({
    status: 'error',
    message,
  });
});

/**
 * Initialize database connection and start the Express server.
 * Connects to MongoDB before accepting incoming HTTP traffic.
 */
const startServer = async () => {
  try {
    // Validate JWT configuration before accepting requests
    getJwtConfig();

    await connectDB();

    const server = app.listen(PORT);

    server.on('listening', () => {
      console.log(`Student Management API server is running on http://localhost:${PORT}`);
    });

    server.on('error', (error) => {
      console.error(`Server failed to start on port ${PORT}: ${error.message}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`Startup aborted: ${error.message}`);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };

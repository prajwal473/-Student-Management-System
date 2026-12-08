// Load environment variables from .env before initializing the application
require('dotenv').config();

const express = require('express');
const connectDB = require('./config/db');
const { getJwtConfig } = require('./config/jwt');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const {
  createHelmetMiddleware,
  createCorsMiddleware,
  createApiLimiter,
  createAuthLimiter,
  rejectMongoOperators,
  sanitizeLogMessage,
} = require('./middleware/security');

const BODY_SIZE_LIMIT = '16kb';

/**
 * Builds and configures an Express application instance.
 * Accepts optional security/rate-limiter overrides for isolated testing.
 */
const createApp = (options = {}) => {
  const app = express();

  // Disable Express technology disclosure header
  app.disable('x-powered-by');

  // Apply HTTP security headers globally
  app.use(createHelmetMiddleware());

  // Apply origin-restricted CORS configuration and preflight handling
  app.use(createCorsMiddleware(options.allowedOrigins));

  // Enforce strict request payload size limits
  app.use(express.json({ limit: BODY_SIZE_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: BODY_SIZE_LIMIT }));

  // Reject MongoDB $-operator and dotted-path injection payloads
  app.use(rejectMongoOperators);

  /**
   * Health check endpoint (public and excluded from API rate limiting).
   * Returns HTTP 200 with { "status": "ok" } when the server is healthy.
   */
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Apply general rate limiting to /api routes and stricter limits to auth endpoints
  const apiLimiter = createApiLimiter(options.apiRateLimit);
  const loginLimiter = createAuthLimiter(options.authRateLimit);
  const registerLimiter = createAuthLimiter(options.authRateLimit);

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth/register', registerLimiter);

  // Mount authentication routes (public) and protected student CRUD routes
  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);

  /**
   * 404 handler for unmatched routes.
   */
  app.use((req, res, next) => {
    const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
    error.statusCode = 404;
    next(error);
  });

  /**
   * Centralized error-handling middleware.
   * Returns safe JSON error responses without leaking stack traces, secrets, or connection strings.
   */
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }

    // Handle oversized request payloads from body-parser
    if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
      return res.status(413).json({
        status: 'error',
        message: 'Request payload is too large',
      });
    }

    // Handle malformed JSON payloads from body-parser
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        status: 'error',
        message: 'Malformed JSON in request body',
      });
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

    console.error(`[Error ${statusCode}] ${sanitizeLogMessage(err.message)}`);

    return res.status(statusCode).json({
      status: 'error',
      message,
    });
  });

  return app;
};

const app = createApp();
const PORT = Number(process.env.PORT) || 3001;

/**
 * Initialize configuration, database connection, and start the Express server.
 */
const startServer = async () => {
  try {
    getJwtConfig();
    await connectDB();

    const server = app.listen(PORT);

    server.on('listening', () => {
      console.log(`Student Management API server is running on http://localhost:${PORT}`);
    });

    server.on('error', (error) => {
      console.error(`Server failed to start on port ${PORT}: ${sanitizeLogMessage(error.message)}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`Startup aborted: ${sanitizeLogMessage(error.message)}`);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, createApp, startServer };

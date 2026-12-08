const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const DEFAULT_DEV_ORIGINS = ['http://localhost:5173'];
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
const ALLOWED_HEADERS = ['Authorization', 'Content-Type'];

/**
 * Resolves allowed CORS origins from FRONTEND_ORIGIN (comma-separated).
 * Falls back to local React dev origin only outside production.
 */
const getAllowedOrigins = (overrideOrigins) => {
  if (Array.isArray(overrideOrigins)) {
    return overrideOrigins;
  }

  const rawOrigins = process.env.FRONTEND_ORIGIN;
  if (typeof rawOrigins === 'string' && rawOrigins.trim().length > 0) {
    return rawOrigins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  return process.env.NODE_ENV === 'production' ? [] : DEFAULT_DEV_ORIGINS;
};

/**
 * Creates Helmet middleware configured for a JSON REST API.
 */
const createHelmetMiddleware = () =>
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

/**
 * Creates CORS middleware restricted to configured frontend origins and required methods/headers.
 */
const createCorsMiddleware = (overrideOrigins) => {
  const allowedOrigins = getAllowedOrigins(overrideOrigins);

  return cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g., curl, server-to-server, Postman)
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Deny disallowed origins without throwing a 500 server error
      return callback(null, false);
    },
    methods: ALLOWED_METHODS,
    allowedHeaders: ALLOWED_HEADERS,
    optionsSuccessStatus: 204,
  });
};

/**
 * Creates a rate-limiter middleware with standard headers and safe JSON 429 responses.
 */
const createLimiter = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        status: 'error',
        message,
      });
    },
  });

const createApiLimiter = (overrides = {}) =>
  createLimiter({
    windowMs: overrides.windowMs || 15 * 60 * 1000,
    limit: overrides.limit || 100,
    message: 'Too many requests from this IP. Please try again later.',
  });

const createAuthLimiter = (overrides = {}) =>
  createLimiter({
    windowMs: overrides.windowMs || 15 * 60 * 1000,
    limit: overrides.limit || 10,
    message: 'Too many authentication attempts. Please try again later.',
  });

/**
 * Recursively checks an object or array for MongoDB $-operators or dotted keys.
 */
const containsProhibitedKey = (value) => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsProhibitedKey(item));
  }

  for (const [key, nested] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.') || key.includes('[$')) {
      return true;
    }
    if (containsProhibitedKey(nested)) {
      return true;
    }
  }

  return false;
};

/**
 * Express 5-safe middleware that rejects NoSQL operator keys ($ne, $gt, $where, etc.)
 * and dotted paths across body, query, and params without silently mutating valid string values.
 */
const rejectMongoOperators = (req, res, next) => {
  if (
    containsProhibitedKey(req.body) ||
    containsProhibitedKey(req.query) ||
    containsProhibitedKey(req.params)
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid input: prohibited query or operator syntax detected',
    });
  }

  return next();
};

/**
 * Redacts MongoDB URIs and Bearer tokens from diagnostic log messages.
 */
const sanitizeLogMessage = (message) =>
  String(message || 'Unknown error')
    .replace(/(mongodb(?:\+srv)?:\/\/)([^@\s]+)@/gi, '$1***:***@')
    .replace(/(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, '$1***');

module.exports = {
  getAllowedOrigins,
  createHelmetMiddleware,
  createCorsMiddleware,
  createApiLimiter,
  createAuthLimiter,
  rejectMongoOperators,
  sanitizeLogMessage,
};

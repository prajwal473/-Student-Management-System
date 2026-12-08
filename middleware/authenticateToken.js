const jwt = require('jsonwebtoken');
const { getJwtConfig } = require('../config/jwt');

/**
 * Verifies the Bearer JWT in the Authorization header and attaches req.user.
 * Rejects missing, malformed, invalid, or expired tokens with HTTP 401.
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || authHeader.trim().length === 0) {
    return res.status(401).json({
      status: 'error',
      message: 'Authentication required. Please provide a Bearer token.',
    });
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid authorization header format. Expected: Bearer <token>.',
    });
  }

  let secret;
  try {
    ({ secret } = getJwtConfig());
  } catch (configError) {
    return next(configError);
  }

  try {
    const decoded = jwt.verify(parts[1], secret);

    if (!decoded || typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid or expired authentication token.',
      });
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
    };

    return next();
  } catch (_error) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid or expired authentication token.',
    });
  }
};

module.exports = authenticateToken;

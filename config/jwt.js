const UNSAFE_SECRETS = new Set([
  'your_secret_key',
  'your_jwt_secret',
  'secret',
  'changeme',
  'jwt_secret',
  'default_secret',
  'test',
]);

/**
 * Reads and validates JWT configuration from environment variables.
 * Fails safely if JWT_SECRET is missing, too short, or uses an unsafe placeholder.
 */
const getJwtConfig = () => {
  const secret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  const expiresIn =
    typeof process.env.JWT_EXPIRES_IN === 'string' && process.env.JWT_EXPIRES_IN.trim()
      ? process.env.JWT_EXPIRES_IN.trim()
      : '1d';

  if (!secret || UNSAFE_SECRETS.has(secret.toLowerCase()) || secret.length < 16) {
    const error = new Error('Authentication configuration error');
    error.statusCode = 500;
    throw error;
  }

  return { secret, expiresIn };
};

module.exports = { getJwtConfig };

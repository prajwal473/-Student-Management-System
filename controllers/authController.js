const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtConfig } = require('../config/jwt');

/**
 * Returns only safe, non-sensitive user fields for API responses.
 */
const buildSafeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * Issues a signed JWT for an authenticated user.
 */
const signAuthToken = (user) => {
  const { secret, expiresIn } = getJwtConfig();

  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    secret,
    { expiresIn }
  );
};

/**
 * POST /api/auth/register
 * Registers a new user, hashes their password via User pre-save hook, and returns a JWT.
 */
const register = async (req, res, next) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  // Fail safely if JWT configuration is invalid before persisting a new user
  getJwtConfig();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({
      status: 'error',
      message: 'An account with this email already exists',
    });
  }

  try {
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
    });

    const token = signAuthToken(user);

    return res.status(201).json({
      status: 'success',
      token,
      user: buildSafeUser(user),
    });
  } catch (error) {
    if (error.code === 11000 || error.cause?.code === 11000) {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email already exists',
      });
    }
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Verifies user credentials and returns a signed JWT with safe user details.
 */
const login = async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  // Fail safely if JWT configuration is invalid
  getJwtConfig();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  const isPasswordValid = user ? await user.comparePassword(password) : false;

  if (!user || !isPasswordValid) {
    return res.status(401).json({
      status: 'error',
      message: 'Invalid email or password',
    });
  }

  const token = signAuthToken(user);

  return res.status(200).json({
    status: 'success',
    token,
    user: buildSafeUser(user),
  });
};

module.exports = {
  register,
  login,
};

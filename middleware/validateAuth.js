const { body } = require('express-validator');
const { requireNonEmptyBody, handleValidationErrors } = require('./validateStudent');

const registerRules = [
  requireNonEmptyBody,
  body('name')
    .exists({ values: 'null' })
    .withMessage('Name is required')
    .isString()
    .withMessage('Name must be a string')
    .trim()
    .notEmpty()
    .withMessage('Name is required'),
  body('email')
    .exists({ values: 'null' })
    .withMessage('Email is required')
    .isString()
    .withMessage('Email must be a string')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .exists({ values: 'null' })
    .withMessage('Password is required')
    .isString()
    .withMessage('Password must be a string')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  handleValidationErrors,
];

const loginRules = [
  requireNonEmptyBody,
  body('email')
    .exists({ values: 'null' })
    .withMessage('Email is required')
    .isString()
    .withMessage('Email must be a string')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .exists({ values: 'null' })
    .withMessage('Password is required')
    .isString()
    .withMessage('Password must be a string')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors,
];

module.exports = {
  registerRules,
  loginRules,
};

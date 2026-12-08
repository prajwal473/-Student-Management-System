const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');

const EDITABLE_FIELDS = ['name', 'rollNumber', 'email', 'marks', 'isActive', 'enrolledAt'];
const ALLOWED_SORT_FIELDS = [
  'name',
  'rollNumber',
  'email',
  'enrolledAt',
  'isActive',
  'createdAt',
  'updatedAt',
];
const ALLOWED_QUERY_KEYS = new Set([
  'page',
  'limit',
  'sortBy',
  'order',
  'search',
  'isActive',
  'rollNumber',
  'email',
]);
const MAX_LIMIT = 100;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const DEFAULT_SORT_BY = 'createdAt';
const DEFAULT_ORDER = 'desc';

/**
 * Escapes special regular expression characters in user-supplied search strings.
 */
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Validates that a positive integer query parameter is a clean integer string >= 1.
 */
const parsePositiveInteger = (rawValue, fieldName) => {
  if (typeof rawValue !== 'string' || !/^\d+$/.test(rawValue.trim())) {
    return { error: `${fieldName} must be a positive integer` };
  }

  const parsed = Number(rawValue.trim());
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { error: `${fieldName} must be a positive integer` };
  }

  return { value: parsed };
};

/**
 * Validates that the :id route parameter is a valid 24-character MongoDB ObjectId.
 */
const validateObjectId = (req, res, next) => {
  const { id } = req.params;

  if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid student ID format',
    });
  }

  return next();
};

/**
 * Rejects missing, non-object, or empty JSON request bodies.
 */
const requireNonEmptyBody = (req, res, next) => {
  if (
    !req.body ||
    typeof req.body !== 'object' ||
    Array.isArray(req.body) ||
    Object.keys(req.body).length === 0
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'Request body cannot be empty',
    });
  }

  return next();
};

/**
 * Validates that the marks payload is an array of { subject: string, score: number >= 0 }.
 */
const validateMarksArray = (value) => {
  if (!Array.isArray(value)) {
    throw new Error('Marks must be an array');
  }

  for (let i = 0; i < value.length; i += 1) {
    const entry = value[i];

    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`marks[${i}] must be an object with subject and score`);
    }

    if (typeof entry.subject !== 'string' || entry.subject.trim().length === 0) {
      throw new Error(`marks[${i}].subject must be a non-empty string`);
    }

    if (typeof entry.score !== 'number' || !Number.isFinite(entry.score)) {
      throw new Error(`marks[${i}].score must be a valid number`);
    }

    if (entry.score < 0) {
      throw new Error(`marks[${i}].score cannot be negative`);
    }
  }

  return true;
};

/**
 * Shared validation rules for optional/editable student fields.
 */
const optionalFieldRules = [
  body('rollNumber')
    .optional()
    .isString()
    .withMessage('rollNumber must be a string')
    .trim()
    .notEmpty()
    .withMessage('rollNumber cannot be empty'),
  body('email')
    .optional()
    .isString()
    .withMessage('email must be a string')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('marks').optional().custom(validateMarksArray),
  body('isActive')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('isActive must be a boolean'),
  body('enrolledAt')
    .optional()
    .isISO8601()
    .withMessage('enrolledAt must be a valid ISO 8601 date'),
];

const createStudentRules = [
  requireNonEmptyBody,
  body('name')
    .exists({ values: 'null' })
    .withMessage('Student name is required')
    .isString()
    .withMessage('Student name must be a string')
    .trim()
    .notEmpty()
    .withMessage('Student name is required'),
  ...optionalFieldRules,
];

const putStudentRules = [
  requireNonEmptyBody,
  body('name')
    .exists({ values: 'null' })
    .withMessage('Student name is required for full update')
    .isString()
    .withMessage('Student name must be a string')
    .trim()
    .notEmpty()
    .withMessage('Student name is required for full update'),
  body('rollNumber')
    .exists({ values: 'null' })
    .withMessage('rollNumber is required for full update')
    .isString()
    .withMessage('rollNumber must be a string')
    .trim()
    .notEmpty()
    .withMessage('rollNumber is required for full update'),
  body('email')
    .exists({ values: 'null' })
    .withMessage('email is required for full update')
    .isString()
    .withMessage('email must be a string')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('marks').optional().custom(validateMarksArray),
  body('isActive')
    .optional()
    .isBoolean({ strict: true })
    .withMessage('isActive must be a boolean'),
  body('enrolledAt')
    .optional()
    .isISO8601()
    .withMessage('enrolledAt must be a valid ISO 8601 date'),
];

const patchStudentRules = [
  requireNonEmptyBody,
  (req, res, next) => {
    const hasEditableField = EDITABLE_FIELDS.some((field) =>
      Object.prototype.hasOwnProperty.call(req.body, field)
    );

    if (!hasEditableField) {
      return res.status(400).json({
        status: 'error',
        message: 'At least one editable student field is required for partial update',
      });
    }

    return next();
  },
  body('name')
    .optional()
    .isString()
    .withMessage('Student name must be a string')
    .trim()
    .notEmpty()
    .withMessage('Student name cannot be empty'),
  ...optionalFieldRules,
];

/**
 * Formats express-validator failures into a consistent 400 JSON response.
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const formatted = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));

    return res.status(400).json({
      status: 'error',
      message: formatted[0].message,
      errors: formatted,
    });
  }

  return next();
};

/**
 * Validates and sanitizes pagination, sorting, and filtering query parameters for GET /api/students.
 * Rejects MongoDB operators, nested query objects, invalid pagination, and non-whitelisted sort fields.
 */
const validateStudentQuery = (req, res, next) => {
  const query = req.query || {};

  // Reject any nested objects, arrays, or $-prefixed MongoDB operator keys
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith('$') || key.includes('.')) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid query parameter: ${key}`,
      });
    }

    if (typeof value !== 'string') {
      return res.status(400).json({
        status: 'error',
        message: `Query parameter "${key}" must be a single string value`,
      });
    }

    if (!ALLOWED_QUERY_KEYS.has(key)) {
      return res.status(400).json({
        status: 'error',
        message: `Unsupported query parameter: ${key}`,
      });
    }
  }

  // Parse and validate pagination parameters
  let page = DEFAULT_PAGE;
  if (query.page !== undefined) {
    const parsedPage = parsePositiveInteger(query.page, 'page');
    if (parsedPage.error) {
      return res.status(400).json({ status: 'error', message: parsedPage.error });
    }
    page = parsedPage.value;
  }

  let limit = DEFAULT_LIMIT;
  if (query.limit !== undefined) {
    const parsedLimit = parsePositiveInteger(query.limit, 'limit');
    if (parsedLimit.error) {
      return res.status(400).json({ status: 'error', message: parsedLimit.error });
    }
    if (parsedLimit.value > MAX_LIMIT) {
      return res.status(400).json({
        status: 'error',
        message: `limit cannot exceed ${MAX_LIMIT}`,
      });
    }
    limit = parsedLimit.value;
  }

  // Validate sort field against whitelist and sort order
  const sortBy = query.sortBy !== undefined ? query.sortBy.trim() : DEFAULT_SORT_BY;
  if (!ALLOWED_SORT_FIELDS.includes(sortBy)) {
    return res.status(400).json({
      status: 'error',
      message: `Invalid sortBy field. Allowed values: ${ALLOWED_SORT_FIELDS.join(', ')}`,
    });
  }

  const orderRaw = query.order !== undefined ? query.order.trim().toLowerCase() : DEFAULT_ORDER;
  if (orderRaw !== 'asc' && orderRaw !== 'desc') {
    return res.status(400).json({
      status: 'error',
      message: 'order must be either "asc" or "desc"',
    });
  }
  const sortDirection = orderRaw === 'asc' ? 1 : -1;

  // Build safe AND-combined MongoDB filter
  const conditions = [];

  if (query.search !== undefined) {
    const trimmedSearch = query.search.trim();
    if (trimmedSearch.length > 0) {
      const searchRegex = new RegExp(escapeRegex(trimmedSearch), 'i');
      conditions.push({
        $or: [{ name: searchRegex }, { rollNumber: searchRegex }, { email: searchRegex }],
      });
    }
  }

  if (query.isActive !== undefined) {
    const normalizedActive = query.isActive.trim().toLowerCase();
    if (normalizedActive !== 'true' && normalizedActive !== 'false') {
      return res.status(400).json({
        status: 'error',
        message: 'isActive filter must be "true" or "false"',
      });
    }
    conditions.push({ isActive: normalizedActive === 'true' });
  }

  if (query.rollNumber !== undefined) {
    const trimmedRoll = query.rollNumber.trim();
    if (trimmedRoll.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'rollNumber filter cannot be empty',
      });
    }
    conditions.push({ rollNumber: trimmedRoll });
  }

  if (query.email !== undefined) {
    const trimmedEmail = query.email.trim();
    if (trimmedEmail.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'email filter cannot be empty',
      });
    }
    conditions.push({ email: new RegExp(`^${escapeRegex(trimmedEmail)}$`, 'i') });
  }

  req.studentQuery = {
    filter: conditions.length > 0 ? { $and: conditions } : {},
    sort: sortBy === '_id' ? { _id: sortDirection } : { [sortBy]: sortDirection, _id: sortDirection },
    page,
    limit,
    skip: (page - 1) * limit,
  };

  return next();
};

module.exports = {
  EDITABLE_FIELDS,
  requireNonEmptyBody,
  validateObjectId,
  validateStudentQuery,
  createStudentRules,
  putStudentRules,
  patchStudentRules,
  handleValidationErrors,
};

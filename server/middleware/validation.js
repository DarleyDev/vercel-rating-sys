const { body, validationResult } = require('express-validator');

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// User validation rules
const validateUser = [
  body('username')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  body('role')
    .isIn(['admin', 'manager', 'employee'])
    .withMessage('Role must be admin, manager, or employee'),
  handleValidationErrors
];

// Employee validation rules
const validateEmployee = [
  body('name')
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters')
    .trim(),
  body('position')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Position cannot exceed 100 characters')
    .trim(),
  body('department')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Department cannot exceed 100 characters')
    .trim(),
  handleValidationErrors
];

// Criteria validation rules
const validateCriteria = [
  body('name')
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters')
    .trim(),
  body('weight')
    .isFloat({ min: 0, max: 1 })
    .withMessage('Weight must be between 0 and 1'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters')
    .trim(),
  handleValidationErrors
];

// Rating validation rules
const validateRating = [
  body('employee')
    .notEmpty()
    .withMessage('Employee ID is required')
    .isMongoId()
    .withMessage('Invalid employee ID'),
  body('criteria')
    .notEmpty()
    .withMessage('Criteria ID is required')
    .isMongoId()
    .withMessage('Invalid criteria ID'),
  body('score')
    .isInt({ min: 1, max: 10 })
    .withMessage('Score must be between 1 and 10'),
  body('reviewer')
    .notEmpty()
    .withMessage('Reviewer name is required')
    .isLength({ max: 100 })
    .withMessage('Reviewer name cannot exceed 100 characters')
    .trim(),
  body('period')
    .optional()
    .isISO8601()
    .withMessage('Period must be a valid date'),
  handleValidationErrors
];

// Login validation rules
const validateLogin = [
  body('username')
    .notEmpty()
    .withMessage('Username is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

module.exports = {
  validateUser,
  validateEmployee,
  validateCriteria,
  validateRating,
  validateLogin,
  handleValidationErrors
};

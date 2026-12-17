const { body } = require('express-validator');

exports.register = [
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2 to 60 characters'),
  body('email').trim().isEmail().withMessage('Valid email required').toLowerCase(),
  body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters'),
];

exports.login = [
  body('email').trim().isEmail().withMessage('Valid email required').toLowerCase(),
  body('password').notEmpty().withMessage('Password required'),
];
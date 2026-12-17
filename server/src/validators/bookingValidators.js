const { body, query, param } = require('express-validator');
const { TIME_REGEX, isValidDate } = require('../utils/time');

exports.create = [
  body('resourceId').isMongoId().withMessage('Valid resourceId required'),
  body('date').custom(isValidDate).withMessage('date must be YYYY-MM-DD'),
  body('startTime').matches(TIME_REGEX).withMessage('startTime must be HH:mm'),
];

exports.availability = [
  param('id').isMongoId().withMessage('Invalid resource id'),
  query('date').custom(isValidDate).withMessage('date must be YYYY-MM-DD'),
];

exports.list = [
  query('resource').optional().isMongoId().withMessage('Invalid resource id'),
  query('date').optional().custom(isValidDate).withMessage('date must be YYYY-MM-DD'),
  query('status').optional().isIn(['confirmed', 'cancelled']).withMessage('Invalid status'),
];
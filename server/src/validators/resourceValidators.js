const { body } = require('express-validator');
const { TIME_REGEX, toMinutes } = require('../utils/time');

exports.resource = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters'),
  body('type').trim().notEmpty().withMessage('Type required'),
  body('openTime').matches(TIME_REGEX).withMessage('openTime must be HH:mm'),
  body('closeTime')
    .matches(TIME_REGEX).withMessage('closeTime must be HH:mm')
    .custom((v, { req }) => v > req.body.openTime).withMessage('closeTime must be after openTime'),
  body('slotMinutes')
    .isInt({ min: 15, max: 240 }).withMessage('slotMinutes must be 15 to 240')
    .toInt()
    .custom((v, { req }) => (toMinutes(req.body.closeTime) - toMinutes(req.body.openTime)) % v === 0)
    .withMessage('Open window must divide evenly into slots'),
];
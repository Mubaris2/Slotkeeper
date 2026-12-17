const Resource = require('../models/Resource');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const bookingService = require('../services/bookingService');

const FIELDS = ['name', 'type', 'openTime', 'closeTime', 'slotMinutes'];
const SCHEDULE_FIELDS = ['openTime', 'closeTime', 'slotMinutes'];
const pick = (body) => Object.fromEntries(FIELDS.map((f) => [f, body[f]]));

exports.list = asyncHandler(async (req, res) => {
  const resources = await Resource.find().sort({ name: 1 });
  res.json({ success: true, count: resources.length, resources });
});

exports.getOne = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found', 404);
  res.json({ success: true, resource });
});

exports.create = asyncHandler(async (req, res) => {
  const resource = await Resource.create({ ...pick(req.body), createdBy: req.user._id });
  res.status(201).json({ success: true, resource });
});

exports.update = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found', 404);

  const data = pick(req.body);
  const scheduleChanged = SCHEDULE_FIELDS.some((f) => String(resource[f]) !== String(data[f]));
  if (scheduleChanged && (await bookingService.hasFutureBookings(resource._id))) {
    throw new AppError('Cannot change hours or slot length while future bookings exist', 409);
  }

  resource.set(data);
  await resource.save();
  res.json({ success: true, resource });
});

exports.remove = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) throw new AppError('Resource not found', 404);

  if (await bookingService.hasFutureBookings(resource._id)) {
    throw new AppError('Cannot delete a resource with future bookings. Cancel them first.', 409);
  }
  await bookingService.deleteAllFor(resource._id);
  await resource.deleteOne();
  res.json({ success: true, message: 'Resource deleted' });
});
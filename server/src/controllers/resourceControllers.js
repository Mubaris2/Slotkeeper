const Resource = require('../models/Resource');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const FIELDS = ['name', 'type', 'openTime', 'closeTime', 'slotMinutes'];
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
  const resource = await Resource.findByIdAndUpdate(req.params.id, pick(req.body), {
    new: true,
    runValidators: true,
  });
  if (!resource) throw new AppError('Resource not found', 404);
  res.json({ success: true, resource });
});

exports.remove = asyncHandler(async (req, res) => {
  const resource = await Resource.findByIdAndDelete(req.params.id);
  if (!resource) throw new AppError('Resource not found', 404);
  res.json({ success: true, message: 'Resource deleted' });
});
const bookingService = require('../services/bookingService');
const asyncHandler = require('../utils/asyncHandler');

exports.availability = asyncHandler(async (req, res) => {
  const data = await bookingService.getAvailability(req.params.id, req.query.date, req.user._id);
  res.json({ success: true, ...data });
});

exports.create = asyncHandler(async (req, res) => {
  const { resourceId, date, startTime } = req.body;
  const booking = await bookingService.createBooking({
    userId: req.user._id, resourceId, date, startTime,
  });
  res.status(201).json({ success: true, booking });
});

exports.mine = asyncHandler(async (req, res) => {
  const bookings = await bookingService.listMine(req.user._id);
  res.json({ success: true, count: bookings.length, bookings });
});

exports.list = asyncHandler(async (req, res) => {
  const { resource, date, status } = req.query;
  const bookings = await bookingService.listAll({ resource, date, status });
  res.json({ success: true, count: bookings.length, bookings });
});

exports.cancel = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking(req.params.id, req.user);
  res.json({ success: true, booking });
});
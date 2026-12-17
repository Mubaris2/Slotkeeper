const Booking = require('../models/Booking');
const Resource = require('../models/Resource');
const AppError = require('../utils/AppError');
const { generateSlots } = require('../utils/slots');
const { dayRangeUtc, getZone, isValidDate } = require('../utils/time');

const MAX_DAYS_AHEAD = 30;

function assertDate(date) {
  if (!isValidDate(date)) throw new AppError('date must be a valid YYYY-MM-DD', 400);
}

async function findResourceOrFail(id) {
  const resource = await Resource.findById(id);
  if (!resource) throw new AppError('Resource not found', 404);
  return resource;
}

async function getAvailability(resourceId, date, userId) {
  assertDate(date);
  const resource = await findResourceOrFail(resourceId);
  const slots = generateSlots(resource, date);
  const now = new Date();

  const booked = slots.length
    ? await Booking.find({
        resource: resource._id,
        status: 'confirmed',
        startTime: { $lt: slots[slots.length - 1].end },
        endTime: { $gt: slots[0].start },
      })
    : [];

  return {
    resource: {
      id: resource._id,
      name: resource.name,
      type: resource.type,
      openTime: resource.openTime,
      closeTime: resource.closeTime,
      slotMinutes: resource.slotMinutes,
    },
    date,
    timezone: getZone(),
    slots: slots.map((s) => {
      const hit = booked.find((b) => b.startTime < s.end && b.endTime > s.start);
      let status = 'available';
      if (hit) status = 'booked';
      else if (s.start <= now) status = 'past';
      return {
        label: s.label,
        startTime: s.start,
        endTime: s.end,
        status,
        mine: hit ? String(hit.user) === String(userId) : false,
      };
    }),
  };
}

async function createBooking({ userId, resourceId, date, startTime }) {
  assertDate(date);
  const resource = await findResourceOrFail(resourceId);

  // Valid only if it is on the resource's slot grid (covers out-of-hours + misaligned)
  const slot = generateSlots(resource, date).find((s) => s.label === startTime);
  if (!slot) throw new AppError('Not a valid slot for this resource', 400);

  const now = new Date();
  if (slot.start <= now) throw new AppError('Cannot book a slot in the past', 400);
  if (slot.start > new Date(now.getTime() + MAX_DAYS_AHEAD * 86400000)) {
    throw new AppError(`Bookings open only ${MAX_DAYS_AHEAD} days ahead`, 400);
  }

  // Layer 1: overlap check (existing.start < new.end AND existing.end > new.start)
  const clash = await Booking.findOne({
    resource: resource._id,
    status: 'confirmed',
    startTime: { $lt: slot.end },
    endTime: { $gt: slot.start },
  });
  if (clash) throw new AppError('Slot already booked', 409);

  // Layer 2: unique index rejects the loser if two requests passed layer 1 together
  try {
    return await Booking.create({
      user: userId,
      resource: resource._id,
      startTime: slot.start,
      endTime: slot.end,
    });
  } catch (err) {
    if (err.code === 11000) throw new AppError('Slot already booked', 409);
    throw err;
  }
}

async function cancelBooking(bookingId, user) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404);

  const isOwner = String(booking.user) === String(user._id);
  if (!isOwner && user.role !== 'admin') throw new AppError('Forbidden', 403);
  if (booking.status === 'cancelled') throw new AppError('Booking already cancelled', 409);
  if (booking.startTime <= new Date()) {
    throw new AppError('Cannot cancel a booking that has already started', 400);
  }

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  await booking.save();
  return booking;
}

const listMine = (userId) =>
  Booking.find({ user: userId }).populate('resource', 'name type').sort({ startTime: -1 });

async function listAll({ resource, date, status }) {
  if (date) assertDate(date);
  const filter = {};
  if (resource) filter.resource = resource;
  if (status) filter.status = status;
  if (date) {
    const { start, end } = dayRangeUtc(date);
    filter.startTime = { $gte: start, $lt: end };
  }
  return Booking.find(filter)
    .populate('resource', 'name type')
    .populate('user', 'name email')
    .sort({ startTime: 1 });
}

async function hasFutureBookings(resourceId) {
  const found = await Booking.exists({
    resource: resourceId,
    status: 'confirmed',
    endTime: { $gt: new Date() },
  });
  return Boolean(found);
}

const deleteAllFor = (resourceId) => Booking.deleteMany({ resource: resourceId });

module.exports = {
  getAvailability, createBooking, cancelBooking, listMine, listAll,
  hasFutureBookings, deleteAllFor,
};
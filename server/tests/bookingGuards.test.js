const mongoose = require('mongoose');
const Booking = require('../src/models/Booking');
const bookingService = require('../src/services/bookingService');

const id = () => new mongoose.Types.ObjectId();

test('service rejects invalid date before touching the database', async () => {
  await expect(bookingService.getAvailability(id(), 'foo', id())).rejects.toMatchObject({ statusCode: 400 });
  await expect(
    bookingService.createBooking({ userId: id(), resourceId: id(), date: undefined, startTime: '10:00' })
  ).rejects.toMatchObject({ statusCode: 400 });
});

test('model rejects endTime before startTime', async () => {
  await expect(
    Booking.create({
      user: id(), resource: id(),
      startTime: new Date('2026-12-18T10:00:00Z'),
      endTime: new Date('2026-12-18T09:00:00Z'),
    })
  ).rejects.toThrow(/endTime must be after startTime/);
});
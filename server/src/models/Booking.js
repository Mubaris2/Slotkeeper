const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', required: true },
    startTime: { type: Date, required: true },
    endTime: {
      type: Date,
      required: true,
      validate: {
        validator(value) { return value > this.startTime; },
        message: 'endTime must be after startTime',
      },
    },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

// Race guard: only one CONFIRMED booking per resource and start time.
// Cancelled bookings are ignored, so a cancelled slot can be booked again.
bookingSchema.index(
  { resource: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'confirmed' },
    name: 'one_confirmed_booking_per_slot',
  }
);

// "My bookings" lookups
bookingSchema.index({ user: 1, startTime: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
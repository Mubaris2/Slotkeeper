const mongoose = require('mongoose');
const { TIME_REGEX } = require('../utils/time');

const resourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    type: { type: String, required: true, trim: true },
    openTime: { type: String, required: true, match: TIME_REGEX },
    closeTime: { type: String, required: true, match: TIME_REGEX },
    slotMinutes: { type: Number, required: true, min: 15, max: 240 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resource', resourceSchema);
const { toMinutes, toHHmm, localToUtc } = require('./time');

// All bookable slots of a resource on a date
function generateSlots(resource, date) {
  const open = toMinutes(resource.openTime);
  const close = toMinutes(resource.closeTime);
  const slots = [];

  for (let m = open; m + resource.slotMinutes <= close; m += resource.slotMinutes) {
    const start = localToUtc(date, toHHmm(m));
    const end = new Date(start.getTime() + resource.slotMinutes * 60000);
    slots.push({ start, end, label: toHHmm(m) });
  }
  return slots;
}

// Two ranges overlap if each starts before the other ends.
// End is exclusive, so 10-11 and 11-12 do NOT overlap.
const overlaps = (a, b) => a.start < b.end && a.end > b.start;

module.exports = { generateSlots, overlaps };
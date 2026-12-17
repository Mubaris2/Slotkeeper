const { DateTime } = require('luxon');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const getZone = () => process.env.FACILITY_TIMEZONE || 'Asia/Kolkata';

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function toHHmm(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function isValidDate(value) {
  return typeof value === 'string' && DATE_REGEX.test(value) && DateTime.fromISO(value).isValid;
}

// "2026-12-18" + "06:00" in facility zone -> UTC Date
function localToUtc(date, hhmm) {
  const dt = DateTime.fromISO(`${date}T${hhmm}`, { zone: getZone() });
  return dt.isValid ? dt.toUTC().toJSDate() : null;
}

// Whole local day as a UTC range [start, end)
function dayRangeUtc(date) {
  const start = DateTime.fromISO(date, { zone: getZone() }).startOf('day');
  return {
    start: start.toUTC().toJSDate(),
    end: start.plus({ days: 1 }).toUTC().toJSDate(),
  };
}

module.exports = {
  TIME_REGEX, getZone, toMinutes, toHHmm, isValidDate, localToUtc, dayRangeUtc,
};
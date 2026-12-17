// Must match FACILITY_TIMEZONE on the server
const FACILITY_TZ = 'Asia/Kolkata';

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: FACILITY_TZ,
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export const todayString = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
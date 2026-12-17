const { generateSlots, overlaps } = require('../src/utils/slots');
const { localToUtc } = require('../src/utils/time');

const court = { openTime: '06:00', closeTime: '22:00', slotMinutes: 60 };
const range = (s, e) => ({ start: new Date(s), end: new Date(e) });

describe('generateSlots', () => {
  test('16 hourly slots from 06:00 to 22:00', () => {
    const slots = generateSlots(court, '2026-12-18');
    expect(slots).toHaveLength(16);
    expect(slots[0].label).toBe('06:00');
    expect(slots[15].label).toBe('21:00');
  });

  test('last slot ends exactly at closing time', () => {
    const slots = generateSlots({ ...court, slotMinutes: 90, closeTime: '09:00' }, '2026-12-18');
    expect(slots.map((s) => s.label)).toEqual(['06:00', '07:30']);
  });
});

describe('localToUtc', () => {
  test('06:00 IST is 00:30 UTC', () => {
    expect(localToUtc('2026-12-18', '06:00').toISOString()).toBe('2026-12-18T00:30:00.000Z');
  });
});

describe('overlaps', () => {
  const a = range('2026-12-18T10:00Z', '2026-12-18T11:00Z');

  test('back-to-back does not overlap', () => {
    expect(overlaps(a, range('2026-12-18T11:00Z', '2026-12-18T12:00Z'))).toBe(false);
    expect(overlaps(a, range('2026-12-18T09:00Z', '2026-12-18T10:00Z'))).toBe(false);
  });
  test('partial overlap', () => {
    expect(overlaps(a, range('2026-12-18T10:30Z', '2026-12-18T11:30Z'))).toBe(true);
  });
  test('identical and contained ranges overlap', () => {
    expect(overlaps(a, a)).toBe(true);
    expect(overlaps(a, range('2026-12-18T10:15Z', '2026-12-18T10:45Z'))).toBe(true);
  });
});
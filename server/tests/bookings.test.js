const request = require('supertest');
const { DateTime } = require('luxon');
const app = require('../src/app');
const { createUserAndToken } = require('./helpers');

const court = { name: 'Court 1', type: 'badminton', openTime: '06:00', closeTime: '22:00', slotMinutes: 60 };
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const day = (n) => DateTime.now().setZone('Asia/Kolkata').plus({ days: n }).toISODate();

async function setup() {
  const admin = await createUserAndToken('admin');
  const user = await createUserAndToken('user', 'u1@test.com');
  const other = await createUserAndToken('user', 'u2@test.com');
  const res = await request(app).post('/api/resources').set(auth(admin)).send(court);
  return { admin, user, other, resourceId: res.body.resource._id };
}

const book = (token, resourceId, date, startTime) =>
  request(app).post('/api/bookings').set(auth(token)).send({ resourceId, date, startTime });

describe('availability', () => {
  test('lists 16 available slots for an empty day', async () => {
    const { user, resourceId } = await setup();
    const res = await request(app).get(`/api/resources/${resourceId}/availability?date=${day(1)}`).set(auth(user));
    expect(res.statusCode).toBe(200);
    expect(res.body.slots).toHaveLength(16);
    expect(res.body.slots.every((s) => s.status === 'available')).toBe(true);
  });

  test('booked slot shows as booked, mine only for owner', async () => {
    const { user, other, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');

    const mine = await request(app).get(`/api/resources/${resourceId}/availability?date=${day(1)}`).set(auth(user));
    const theirs = await request(app).get(`/api/resources/${resourceId}/availability?date=${day(1)}`).set(auth(other));
    const pick = (r) => r.body.slots.find((s) => s.label === '10:00');

    expect(pick(mine)).toMatchObject({ status: 'booked', mine: true });
    expect(pick(theirs)).toMatchObject({ status: 'booked', mine: false });
  });

  test('rejects bad date with 400', async () => {
    const { user, resourceId } = await setup();
    const res = await request(app).get(`/api/resources/${resourceId}/availability?date=18-12-2026`).set(auth(user));
    expect(res.statusCode).toBe(400);
  });
});

describe('create booking', () => {
  test('201 on valid slot', async () => {
    const { user, resourceId } = await setup();
    const res = await book(user, resourceId, day(1), '10:00');
    expect(res.statusCode).toBe(201);
    expect(res.body.booking.status).toBe('confirmed');
  });

  test('401 without token', async () => {
    const res = await request(app).post('/api/bookings').send({});
    expect(res.statusCode).toBe(401);
  });

  test('same slot twice gives 409', async () => {
    const { user, other, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');
    const res = await book(other, resourceId, day(1), '10:00');
    expect(res.statusCode).toBe(409);
  });

  test('back-to-back slots are both allowed', async () => {
    const { user, resourceId } = await setup();
    const a = await book(user, resourceId, day(1), '10:00');
    const b = await book(user, resourceId, day(1), '11:00');
    expect([a.statusCode, b.statusCode]).toEqual([201, 201]);
  });

  test('misaligned time (10:30) gives 400', async () => {
    const { user, resourceId } = await setup();
    expect((await book(user, resourceId, day(1), '10:30')).statusCode).toBe(400);
  });

  test('outside opening hours gives 400', async () => {
    const { user, resourceId } = await setup();
    expect((await book(user, resourceId, day(1), '05:00')).statusCode).toBe(400);
    expect((await book(user, resourceId, day(1), '22:00')).statusCode).toBe(400);
  });

  test('past slot gives 400', async () => {
    const { user, resourceId } = await setup();
    expect((await book(user, resourceId, day(-1), '10:00')).statusCode).toBe(400);
  });

  test('too far ahead gives 400', async () => {
    const { user, resourceId } = await setup();
    expect((await book(user, resourceId, day(60), '10:00')).statusCode).toBe(400);
  });

  test('unknown resource gives 404', async () => {
    const { user } = await setup();
    const res = await book(user, '507f1f77bcf86cd799439011', day(1), '10:00');
    expect(res.statusCode).toBe(404);
  });

  test('simultaneous requests: exactly one wins', async () => {
    const { user, other, resourceId } = await setup();
    const [a, b] = await Promise.all([
      book(user, resourceId, day(1), '12:00'),
      book(other, resourceId, day(1), '12:00'),
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409]);
  });

  test('missing or impossible date gives 400', async () => {
    const { user, resourceId } = await setup();
    const none = await request(app).post('/api/bookings').set(auth(user)).send({ resourceId, startTime: '10:00' });
    const bad = await book(user, resourceId, '2026-02-30', '10:00');
    expect([none.statusCode, bad.statusCode]).toEqual([400, 400]);
  });
});

describe('cancel booking', () => {
  test('owner cancels, then slot can be booked again', async () => {
    const { user, other, resourceId } = await setup();
    const { body } = await book(user, resourceId, day(1), '10:00');

    const cancel = await request(app).patch(`/api/bookings/${body.booking._id}/cancel`).set(auth(user));
    expect(cancel.statusCode).toBe(200);
    expect(cancel.body.booking.status).toBe('cancelled');

    const again = await book(other, resourceId, day(1), '10:00');
    expect(again.statusCode).toBe(201);
  });

  test("other user cannot cancel (403), admin can", async () => {
    const { admin, user, other, resourceId } = await setup();
    const { body } = await book(user, resourceId, day(1), '10:00');
    const url = `/api/bookings/${body.booking._id}/cancel`;

    expect((await request(app).patch(url).set(auth(other))).statusCode).toBe(403);
    expect((await request(app).patch(url).set(auth(admin))).statusCode).toBe(200);
  });

  test('cancelling twice gives 409', async () => {
    const { user, resourceId } = await setup();
    const { body } = await book(user, resourceId, day(1), '10:00');
    const url = `/api/bookings/${body.booking._id}/cancel`;
    await request(app).patch(url).set(auth(user));
    expect((await request(app).patch(url).set(auth(user))).statusCode).toBe(409);
  });
});

describe('listing', () => {
  test('/mine returns only own bookings', async () => {
    const { user, other, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');
    await book(other, resourceId, day(1), '11:00');
    const res = await request(app).get('/api/bookings/mine').set(auth(user));
    expect(res.body.count).toBe(1);
  });

  test('admin sees all with filters, user gets 403', async () => {
    const { admin, user, other, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');
    await book(other, resourceId, day(2), '10:00');

    const all = await request(app).get('/api/bookings').set(auth(admin));
    expect(all.body.count).toBe(2);

    const filtered = await request(app).get(`/api/bookings?date=${day(1)}`).set(auth(admin));
    expect(filtered.body.count).toBe(1);

    expect((await request(app).get('/api/bookings').set(auth(user))).statusCode).toBe(403);
  });
  test('admin list with invalid date gives 400', async () => {
    const { admin } = await setup();
    const res = await request(app).get('/api/bookings?date=foo').set(auth(admin));
    expect(res.statusCode).toBe(400);
  });
});

describe('resource guard', () => {
  test('cannot delete or change slot length with future bookings', async () => {
    const { admin, user, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');

    const del = await request(app).delete(`/api/resources/${resourceId}`).set(auth(admin));
    expect(del.statusCode).toBe(409);

    const change = await request(app).put(`/api/resources/${resourceId}`).set(auth(admin))
      .send({ ...court, slotMinutes: 30 });
    expect(change.statusCode).toBe(409);
  });

  test('renaming is allowed even with bookings', async () => {
    const { admin, user, resourceId } = await setup();
    await book(user, resourceId, day(1), '10:00');
    const res = await request(app).put(`/api/resources/${resourceId}`).set(auth(admin))
      .send({ ...court, name: 'Court A' });
    expect(res.statusCode).toBe(200);
  });

  test('delete works after bookings are cancelled', async () => {
    const { admin, user, resourceId } = await setup();
    const { body } = await book(user, resourceId, day(1), '10:00');
    await request(app).patch(`/api/bookings/${body.booking._id}/cancel`).set(auth(user));
    const del = await request(app).delete(`/api/resources/${resourceId}`).set(auth(admin));
    expect(del.statusCode).toBe(200);
  });
});
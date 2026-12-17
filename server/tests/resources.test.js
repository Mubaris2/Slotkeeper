const request = require('supertest');
const app = require('../src/app');
const { createUserAndToken } = require('./helpers');

const court = { name: 'Court 1', type: 'badminton', openTime: '06:00', closeTime: '22:00', slotMinutes: 60 };
const auth = (token) => ({ Authorization: `Bearer ${token}` });

describe('resources', () => {
  test('401 when not logged in', async () => {
    const res = await request(app).get('/api/resources');
    expect(res.statusCode).toBe(401);
  });

  test('user cannot create resource (403)', async () => {
    const token = await createUserAndToken('user');
    const res = await request(app).post('/api/resources').set(auth(token)).send(court);
    expect(res.statusCode).toBe(403);
  });

  test('admin creates, user can list', async () => {
    const adminToken = await createUserAndToken('admin');
    const userToken = await createUserAndToken('user');

    const created = await request(app).post('/api/resources').set(auth(adminToken)).send(court);
    expect(created.statusCode).toBe(201);

    const list = await request(app).get('/api/resources').set(auth(userToken));
    expect(list.statusCode).toBe(200);
    expect(list.body.count).toBe(1);
  });

  test('rejects closeTime before openTime', async () => {
    const token = await createUserAndToken('admin');
    const res = await request(app).post('/api/resources').set(auth(token))
      .send({ ...court, openTime: '20:00', closeTime: '08:00' });
    expect(res.statusCode).toBe(400);
  });

  test('rejects slot length that does not divide window', async () => {
    const token = await createUserAndToken('admin');
    const res = await request(app).post('/api/resources').set(auth(token))
      .send({ ...court, openTime: '09:00', closeTime: '10:00', slotMinutes: 45 });
    expect(res.statusCode).toBe(400);
  });

  test('admin updates and deletes, then 404', async () => {
    const token = await createUserAndToken('admin');
    const { body } = await request(app).post('/api/resources').set(auth(token)).send(court);
    const id = body.resource._id;

    const upd = await request(app).put(`/api/resources/${id}`).set(auth(token)).send({ ...court, name: 'Court A' });
    expect(upd.body.resource.name).toBe('Court A');

    const del = await request(app).delete(`/api/resources/${id}`).set(auth(token));
    expect(del.statusCode).toBe(200);

    const get = await request(app).get(`/api/resources/${id}`).set(auth(token));
    expect(get.statusCode).toBe(404);
  });

  test('bad id format gives 400', async () => {
    const token = await createUserAndToken('user');
    const res = await request(app).get('/api/resources/not-an-id').set(auth(token));
    expect(res.statusCode).toBe(400);
  });

  test('rejects slotMinutes 0 and negative', async () => {
    const token = await createUserAndToken('admin');
    for (const slotMinutes of [0, -30]) {
      const res = await request(app).post('/api/resources').set(auth(token)).send({ ...court, slotMinutes });
      expect(res.statusCode).toBe(400);
    }
  });

  test('rejects malformed open and close times', async () => {
    const token = await createUserAndToken('admin');
    const a = await request(app).post('/api/resources').set(auth(token)).send({ ...court, openTime: 'abc' });
    const b = await request(app).post('/api/resources').set(auth(token)).send({ ...court, closeTime: '25:99' });
    expect([a.statusCode, b.statusCode]).toEqual([400, 400]);
  });
});
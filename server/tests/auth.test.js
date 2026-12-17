const request = require('supertest');
const app = require('../src/app');
const { createUserAndToken } = require('./helpers');

const valid = { name: 'Asha', email: 'asha@test.com', password: 'Password123' };

describe('POST /api/auth/register', () => {
  test('creates user, returns token, hides hash', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.statusCode).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('user');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  test('ignores role sent by client', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  test('rejects duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.statusCode).toBe(409);
  });

  test('rejects short password with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, password: '123' });
    expect(res.statusCode).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(valid));

  test('logs in with correct password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(res.statusCode).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('wrong password gives 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'WrongPass1' });
    expect(res.statusCode).toBe(401);
  });

  test('unknown email gives same 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'no@test.com', password: 'Password123' });
    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });
});

describe('GET /api/auth/me', () => {
  test('401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });

  test('200 with token', async () => {
    const token = await createUserAndToken('user');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.user.email).toBe('user@test.com');
  });
});
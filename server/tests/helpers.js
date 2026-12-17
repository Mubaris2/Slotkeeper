const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');

const PASSWORD = 'Password123';

async function createUserAndToken(role = 'user', email = `${role}@test.com`) {
  await User.create({
    name: role,
    email,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role,
  });
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  return res.body.token;
}

module.exports = { createUserAndToken, PASSWORD };
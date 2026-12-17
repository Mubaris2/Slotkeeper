const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '12', 10);

// Fake hash, made once at startup. Used when email not found.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', ROUNDS);

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

const toPublic = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
});

async function register({ name, email, password }) {
  const exists = await User.findOne({ email });
  if (exists) throw new AppError('Email already registered', 409);

  const passwordHash = await bcrypt.hash(password, ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  return { user: toPublic(user), token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');

  // Always run bcrypt, even if user missing
  const hashToCheck = user ? user.passwordHash : DUMMY_HASH;
  const ok = await bcrypt.compare(password, hashToCheck);

  if (!user || !ok) throw new AppError('Invalid email or password', 401);
  return { user: toPublic(user), token: signToken(user) };
}

module.exports = { register, login };
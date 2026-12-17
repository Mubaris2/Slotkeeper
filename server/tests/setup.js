const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test_secret';
  mongo = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  await mongoose.connect(mongo.getUri(), {
    runtimeAdapters: { os: require('os') },
  });
}, 180000);

afterEach(async () => {
  const { collections } = mongoose.connection;
  for (const key in collections) await collections[key].deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
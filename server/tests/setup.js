const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test_secret';
  process.env.FACILITY_TIMEZONE = 'Asia/Kolkata';
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  await mongoose.connect(mongo.getUri(), {
    // workaround for mongodb driver >= 7.6 bug under Jest (NODE-7832)
    runtimeAdapters: { os: require('os') },
  });
  // Build indexes now. The race test needs the unique index to exist.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}, 180000);

afterEach(async () => {
  const { collections } = mongoose.connection;
  for (const key in collections) await collections[key].deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
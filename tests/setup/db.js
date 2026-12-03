/**
 * Starts a throwaway in-memory MongoDB for integration tests.
 * mongodb-memory-server downloads a MongoDB binary the first time it runs.
 * To use one already installed, set MONGOMS_SYSTEM_BINARY=/path/to/mongod.
 */
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;

async function startDatabase() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await mongoose.syncIndexes();
}

async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function stopDatabase() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

function useTestDatabase() {
  beforeAll(startDatabase);
  afterEach(clearDatabase);
  afterAll(stopDatabase);
}

module.exports = { useTestDatabase };

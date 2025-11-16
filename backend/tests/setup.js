/**
 * Test Setup - Initialize test database and utilities
 * Runs before all tests
 */

const { MongoClient } = require('mongodb');

let testClient;
let testDb;

const TEST_DB_URL = process.env.TEST_MONGODB_URL || 'mongodb://localhost:27017';
const TEST_DB_NAME = 'inv_tracker_test';

/**
 * Setup test database before all tests
 */
beforeAll(async () => {
  console.log('\n📦 Setting up test database...');
  testClient = new MongoClient(TEST_DB_URL);
  await testClient.connect();
  testDb = testClient.db(TEST_DB_NAME);
  global.testDb = testDb;
  console.log('✅ Test database connected: ' + TEST_DB_NAME);
});

/**
 * Clean up test database after all tests
 */
afterAll(async () => {
  console.log('\n🧹 Cleaning up test database...');
  if (testClient) {
    // Drop entire test database
    await testDb.dropDatabase();
    await testClient.close();
    console.log('✅ Test database cleaned and connection closed');
  }
});

/**
 * Clear all collections before each test
 */
beforeEach(async () => {
  const collections = await testDb.listCollections().toArray();
  for (const collection of collections) {
    await testDb.collection(collection.name).deleteMany({});
  }
});

module.exports = { testDb };

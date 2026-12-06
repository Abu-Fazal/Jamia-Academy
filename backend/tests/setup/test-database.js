import { connectToDatabase, disconnectFromDatabase } from "../../src/config/database.js";

export function getTestMongoUri() {
  return process.env.TEST_MONGODB_URI || process.env.MONGODB_TEST_URI || "";
}

export function hasTestDatabase() {
  return Boolean(getTestMongoUri());
}

export async function setupTestDatabase() {
  const uri = getTestMongoUri();
  if (!uri) {
    return false;
  }
  await connectToDatabase(uri);
  return true;
}

export async function teardownTestDatabase() {
  await disconnectFromDatabase();
}

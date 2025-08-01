import { promises as fs } from 'fs';
import { join } from 'path';

// Test data directory
export const TEST_DATA_DIR = join(process.cwd(), 'test-data');

// Clean up test data before and after tests
beforeEach(async () => {
  await cleanupTestData();
});

afterEach(async () => {
  await cleanupTestData();
});

async function cleanupTestData() {
  try {
    await fs.rm(TEST_DATA_DIR, { recursive: true, force: true });
  } catch (error) {
    // Ignore errors if directory doesn't exist
  }
}
import { pool } from '../src/db/config';

// Global test setup
beforeAll(async () => {
  // Skip database connection for unit tests with mocks
  // Check if pool.query is a mock function
  if (jest.isMockFunction(pool.query)) {
    return;
  }

  // Test database connection for integration tests
  try {
    await pool.query('SELECT NOW()');
  } catch (error) {
    console.error('Database connection failed:', error);
    throw error;
  }
});

// Global test teardown
afterAll(async () => {
  // Skip for mocked tests
  if (jest.isMockFunction(pool.query)) {
    return;
  }
  
  await pool.end();
});

// Helper function to clean up test data
export async function cleanupTestData() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM transactions');
    await client.query('DELETE FROM budgets');
    await client.query('DELETE FROM savings_goals');
    await client.query('DELETE FROM categories WHERE is_default = FALSE');
    await client.query('DELETE FROM users');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

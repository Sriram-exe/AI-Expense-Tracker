import { pool } from './config';

const DEFAULT_CATEGORIES = [
  'Food',
  'Shopping',
  'Travel',
  'Bills',
  'Entertainment',
  'Healthcare',
  'Education',
  'Other'
];

async function seedDefaultCategories() {
  const client = await pool.connect();
  
  try {
    console.log('Seeding default categories...');
    
    for (const categoryName of DEFAULT_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (name, is_default, user_id)
         VALUES ($1, TRUE, NULL)
         ON CONFLICT DO NOTHING`,
        [categoryName]
      );
    }
    
    console.log(`Successfully seeded ${DEFAULT_CATEGORIES.length} default categories!`);
  } catch (error) {
    console.error('Seeding failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedDefaultCategories()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

export default seedDefaultCategories;

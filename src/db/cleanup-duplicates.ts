import { pool } from './config';

async function cleanupDuplicateCategories() {
  const client = await pool.connect();
  
  try {
    console.log('Starting cleanup of duplicate default categories...');
    
    // Find and delete duplicate default categories, keeping only the oldest one for each name
    const result = await client.query(`
      DELETE FROM categories
      WHERE id IN (
        SELECT id
        FROM (
          SELECT id, name,
                 ROW_NUMBER() OVER (PARTITION BY name ORDER BY created_at ASC) as row_num
          FROM categories
          WHERE user_id IS NULL AND is_default = TRUE
        ) t
        WHERE row_num > 1
      )
      RETURNING name
    `);
    
    console.log(`Deleted ${result.rowCount} duplicate categories`);
    
    if (result.rowCount > 0) {
      console.log('Deleted duplicates for:', result.rows.map(r => r.name).join(', '));
    }
    
    // Show remaining default categories
    const remaining = await client.query(`
      SELECT name, COUNT(*) as count
      FROM categories
      WHERE user_id IS NULL AND is_default = TRUE
      GROUP BY name
      ORDER BY name
    `);
    
    console.log('\nRemaining default categories:');
    remaining.rows.forEach(row => {
      console.log(`  ${row.name}: ${row.count} instance(s)`);
    });
    
    console.log('\nCleanup completed successfully!');
  } catch (error) {
    console.error('Cleanup failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run cleanup if this file is executed directly
if (require.main === module) {
  cleanupDuplicateCategories()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

export default cleanupDuplicateCategories;

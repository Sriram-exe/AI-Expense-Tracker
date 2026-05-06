import { pool } from '../../../src/db/config';

describe('Database Connection', () => {
  test('should connect to database successfully', async () => {
    const result = await pool.query('SELECT NOW()');
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].now).toBeInstanceOf(Date);
  });

  test('should have required tables created', async () => {
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'categories', 'transactions', 'budgets', 'savings_goals')
      ORDER BY table_name
    `);
    
    const tableNames = result.rows.map(row => row.table_name);
    expect(tableNames).toContain('users');
    expect(tableNames).toContain('categories');
    expect(tableNames).toContain('transactions');
    expect(tableNames).toContain('budgets');
    expect(tableNames).toContain('savings_goals');
  });

  test('should have default categories seeded', async () => {
    const result = await pool.query(
      'SELECT name FROM categories WHERE is_default = TRUE ORDER BY name'
    );
    
    const categoryNames = result.rows.map(row => row.name);
    expect(categoryNames).toContain('Food');
    expect(categoryNames).toContain('Shopping');
    expect(categoryNames).toContain('Travel');
    expect(categoryNames).toContain('Bills');
    expect(categoryNames).toContain('Entertainment');
    expect(categoryNames).toContain('Healthcare');
    expect(categoryNames).toContain('Education');
    expect(categoryNames).toContain('Other');
  });
});

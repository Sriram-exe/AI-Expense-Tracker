import analyticsService from '../../../src/services/analyticsService';
import pool from '../../../src/db/config';

describe('AnalyticsService', () => {
  let testUserId: string;
  let testUser2Id: string;
  let foodCategoryId: string;
  let shoppingCategoryId: string;
  let travelCategoryId: string;

  beforeAll(async () => {
    // Create test users
    const user1Result = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['test-analytics@example.com', 'hashedpassword', 0]
    );
    testUserId = user1Result.rows[0].id;

    const user2Result = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['test-analytics2@example.com', 'hashedpassword', 0]
    );
    testUser2Id = user2Result.rows[0].id;

    // Get default categories
    const categories = await pool.query(
      `SELECT id, name FROM categories WHERE is_default = true AND name IN ('Food', 'Shopping', 'Travel')`
    );
    
    const categoryMap = new Map(categories.rows.map(row => [row.name, row.id]));
    foodCategoryId = categoryMap.get('Food')!;
    shoppingCategoryId = categoryMap.get('Shopping')!;
    travelCategoryId = categoryMap.get('Travel')!;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM transactions WHERE user_id IN ($1, $2)', [testUserId, testUser2Id]);
    await pool.query('DELETE FROM users WHERE id IN ($1, $2)', [testUserId, testUser2Id]);
  });

  afterEach(async () => {
    // Clean up transactions after each test
    await pool.query('DELETE FROM transactions WHERE user_id IN ($1, $2)', [testUserId, testUser2Id]);
  });

  describe('calculateTotalSpending', () => {
    it('should calculate total spending for a date range', async () => {
      // Create test transactions
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-01-20'),
           ($1, $2, 75.50, '2024-01-25')`,
        [testUserId, foodCategoryId]
      );

      const total = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(total).toBe(225.50);
    });

    it('should return 0 for date range with no transactions', async () => {
      const total = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-02-28')
      );

      expect(total).toBe(0);
    });

    it('should only include transactions within date range', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-02-15'),
           ($1, $2, 75.00, '2024-03-15')`,
        [testUserId, foodCategoryId]
      );

      const total = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-02-28')
      );

      expect(total).toBe(50.00);
    });

    it('should only include transactions for the specified user', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($3, $2, 200.00, '2024-01-15')`,
        [testUserId, foodCategoryId, testUser2Id]
      );

      const total = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(total).toBe(100.00);
    });
  });

  describe('getCategoryBreakdown', () => {
    it('should return breakdown by category with percentages', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-01-20'),
           ($1, $3, 75.00, '2024-01-15'),
           ($1, $4, 25.00, '2024-01-15')`,
        [testUserId, foodCategoryId, shoppingCategoryId, travelCategoryId]
      );

      const breakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(breakdown).toHaveLength(3);
      
      // Should be ordered by amount descending
      expect(breakdown[0].categoryId).toBe(foodCategoryId);
      expect(breakdown[0].amount).toBe(150.00);
      expect(breakdown[0].percentage).toBeCloseTo(60, 1); // 150/250 * 100

      expect(breakdown[1].categoryId).toBe(shoppingCategoryId);
      expect(breakdown[1].amount).toBe(75.00);
      expect(breakdown[1].percentage).toBeCloseTo(30, 1); // 75/250 * 100

      expect(breakdown[2].categoryId).toBe(travelCategoryId);
      expect(breakdown[2].amount).toBe(25.00);
      expect(breakdown[2].percentage).toBeCloseTo(10, 1); // 25/250 * 100
    });

    it('should return empty array when no transactions exist', async () => {
      const breakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(breakdown).toEqual([]);
    });

    it('should include category names in breakdown', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES ($1, $2, 100.00, '2024-01-15')`,
        [testUserId, foodCategoryId]
      );

      const breakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(breakdown[0].categoryName).toBe('Food');
    });

    it('should sum amounts correctly for the same category', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-01-20'),
           ($1, $2, 25.50, '2024-01-25')`,
        [testUserId, foodCategoryId]
      );

      const breakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(breakdown).toHaveLength(1);
      expect(breakdown[0].amount).toBe(175.50);
      expect(breakdown[0].percentage).toBe(100);
    });
  });

  describe('getSpendingTrends', () => {
    it('should return monthly spending trends', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-01-20'),
           ($1, $2, 75.00, '2024-02-15'),
           ($1, $2, 125.00, '2024-03-15')`,
        [testUserId, foodCategoryId]
      );

      const trends = await analyticsService.getSpendingTrends(testUserId, 12);

      expect(trends.length).toBeGreaterThan(0);
      
      // Find the months we inserted
      const jan2024 = trends.find(t => t.month === '2024-01');
      const feb2024 = trends.find(t => t.month === '2024-02');
      const mar2024 = trends.find(t => t.month === '2024-03');

      expect(jan2024?.amount).toBe(150.00);
      expect(feb2024?.amount).toBe(75.00);
      expect(mar2024?.amount).toBe(125.00);
    });

    it('should return trends in chronological order', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-03-15'),
           ($1, $2, 50.00, '2024-01-15'),
           ($1, $2, 75.00, '2024-02-15')`,
        [testUserId, foodCategoryId]
      );

      const trends = await analyticsService.getSpendingTrends(testUserId, 12);

      // Filter to only our test months
      const testMonths = trends.filter(t => 
        t.month === '2024-01' || t.month === '2024-02' || t.month === '2024-03'
      );

      expect(testMonths[0].month).toBe('2024-01');
      expect(testMonths[1].month).toBe('2024-02');
      expect(testMonths[2].month).toBe('2024-03');
    });
  });

  describe('compareMonths', () => {
    it('should compare spending between two months', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 50.00, '2024-01-20'),
           ($1, $2, 200.00, '2024-02-15'),
           ($1, $2, 100.00, '2024-02-20')`,
        [testUserId, foodCategoryId]
      );

      const comparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );

      expect(comparison.currentMonth).toBe(300.00);
      expect(comparison.previousMonth).toBe(150.00);
      expect(comparison.percentageChange).toBeCloseTo(100, 1); // (300-150)/150 * 100
    });

    it('should handle negative percentage change', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 200.00, '2024-01-15'),
           ($1, $2, 100.00, '2024-02-15')`,
        [testUserId, foodCategoryId]
      );

      const comparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );

      expect(comparison.currentMonth).toBe(100.00);
      expect(comparison.previousMonth).toBe(200.00);
      expect(comparison.percentageChange).toBeCloseTo(-50, 1); // (100-200)/200 * 100
    });

    it('should return 0 percentage change when previous month has no spending', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES ($1, $2, 100.00, '2024-02-15')`,
        [testUserId, foodCategoryId]
      );

      const comparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );

      expect(comparison.currentMonth).toBe(100.00);
      expect(comparison.previousMonth).toBe(0);
      expect(comparison.percentageChange).toBe(0);
    });

    it('should handle months with no spending in either period', async () => {
      const comparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );

      expect(comparison.currentMonth).toBe(0);
      expect(comparison.previousMonth).toBe(0);
      expect(comparison.percentageChange).toBe(0);
    });
  });

  describe('getTopCategories', () => {
    it('should return top 3 categories by spending', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 500.00, '2024-01-15'),
           ($1, $3, 300.00, '2024-01-15'),
           ($1, $4, 200.00, '2024-01-15')`,
        [testUserId, foodCategoryId, shoppingCategoryId, travelCategoryId]
      );

      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories).toHaveLength(3);
      expect(topCategories[0].categoryId).toBe(foodCategoryId);
      expect(topCategories[0].amount).toBe(500.00);
      expect(topCategories[1].categoryId).toBe(shoppingCategoryId);
      expect(topCategories[1].amount).toBe(300.00);
      expect(topCategories[2].categoryId).toBe(travelCategoryId);
      expect(topCategories[2].amount).toBe(200.00);
    });

    it('should limit results to top 3 even with more categories', async () => {
      // Get more categories
      const categories = await pool.query(
        `SELECT id FROM categories WHERE is_default = true LIMIT 5`
      );
      const categoryIds = categories.rows.map(row => row.id);

      // Insert transactions for 5 categories
      for (let i = 0; i < 5; i++) {
        await pool.query(
          `INSERT INTO transactions (user_id, category_id, amount, date)
           VALUES ($1, $2, $3, '2024-01-15')`,
          [testUserId, categoryIds[i], (5 - i) * 100]
        );
      }

      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories).toHaveLength(3);
      expect(topCategories[0].amount).toBe(500.00);
      expect(topCategories[1].amount).toBe(400.00);
      expect(topCategories[2].amount).toBe(300.00);
    });

    it('should aggregate multiple transactions in the same category', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 100.00, '2024-01-15'),
           ($1, $2, 150.00, '2024-01-20'),
           ($1, $2, 50.00, '2024-01-25')`,
        [testUserId, foodCategoryId]
      );

      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories).toHaveLength(1);
      expect(topCategories[0].amount).toBe(300.00);
    });

    it('should include category names', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES ($1, $2, 100.00, '2024-01-15')`,
        [testUserId, foodCategoryId]
      );

      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories[0].categoryName).toBe('Food');
    });

    it('should return empty array when no transactions exist', async () => {
      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories).toEqual([]);
    });

    it('should respect date range filter', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date)
         VALUES 
           ($1, $2, 500.00, '2024-01-15'),
           ($1, $3, 300.00, '2024-02-15')`,
        [testUserId, foodCategoryId, shoppingCategoryId]
      );

      const topCategories = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );

      expect(topCategories).toHaveLength(1);
      expect(topCategories[0].categoryId).toBe(foodCategoryId);
    });
  });
});

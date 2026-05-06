import analyticsService from '../../../src/services/analyticsService';
import transactionService from '../../../src/services/transactionService';
import pool from '../../../src/db/config';
import { TransactionInput } from '../../../src/types/models';

describe('Analytics Recalculation on Transaction Modifications', () => {
  let testUserId: string;
  let foodCategoryId: string;
  let shoppingCategoryId: string;

  beforeAll(async () => {
    // Create test user
    const userResult = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['test-analytics-recalc@example.com', 'hashedpassword', 0]
    );
    testUserId = userResult.rows[0].id;

    // Get default categories
    const categories = await pool.query(
      `SELECT id, name FROM categories WHERE is_default = true AND name IN ('Food', 'Shopping')`
    );
    
    const categoryMap = new Map(categories.rows.map(row => [row.name, row.id]));
    foodCategoryId = categoryMap.get('Food')!;
    shoppingCategoryId = categoryMap.get('Shopping')!;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM transactions WHERE user_id = $1', [testUserId]);
    await pool.query('DELETE FROM users WHERE id = $1', [testUserId]);
  });

  afterEach(async () => {
    // Clean up transactions after each test
    await pool.query('DELETE FROM transactions WHERE user_id = $1', [testUserId]);
  });

  describe('updateTransaction triggers analytics updates', () => {
    it('should reflect updated amount in total spending calculation', async () => {
      // Create initial transaction
      const input: TransactionInput = {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
        description: 'Initial transaction',
      };

      const transaction = await transactionService.createTransaction(testUserId, input);

      // Verify initial total
      const initialTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialTotal).toBe(100.00);

      // Update transaction amount
      await transactionService.updateTransaction(testUserId, transaction.id, {
        amount: 150.00,
      });

      // Verify updated total reflects the change
      const updatedTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedTotal).toBe(150.00);
    });

    it('should reflect updated category in category breakdown', async () => {
      // Create initial transaction
      const input: TransactionInput = {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      };

      const transaction = await transactionService.createTransaction(testUserId, input);

      // Verify initial breakdown
      const initialBreakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialBreakdown).toHaveLength(1);
      expect(initialBreakdown[0].categoryId).toBe(foodCategoryId);
      expect(initialBreakdown[0].amount).toBe(100.00);

      // Update transaction category
      await transactionService.updateTransaction(testUserId, transaction.id, {
        categoryId: shoppingCategoryId,
      });

      // Verify updated breakdown reflects the change
      const updatedBreakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedBreakdown).toHaveLength(1);
      expect(updatedBreakdown[0].categoryId).toBe(shoppingCategoryId);
      expect(updatedBreakdown[0].amount).toBe(100.00);
    });

    it('should reflect updated date in date range filtering', async () => {
      // Create initial transaction
      const input: TransactionInput = {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      };

      const transaction = await transactionService.createTransaction(testUserId, input);

      // Verify initial total for January
      const janTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(janTotal).toBe(100.00);

      // Update transaction date to February
      await transactionService.updateTransaction(testUserId, transaction.id, {
        date: '2024-02-15',
      });

      // Verify January total is now 0
      const updatedJanTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedJanTotal).toBe(0);

      // Verify February total is now 100
      const febTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-02-28')
      );
      expect(febTotal).toBe(100.00);
    });

    it('should reflect updated transaction in top categories', async () => {
      // Create transactions
      await transactionService.createTransaction(testUserId, {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      });

      const shoppingTransaction = await transactionService.createTransaction(testUserId, {
        amount: 50.00,
        categoryId: shoppingCategoryId,
        date: '2024-01-15',
      });

      // Verify initial top categories
      const initialTop = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialTop[0].categoryId).toBe(foodCategoryId);
      expect(initialTop[1].categoryId).toBe(shoppingCategoryId);

      // Update shopping transaction to have higher amount
      await transactionService.updateTransaction(testUserId, shoppingTransaction.id, {
        amount: 200.00,
      });

      // Verify updated top categories reflects the change
      const updatedTop = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedTop[0].categoryId).toBe(shoppingCategoryId);
      expect(updatedTop[0].amount).toBe(200.00);
      expect(updatedTop[1].categoryId).toBe(foodCategoryId);
      expect(updatedTop[1].amount).toBe(100.00);
    });
  });

  describe('deleteTransaction triggers analytics updates', () => {
    it('should reflect deleted transaction in total spending calculation', async () => {
      // Create transactions
      const transaction1 = await transactionService.createTransaction(testUserId, {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      });

      await transactionService.createTransaction(testUserId, {
        amount: 50.00,
        categoryId: foodCategoryId,
        date: '2024-01-20',
      });

      // Verify initial total
      const initialTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialTotal).toBe(150.00);

      // Delete first transaction
      await transactionService.deleteTransaction(testUserId, transaction1.id);

      // Verify updated total reflects the deletion
      const updatedTotal = await analyticsService.calculateTotalSpending(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedTotal).toBe(50.00);
    });

    it('should reflect deleted transaction in category breakdown', async () => {
      // Create transactions in different categories
      const foodTransaction = await transactionService.createTransaction(testUserId, {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      });

      await transactionService.createTransaction(testUserId, {
        amount: 50.00,
        categoryId: shoppingCategoryId,
        date: '2024-01-15',
      });

      // Verify initial breakdown
      const initialBreakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialBreakdown).toHaveLength(2);

      // Delete food transaction
      await transactionService.deleteTransaction(testUserId, foodTransaction.id);

      // Verify updated breakdown reflects the deletion
      const updatedBreakdown = await analyticsService.getCategoryBreakdown(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedBreakdown).toHaveLength(1);
      expect(updatedBreakdown[0].categoryId).toBe(shoppingCategoryId);
      expect(updatedBreakdown[0].amount).toBe(50.00);
      expect(updatedBreakdown[0].percentage).toBe(100);
    });

    it('should reflect deleted transaction in top categories', async () => {
      // Create transactions
      const transaction1 = await transactionService.createTransaction(testUserId, {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      });

      await transactionService.createTransaction(testUserId, {
        amount: 50.00,
        categoryId: shoppingCategoryId,
        date: '2024-01-15',
      });

      // Verify initial top categories
      const initialTop = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(initialTop).toHaveLength(2);

      // Delete food transaction
      await transactionService.deleteTransaction(testUserId, transaction1.id);

      // Verify updated top categories reflects the deletion
      const updatedTop = await analyticsService.getTopCategories(
        testUserId,
        new Date('2024-01-01'),
        new Date('2024-01-31')
      );
      expect(updatedTop).toHaveLength(1);
      expect(updatedTop[0].categoryId).toBe(shoppingCategoryId);
    });

    it('should reflect deleted transaction in month comparison', async () => {
      // Create transactions in different months
      const janTransaction = await transactionService.createTransaction(testUserId, {
        amount: 100.00,
        categoryId: foodCategoryId,
        date: '2024-01-15',
      });

      await transactionService.createTransaction(testUserId, {
        amount: 150.00,
        categoryId: foodCategoryId,
        date: '2024-02-15',
      });

      // Verify initial comparison
      const initialComparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );
      expect(initialComparison.currentMonth).toBe(150.00);
      expect(initialComparison.previousMonth).toBe(100.00);
      expect(initialComparison.percentageChange).toBeCloseTo(50, 1);

      // Delete January transaction
      await transactionService.deleteTransaction(testUserId, janTransaction.id);

      // Verify updated comparison reflects the deletion
      const updatedComparison = await analyticsService.compareMonths(
        testUserId,
        new Date('2024-02-01'),
        new Date('2024-01-01')
      );
      expect(updatedComparison.currentMonth).toBe(150.00);
      expect(updatedComparison.previousMonth).toBe(0);
      expect(updatedComparison.percentageChange).toBe(0);
    });
  });
});

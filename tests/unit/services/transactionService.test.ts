import transactionService from '../../../src/services/transactionService';
import pool from '../../../src/db/config';
import { TransactionInput } from '../../../src/types/models';

describe('TransactionService', () => {
  let testUserId: string;
  let testCategoryId: string;

  beforeAll(async () => {
    // Create a test user
    const userResult = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['test-transaction@example.com', 'hashedpassword', 0]
    );
    testUserId = userResult.rows[0].id;

    // Get a default category
    const categoryResult = await pool.query(
      `SELECT id FROM categories WHERE is_default = true LIMIT 1`
    );
    testCategoryId = categoryResult.rows[0].id;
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

  describe('createTransaction', () => {
    it('should create a transaction with all fields', async () => {
      const input: TransactionInput = {
        amount: 50.00,
        categoryId: testCategoryId,
        date: '2024-01-15',
        description: 'Test transaction',
      };

      const transaction = await transactionService.createTransaction(testUserId, input);

      expect(transaction.id).toBeDefined();
      expect(transaction.userId).toBe(testUserId);
      expect(transaction.categoryId).toBe(testCategoryId);
      expect(transaction.amount).toBe(50.00);
      expect(transaction.date).toEqual(new Date('2024-01-15'));
      expect(transaction.description).toBe('Test transaction');
      expect(transaction.createdAt).toBeDefined();
      expect(transaction.updatedAt).toBeDefined();
    });

    it('should create a transaction without description', async () => {
      const input: TransactionInput = {
        amount: 25.50,
        categoryId: testCategoryId,
        date: '2024-01-16',
      };

      const transaction = await transactionService.createTransaction(testUserId, input);

      expect(transaction.description).toBeNull();
      expect(transaction.amount).toBe(25.50);
    });

    it('should reject transaction with missing amount', async () => {
      const input: any = {
        categoryId: testCategoryId,
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Amount and category are required');
    });

    it('should reject transaction with missing category', async () => {
      const input: any = {
        amount: 50.00,
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Amount and category are required');
    });

    it('should reject transaction with negative amount', async () => {
      const input: TransactionInput = {
        amount: -10.00,
        categoryId: testCategoryId,
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Amount must be a positive number');
    });

    it('should reject transaction with zero amount', async () => {
      const input: TransactionInput = {
        amount: 0,
        categoryId: testCategoryId,
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Amount must be a positive number');
    });

    it('should reject transaction with non-numeric amount', async () => {
      const input: any = {
        amount: 'not-a-number',
        categoryId: testCategoryId,
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Amount must be a positive number');
    });

    it('should reject transaction with invalid date format', async () => {
      const input: TransactionInput = {
        amount: 50.00,
        categoryId: testCategoryId,
        date: '15-01-2024',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Invalid date format. Use YYYY-MM-DD');
    });

    it('should reject transaction with invalid category', async () => {
      const input: TransactionInput = {
        amount: 50.00,
        categoryId: '00000000-0000-0000-0000-000000000000',
        date: '2024-01-15',
      };

      await expect(
        transactionService.createTransaction(testUserId, input)
      ).rejects.toThrow('Category not found');
    });
  });

  describe('getTransactions', () => {
    beforeEach(async () => {
      // Create test transactions
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES 
         ($1, $2, 100.00, '2024-01-15', 'First transaction'),
         ($1, $2, 50.00, '2024-01-20', 'Second transaction'),
         ($1, $2, 75.00, '2024-02-10', 'Third transaction')`,
        [testUserId, testCategoryId]
      );
    });

    it('should return all transactions in reverse chronological order', async () => {
      const transactions = await transactionService.getTransactions(testUserId);

      expect(transactions).toHaveLength(3);
      expect(transactions[0].description).toBe('Third transaction');
      expect(transactions[1].description).toBe('Second transaction');
      expect(transactions[2].description).toBe('First transaction');
    });

    it('should filter transactions by date range', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(transactions).toHaveLength(2);
      expect(transactions.every(t => t.date >= new Date('2024-01-01') && t.date <= new Date('2024-01-31'))).toBe(true);
    });

    it('should filter transactions by start date only', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        startDate: '2024-01-20',
      });

      expect(transactions).toHaveLength(2);
    });

    it('should filter transactions by end date only', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        endDate: '2024-01-20',
      });

      expect(transactions).toHaveLength(2);
    });

    it('should filter transactions by category', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        categoryId: testCategoryId,
      });

      expect(transactions).toHaveLength(3);
      expect(transactions.every(t => t.categoryId === testCategoryId)).toBe(true);
    });

    it('should search transactions by description (case-insensitive)', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        search: 'first',
      });

      expect(transactions).toHaveLength(1);
      expect(transactions[0].description).toBe('First transaction');
    });

    it('should search transactions with partial match', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        search: 'transaction',
      });

      expect(transactions).toHaveLength(3);
    });

    it('should return empty array when no transactions match filters', async () => {
      const transactions = await transactionService.getTransactions(testUserId, {
        startDate: '2025-01-01',
      });

      expect(transactions).toHaveLength(0);
    });

    it('should only return transactions for the specified user', async () => {
      // Create another user with transactions
      const otherUserResult = await pool.query(
        `INSERT INTO users (email, password_hash, monthly_income)
         VALUES ($1, $2, $3)
         RETURNING id`,
        ['other-user@example.com', 'hashedpassword', 0]
      );
      const otherUserId = otherUserResult.rows[0].id;

      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES ($1, $2, 200.00, '2024-01-15', 'Other user transaction')`,
        [otherUserId, testCategoryId]
      );

      const transactions = await transactionService.getTransactions(testUserId);

      expect(transactions).toHaveLength(3);
      expect(transactions.every(t => t.userId === testUserId)).toBe(true);

      // Clean up
      await pool.query('DELETE FROM transactions WHERE user_id = $1', [otherUserId]);
      await pool.query('DELETE FROM users WHERE id = $1', [otherUserId]);
    });
  });

  describe('updateTransaction', () => {
    let transactionId: string;

    beforeEach(async () => {
      const result = await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES ($1, $2, 100.00, '2024-01-15', 'Original transaction')
         RETURNING id`,
        [testUserId, testCategoryId]
      );
      transactionId = result.rows[0].id;
    });

    it('should update transaction amount', async () => {
      const updated = await transactionService.updateTransaction(testUserId, transactionId, {
        amount: 150.00,
      });

      expect(updated.amount).toBe(150.00);
      expect(updated.description).toBe('Original transaction');
    });

    it('should update transaction category', async () => {
      // Get another category
      const categories = await pool.query(
        `SELECT id FROM categories WHERE is_default = true AND id != $1 LIMIT 1`,
        [testCategoryId]
      );
      const newCategoryId = categories.rows[0].id;

      const updated = await transactionService.updateTransaction(testUserId, transactionId, {
        categoryId: newCategoryId,
      });

      expect(updated.categoryId).toBe(newCategoryId);
    });

    it('should update transaction date', async () => {
      const updated = await transactionService.updateTransaction(testUserId, transactionId, {
        date: '2024-02-20',
      });

      expect(updated.date).toEqual(new Date('2024-02-20'));
    });

    it('should update transaction description', async () => {
      const updated = await transactionService.updateTransaction(testUserId, transactionId, {
        description: 'Updated description',
      });

      expect(updated.description).toBe('Updated description');
    });

    it('should update multiple fields at once', async () => {
      const updated = await transactionService.updateTransaction(testUserId, transactionId, {
        amount: 200.00,
        description: 'Completely updated',
        date: '2024-03-01',
      });

      expect(updated.amount).toBe(200.00);
      expect(updated.description).toBe('Completely updated');
      expect(updated.date).toEqual(new Date('2024-03-01'));
    });

    it('should reject update with invalid amount', async () => {
      await expect(
        transactionService.updateTransaction(testUserId, transactionId, {
          amount: -50.00,
        })
      ).rejects.toThrow('Amount must be a positive number');
    });

    it('should reject update with invalid category', async () => {
      await expect(
        transactionService.updateTransaction(testUserId, transactionId, {
          categoryId: '00000000-0000-0000-0000-000000000000',
        })
      ).rejects.toThrow('Category not found');
    });

    it('should reject update for non-existent transaction', async () => {
      await expect(
        transactionService.updateTransaction(testUserId, '00000000-0000-0000-0000-000000000000', {
          amount: 150.00,
        })
      ).rejects.toThrow('Transaction not found');
    });

    it('should reject update for transaction belonging to another user', async () => {
      // Create another user
      const otherUserResult = await pool.query(
        `INSERT INTO users (email, password_hash, monthly_income)
         VALUES ($1, $2, $3)
         RETURNING id`,
        ['other-user-update@example.com', 'hashedpassword', 0]
      );
      const otherUserId = otherUserResult.rows[0].id;

      await expect(
        transactionService.updateTransaction(otherUserId, transactionId, {
          amount: 150.00,
        })
      ).rejects.toThrow('Transaction not found');

      // Clean up
      await pool.query('DELETE FROM users WHERE id = $1', [otherUserId]);
    });
  });

  describe('deleteTransaction', () => {
    let transactionId: string;

    beforeEach(async () => {
      const result = await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES ($1, $2, 100.00, '2024-01-15', 'To be deleted')
         RETURNING id`,
        [testUserId, testCategoryId]
      );
      transactionId = result.rows[0].id;
    });

    it('should delete a transaction', async () => {
      await transactionService.deleteTransaction(testUserId, transactionId);

      const result = await pool.query(
        'SELECT id FROM transactions WHERE id = $1',
        [transactionId]
      );

      expect(result.rows).toHaveLength(0);
    });

    it('should reject delete for non-existent transaction', async () => {
      await expect(
        transactionService.deleteTransaction(testUserId, '00000000-0000-0000-0000-000000000000')
      ).rejects.toThrow('Transaction not found');
    });

    it('should reject delete for transaction belonging to another user', async () => {
      // Create another user
      const otherUserResult = await pool.query(
        `INSERT INTO users (email, password_hash, monthly_income)
         VALUES ($1, $2, $3)
         RETURNING id`,
        ['other-user-delete@example.com', 'hashedpassword', 0]
      );
      const otherUserId = otherUserResult.rows[0].id;

      await expect(
        transactionService.deleteTransaction(otherUserId, transactionId)
      ).rejects.toThrow('Transaction not found');

      // Clean up
      await pool.query('DELETE FROM users WHERE id = $1', [otherUserId]);
    });
  });

  describe('exportTransactions', () => {
    beforeEach(async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES 
         ($1, $2, 100.00, '2024-01-15', 'Export test 1'),
         ($1, $2, 50.00, '2024-01-20', 'Export test 2')`,
        [testUserId, testCategoryId]
      );
    });

    it('should export transactions as JSON', async () => {
      const buffer = await transactionService.exportTransactions(testUserId, 'json');
      const data = JSON.parse(buffer.toString());

      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(2);
      expect(data[0]).toHaveProperty('id');
      expect(data[0]).toHaveProperty('amount');
      expect(data[0]).toHaveProperty('categoryId');
      expect(data[0]).toHaveProperty('date');
      expect(data[0]).toHaveProperty('description');
      expect(data[0]).toHaveProperty('createdAt');
    });

    it('should export transactions as CSV', async () => {
      const buffer = await transactionService.exportTransactions(testUserId, 'csv');
      const csv = buffer.toString();
      const lines = csv.split('\n');

      expect(lines[0]).toBe('date,amount,category,description,timestamp');
      expect(lines).toHaveLength(3); // Header + 2 data rows
      expect(lines[1]).toContain('2024-01-20'); // Newest first
      expect(lines[2]).toContain('2024-01-15');
      // CSV should include category name, not just ID
      expect(lines[1]).toMatch(/\d{4}-\d{2}-\d{2},[\d.]+,\w+/);
    });

    it('should export transactions with date range filter', async () => {
      const buffer = await transactionService.exportTransactions(testUserId, 'json', {
        startDate: '2024-01-20',
      });
      const data = JSON.parse(buffer.toString());

      expect(data).toHaveLength(1);
      expect(data[0].description).toBe('Export test 2');
    });

    it('should handle CSV export with special characters in description', async () => {
      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, description)
         VALUES ($1, $2, 25.00, '2024-01-25', 'Test with "quotes" and, commas')`,
        [testUserId, testCategoryId]
      );

      const buffer = await transactionService.exportTransactions(testUserId, 'csv');
      const csv = buffer.toString();

      expect(csv).toContain('""quotes""'); // Escaped quotes
    });
  });
});

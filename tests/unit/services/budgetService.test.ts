import { BudgetService } from '../../../src/services/budgetService';
import pool from '../../../src/db/config';
import { BudgetInput } from '../../../src/types/models';

// Mock the database pool
jest.mock('../../../src/db/config', () => ({
  __esModule: true,
  default: {
    query: jest.fn(),
  },
}));

describe('BudgetService', () => {
  let budgetService: BudgetService;
  const mockPool = pool as any;
  const testUserId = 'test-user-123';
  const testCategoryId = 'test-category-123';
  const testBudgetId = 'budget-123';

  beforeEach(() => {
    budgetService = new BudgetService();
    jest.clearAllMocks();
  });

  describe('createBudget', () => {
    it('should create a category-specific budget', async () => {
      const budgetData: BudgetInput = {
        categoryId: testCategoryId,
        amount: 500,
        period: 'monthly',
      };

      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '500.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock category verification
      mockPool.query.mockResolvedValueOnce({ rows: [{ id: testCategoryId }] } as any);
      // Mock existing budget check
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);
      // Mock budget insertion
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);

      const budget = await budgetService.createBudget(testUserId, budgetData);

      expect(budget).toBeDefined();
      expect(budget.userId).toBe(testUserId);
      expect(budget.categoryId).toBe(testCategoryId);
      expect(budget.amount).toBe(500);
      expect(budget.period).toBe('monthly');
    });

    it('should create an overall monthly budget when categoryId is not provided', async () => {
      const budgetData: BudgetInput = {
        amount: 2000,
        period: 'monthly',
      };

      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: null,
        amount: '2000.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock existing budget check
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);
      // Mock budget insertion
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);

      const budget = await budgetService.createBudget(testUserId, budgetData);

      expect(budget).toBeDefined();
      expect(budget.userId).toBe(testUserId);
      expect(budget.categoryId).toBeNull();
      expect(budget.amount).toBe(2000);
    });

    it('should reject budget with invalid amount (negative)', async () => {
      const budgetData: BudgetInput = {
        categoryId: testCategoryId,
        amount: -100,
        period: 'monthly',
      };

      await expect(budgetService.createBudget(testUserId, budgetData)).rejects.toThrow(
        'Budget amount must be positive'
      );
    });

    it('should reject budget with invalid amount (zero)', async () => {
      const budgetData: BudgetInput = {
        categoryId: testCategoryId,
        amount: 0,
        period: 'monthly',
      };

      await expect(budgetService.createBudget(testUserId, budgetData)).rejects.toThrow(
        'Budget amount must be positive'
      );
    });

    it('should reject duplicate budget for the same category', async () => {
      const budgetData: BudgetInput = {
        categoryId: testCategoryId,
        amount: 500,
        period: 'monthly',
      };

      // Mock category verification
      mockPool.query.mockResolvedValueOnce({ rows: [{ id: testCategoryId }] } as any);
      // Mock existing budget check - budget already exists
      mockPool.query.mockResolvedValueOnce({ rows: [{ id: testBudgetId }] } as any);

      await expect(budgetService.createBudget(testUserId, budgetData)).rejects.toThrow(
        'Budget already exists for this category'
      );
    });

    it('should reject budget with non-existent category', async () => {
      const budgetData: BudgetInput = {
        categoryId: '00000000-0000-0000-0000-000000000000',
        amount: 500,
        period: 'monthly',
      };

      // Mock category verification - category not found
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);

      await expect(budgetService.createBudget(testUserId, budgetData)).rejects.toThrow(
        'Category not found'
      );
    });
  });

  describe('getBudgets', () => {
    it('should return empty array when user has no budgets', async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);

      const budgets = await budgetService.getBudgets(testUserId);

      expect(budgets).toEqual([]);
    });

    it('should return budgets with spending calculations', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '500.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '100.00' }] } as any);

      const budgets = await budgetService.getBudgets(testUserId);

      expect(budgets).toHaveLength(1);
      expect(budgets[0].amount).toBe(500);
      expect(budgets[0].currentSpending).toBe(100);
      expect(budgets[0].percentage).toBe(20); // 100/500 * 100
      expect(budgets[0].status).toBe('normal');
    });

    it('should calculate spending percentage correctly', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '1000.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 450 spent
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '450.00' }] } as any);

      const budgets = await budgetService.getBudgets(testUserId);

      expect(budgets[0].currentSpending).toBe(450);
      expect(budgets[0].percentage).toBe(45);
      expect(budgets[0].status).toBe('normal');
    });
  });

  describe('updateBudget', () => {
    it('should update budget amount', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '750.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock existing budget check
      mockPool.query.mockResolvedValueOnce({ rows: [{ id: testBudgetId }] } as any);
      // Mock update query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);

      const updatedBudget = await budgetService.updateBudget(testUserId, testBudgetId, 750);

      expect(updatedBudget.id).toBe(testBudgetId);
      expect(updatedBudget.amount).toBe(750);
      expect(updatedBudget.categoryId).toBe(testCategoryId);
    });

    it('should reject update with invalid amount', async () => {
      await expect(budgetService.updateBudget(testUserId, testBudgetId, -100)).rejects.toThrow(
        'Budget amount must be positive'
      );
    });

    it('should reject update for non-existent budget', async () => {
      // Mock existing budget check - budget not found
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);

      await expect(
        budgetService.updateBudget(testUserId, '00000000-0000-0000-0000-000000000000', 500)
      ).rejects.toThrow('Budget not found');
    });
  });

  describe('calculateSpending', () => {
    it('should calculate spending for category-specific budget', async () => {
      // Mock budget details
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '350.00' }] } as any);

      const spending = await budgetService.calculateSpending(testUserId, testBudgetId, new Date());

      expect(spending).toBe(350);
    });

    it('should calculate spending for overall monthly budget', async () => {
      // Mock budget details - null category_id means overall budget
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: null }] } as any);
      // Mock spending calculation - sum of all transactions
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '700.00' }] } as any);

      const spending = await budgetService.calculateSpending(testUserId, testBudgetId, new Date());

      expect(spending).toBe(700);
    });

    it('should only include transactions from the current month', async () => {
      // Mock budget details
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - only current month
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '100.00' }] } as any);

      const spending = await budgetService.calculateSpending(testUserId, testBudgetId, new Date());

      expect(spending).toBe(100);
      
      // Verify the query includes date range parameters
      const queryCall = mockPool.query.mock.calls[1];
      expect(queryCall[0]).toContain('date >=');
      expect(queryCall[0]).toContain('date <=');
    });
  });

  describe('checkBudgetThresholds', () => {
    it('should detect warning at 90% threshold', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '1000.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 900 (90%)
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '900.00' }] } as any);
      // Mock category name query
      mockPool.query.mockResolvedValueOnce({ rows: [{ name: 'Test Category' }] } as any);

      const alerts = await budgetService.checkBudgetThresholds(testUserId);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].status).toBe('warning');
      expect(alerts[0].percentage).toBe(90);
      expect(alerts[0].currentSpending).toBe(900);
      expect(alerts[0].amount).toBe(1000);
    });

    it('should detect alert at 100% threshold', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '500.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 500 (100%)
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '500.00' }] } as any);
      // Mock category name query
      mockPool.query.mockResolvedValueOnce({ rows: [{ name: 'Test Category' }] } as any);

      const alerts = await budgetService.checkBudgetThresholds(testUserId);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].status).toBe('alert');
      expect(alerts[0].percentage).toBe(100);
    });

    it('should detect alert when spending exceeds budget', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '500.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 600 (120%)
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '600.00' }] } as any);
      // Mock category name query
      mockPool.query.mockResolvedValueOnce({ rows: [{ name: 'Test Category' }] } as any);

      const alerts = await budgetService.checkBudgetThresholds(testUserId);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].status).toBe('alert');
      expect(alerts[0].percentage).toBe(120);
    });

    it('should not return alerts for budgets below 90%', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '1000.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 800 (80%)
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '800.00' }] } as any);

      const alerts = await budgetService.checkBudgetThresholds(testUserId);

      expect(alerts).toHaveLength(0);
    });

    it('should include category name in alerts', async () => {
      const mockBudget = {
        id: testBudgetId,
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '500.00',
        period: 'monthly',
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Mock getBudgets query
      mockPool.query.mockResolvedValueOnce({ rows: [mockBudget] } as any);
      // Mock budget details for calculateSpending
      mockPool.query.mockResolvedValueOnce({ rows: [{ category_id: testCategoryId }] } as any);
      // Mock spending calculation - 450 (90%)
      mockPool.query.mockResolvedValueOnce({ rows: [{ total: '450.00' }] } as any);
      // Mock category name query
      mockPool.query.mockResolvedValueOnce({ rows: [{ name: 'Test Category' }] } as any);

      const alerts = await budgetService.checkBudgetThresholds(testUserId);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].categoryName).toBe('Test Category');
      expect(alerts[0].categoryId).toBe(testCategoryId);
    });
  });
});

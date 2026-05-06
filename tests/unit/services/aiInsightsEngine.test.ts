import { AIInsightsEngine } from '../../../src/services/aiInsightsEngine';
import pool from '../../../src/db/config';
import budgetService from '../../../src/services/budgetService';
import savingsGoalService from '../../../src/services/savingsGoalService';

// Mock the database pool
jest.mock('../../../src/db/config', () => ({
  query: jest.fn(),
}));

// Mock the budget service
jest.mock('../../../src/services/budgetService', () => ({
  checkBudgetThresholds: jest.fn(),
}));

// Mock the savings goal service
jest.mock('../../../src/services/savingsGoalService', () => ({
  getSavingsGoals: jest.fn(),
}));

describe('AIInsightsEngine', () => {
  let aiInsightsEngine: AIInsightsEngine;
  const mockUserId = 'user-123';

  beforeEach(() => {
    aiInsightsEngine = new AIInsightsEngine();
    jest.clearAllMocks();
  });

  describe('hasMinimumData', () => {
    it('should return true when user has 7 or more days of data', async () => {
      // Mock transaction data from 10 days ago
      const tenDaysAgo = new Date();
      tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

      (pool.query as jest.Mock).mockResolvedValue({
        rows: [{ earliest_date: tenDaysAgo }],
      });

      const result = await aiInsightsEngine.hasMinimumData(mockUserId);
      expect(result).toBe(true);
    });

    it('should return false when user has less than 7 days of data', async () => {
      // Mock transaction data from 5 days ago
      const fiveDaysAgo = new Date();
      fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

      (pool.query as jest.Mock).mockResolvedValue({
        rows: [{ earliest_date: fiveDaysAgo }],
      });

      const result = await aiInsightsEngine.hasMinimumData(mockUserId);
      expect(result).toBe(false);
    });

    it('should return false when user has no transactions', async () => {
      (pool.query as jest.Mock).mockResolvedValue({
        rows: [{ earliest_date: null }],
      });

      const result = await aiInsightsEngine.hasMinimumData(mockUserId);
      expect(result).toBe(false);
    });

    it('should return true when user has exactly 7 days of data', async () => {
      // Mock transaction data from exactly 7 days ago
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      (pool.query as jest.Mock).mockResolvedValue({
        rows: [{ earliest_date: sevenDaysAgo }],
      });

      const result = await aiInsightsEngine.hasMinimumData(mockUserId);
      expect(result).toBe(true);
    });
  });

  describe('detectOverspending', () => {
    it('should detect overspending when current spending exceeds historical by 20%', async () => {
      const categoryId = 'cat-123';

      // Mock categories query
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ category_id: categoryId }],
        })
        // Mock current period spending (last 30 days): $120
        .mockResolvedValueOnce({
          rows: [{ total: '120' }],
        })
        // Mock historical spending (30-60 days ago): $100
        .mockResolvedValueOnce({
          rows: [{ total: '100' }],
        })
        // Mock category name query
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        });

      const insights = await aiInsightsEngine.detectOverspending(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('alert');
      expect(insights[0].priority).toBe('high');
      expect(insights[0].title).toBe('Overspending Detected');
      expect(insights[0].categoryId).toBe(categoryId);
      expect(insights[0].message).toContain('Food');
      expect(insights[0].message).toContain('20.0%');
    });

    it('should not detect overspending when increase is less than 20%', async () => {
      const categoryId = 'cat-123';

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ category_id: categoryId }],
        })
        // Current: $115 (only 15% increase)
        .mockResolvedValueOnce({
          rows: [{ total: '115' }],
        })
        // Historical: $100
        .mockResolvedValueOnce({
          rows: [{ total: '100' }],
        });

      const insights = await aiInsightsEngine.detectOverspending(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should not detect overspending when historical spending is zero', async () => {
      const categoryId = 'cat-123';

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ category_id: categoryId }],
        })
        // Current: $100
        .mockResolvedValueOnce({
          rows: [{ total: '100' }],
        })
        // Historical: $0
        .mockResolvedValueOnce({
          rows: [{ total: '0' }],
        });

      const insights = await aiInsightsEngine.detectOverspending(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should detect overspending at exactly 20% threshold', async () => {
      const categoryId = 'cat-123';

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({
          rows: [{ category_id: categoryId }],
        })
        // Current: $120 (exactly 20% increase)
        .mockResolvedValueOnce({
          rows: [{ total: '120' }],
        })
        // Historical: $100
        .mockResolvedValueOnce({
          rows: [{ total: '100' }],
        })
        .mockResolvedValueOnce({
          rows: [{ name: 'Shopping' }],
        });

      const insights = await aiInsightsEngine.detectOverspending(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].message).toContain('20.0%');
    });
  });

  describe('generateBudgetWarnings', () => {
    it('should generate warnings for budgets at 90% threshold', async () => {
      const mockBudgetAlerts = [
        {
          budgetId: 'budget-123',
          categoryId: 'cat-123',
          categoryName: 'Food',
          amount: 500,
          currentSpending: 450,
          percentage: 90,
          status: 'warning' as const,
        },
      ];

      (budgetService.checkBudgetThresholds as jest.Mock).mockResolvedValue(mockBudgetAlerts);

      const insights = await aiInsightsEngine.generateBudgetWarnings(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('alert');
      expect(insights[0].priority).toBe('medium');
      expect(insights[0].title).toBe('Budget Warning');
      expect(insights[0].message).toContain('approaching');
      expect(insights[0].message).toContain('Food');
      expect(insights[0].message).toContain('$450.00');
      expect(insights[0].message).toContain('$500.00');
    });

    it('should generate alerts for budgets at 100% or above', async () => {
      const mockBudgetAlerts = [
        {
          budgetId: 'budget-123',
          categoryId: 'cat-123',
          categoryName: 'Shopping',
          amount: 300,
          currentSpending: 350,
          percentage: 116.7,
          status: 'alert' as const,
        },
      ];

      (budgetService.checkBudgetThresholds as jest.Mock).mockResolvedValue(mockBudgetAlerts);

      const insights = await aiInsightsEngine.generateBudgetWarnings(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('alert');
      expect(insights[0].priority).toBe('high');
      expect(insights[0].title).toBe('Budget Exceeded');
      expect(insights[0].message).toContain('exceeded');
      expect(insights[0].message).toContain('Shopping');
    });

    it('should handle overall budget warnings without category name', async () => {
      const mockBudgetAlerts = [
        {
          budgetId: 'budget-123',
          categoryId: null,
          categoryName: undefined,
          amount: 2000,
          currentSpending: 1900,
          percentage: 95,
          status: 'warning' as const,
        },
      ];

      (budgetService.checkBudgetThresholds as jest.Mock).mockResolvedValue(mockBudgetAlerts);

      const insights = await aiInsightsEngine.generateBudgetWarnings(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].message).toContain('Overall');
    });

    it('should return empty array when no budget alerts exist', async () => {
      (budgetService.checkBudgetThresholds as jest.Mock).mockResolvedValue([]);

      const insights = await aiInsightsEngine.generateBudgetWarnings(mockUserId);

      expect(insights).toHaveLength(0);
    });
  });

  describe('detectSpendingIncrease', () => {
    it('should detect spending increase of 10% or more', async () => {
      (pool.query as jest.Mock)
        // Current month total: $1100
        .mockResolvedValueOnce({
          rows: [{ total: '1100' }],
        })
        // Previous month total: $1000
        .mockResolvedValueOnce({
          rows: [{ total: '1000' }],
        })
        // Current month by category
        .mockResolvedValueOnce({
          rows: [
            { category_id: 'cat-1', total: '600' },
            { category_id: 'cat-2', total: '500' },
          ],
        })
        // Previous month by category
        .mockResolvedValueOnce({
          rows: [
            { category_id: 'cat-1', total: '400' },
            { category_id: 'cat-2', total: '600' },
          ],
        })
        // Category name for cat-1
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        });

      const insight = await aiInsightsEngine.detectSpendingIncrease(mockUserId);

      expect(insight).not.toBeNull();
      expect(insight!.type).toBe('pattern');
      expect(insight!.priority).toBe('medium');
      expect(insight!.title).toBe('Spending Increase Detected');
      expect(insight!.message).toContain('10.0%');
      expect(insight!.message).toContain('Food');
      expect(insight!.message).toContain('50.0%'); // Food increased from 400 to 600
    });

    it('should not detect spending increase when less than 10%', async () => {
      (pool.query as jest.Mock)
        // Current: $1050 (only 5% increase)
        .mockResolvedValueOnce({
          rows: [{ total: '1050' }],
        })
        // Previous: $1000
        .mockResolvedValueOnce({
          rows: [{ total: '1000' }],
        });

      const insight = await aiInsightsEngine.detectSpendingIncrease(mockUserId);

      expect(insight).toBeNull();
    });

    it('should not detect spending increase when previous month is zero', async () => {
      (pool.query as jest.Mock)
        // Current: $1000
        .mockResolvedValueOnce({
          rows: [{ total: '1000' }],
        })
        // Previous: $0
        .mockResolvedValueOnce({
          rows: [{ total: '0' }],
        });

      const insight = await aiInsightsEngine.detectSpendingIncrease(mockUserId);

      expect(insight).toBeNull();
    });

    it('should detect spending increase at exactly 10% threshold', async () => {
      (pool.query as jest.Mock)
        // Current: $1100 (exactly 10% increase)
        .mockResolvedValueOnce({
          rows: [{ total: '1100' }],
        })
        // Previous: $1000
        .mockResolvedValueOnce({
          rows: [{ total: '1000' }],
        })
        // Mock category queries
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1', total: '1100' }],
        })
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1', total: '1000' }],
        })
        .mockResolvedValueOnce({
          rows: [{ name: 'Shopping' }],
        });

      const insight = await aiInsightsEngine.detectSpendingIncrease(mockUserId);

      expect(insight).not.toBeNull();
      expect(insight!.message).toContain('10.0%');
    });
  });

  describe('identifyHighestIncreaseCategory', () => {
    it('should identify category with highest percentage increase', async () => {
      const currentStart = new Date('2024-01-01');
      const currentEnd = new Date('2024-01-31');
      const previousStart = new Date('2023-12-01');
      const previousEnd = new Date('2023-12-31');

      (pool.query as jest.Mock)
        // Current period by category
        .mockResolvedValueOnce({
          rows: [
            { category_id: 'cat-1', total: '600' }, // 50% increase
            { category_id: 'cat-2', total: '330' }, // 10% increase
          ],
        })
        // Previous period by category
        .mockResolvedValueOnce({
          rows: [
            { category_id: 'cat-1', total: '400' },
            { category_id: 'cat-2', total: '300' },
          ],
        })
        // Category name for cat-1
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        });

      const result = await aiInsightsEngine.identifyHighestIncreaseCategory(
        mockUserId,
        currentStart,
        currentEnd,
        previousStart,
        previousEnd
      );

      expect(result).not.toBeNull();
      expect(result!.categoryId).toBe('cat-1');
      expect(result!.categoryName).toBe('Food');
      expect(result!.percentageChange).toBeCloseTo(50, 1);
    });

    it('should return null when no categories have previous spending', async () => {
      const currentStart = new Date('2024-01-01');
      const currentEnd = new Date('2024-01-31');
      const previousStart = new Date('2023-12-01');
      const previousEnd = new Date('2023-12-31');

      (pool.query as jest.Mock)
        // Current period
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1', total: '500' }],
        })
        // Previous period (empty)
        .mockResolvedValueOnce({
          rows: [],
        });

      const result = await aiInsightsEngine.identifyHighestIncreaseCategory(
        mockUserId,
        currentStart,
        currentEnd,
        previousStart,
        previousEnd
      );

      expect(result).toBeNull();
    });
  });

  describe('generateInsights', () => {
    it('should return empty array when user has insufficient data', async () => {
      // Mock insufficient data (less than 7 days)
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

      (pool.query as jest.Mock).mockResolvedValue({
        rows: [{ earliest_date: threeDaysAgo }],
      });

      const insights = await aiInsightsEngine.generateInsights(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should generate all types of insights when user has sufficient data', async () => {
      // Mock sufficient data (10 days)
      const tenDaysAgo = new Date();
      tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

      (pool.query as jest.Mock)
        // hasMinimumData check
        .mockResolvedValueOnce({
          rows: [{ earliest_date: tenDaysAgo }],
        })
        // detectOverspending - categories
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1' }],
        })
        // detectOverspending - current spending
        .mockResolvedValueOnce({
          rows: [{ total: '150' }],
        })
        // detectOverspending - historical spending
        .mockResolvedValueOnce({
          rows: [{ total: '100' }],
        })
        // detectOverspending - category name
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        })
        // detectSpendingIncrease - current month
        .mockResolvedValueOnce({
          rows: [{ total: '1100' }],
        })
        // detectSpendingIncrease - previous month
        .mockResolvedValueOnce({
          rows: [{ total: '1000' }],
        })
        // identifyHighestIncreaseCategory - current
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1', total: '1100' }],
        })
        // identifyHighestIncreaseCategory - previous
        .mockResolvedValueOnce({
          rows: [{ category_id: 'cat-1', total: '1000' }],
        })
        // identifyHighestIncreaseCategory - category name
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        })
        // detectConsecutiveOverspending - get budgets
        .mockResolvedValueOnce({
          rows: [],
        });

      // Mock budget warnings
      (budgetService.checkBudgetThresholds as jest.Mock).mockResolvedValue([
        {
          budgetId: 'budget-1',
          categoryId: 'cat-1',
          categoryName: 'Food',
          amount: 500,
          currentSpending: 450,
          percentage: 90,
          status: 'warning' as const,
        },
      ]);

      // Mock savings goals (no goals behind schedule)
      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue([]);

      const insights = await aiInsightsEngine.generateInsights(mockUserId);

      // Should have: 1 overspending alert + 1 budget warning + 1 spending increase
      expect(insights.length).toBeGreaterThanOrEqual(3);
      
      const types = insights.map(i => i.type);
      expect(types).toContain('alert');
      expect(types).toContain('pattern');
    });
  });

  describe('generateSavingsRecommendations', () => {
    it('should generate recommendation when user is behind on savings goal', async () => {
      // Mock savings goal service
      const mockGoalsWithProgress = [
        {
          goal: {
            id: 'goal-123',
            userId: mockUserId,
            name: 'Emergency Fund',
            targetAmount: 10000,
            deadline: new Date('2024-12-31'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          requiredMonthlySavings: 1000,
          actualMonthlySavings: 600,
          progressPercentage: 60,
          monthsRemaining: 10,
        },
      ];

      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue(mockGoalsWithProgress);

      const insights = await aiInsightsEngine.generateSavingsRecommendations(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('suggestion');
      expect(insights[0].priority).toBe('medium');
      expect(insights[0].title).toBe('Behind on Savings Goal');
      expect(insights[0].message).toContain('Emergency Fund');
      expect(insights[0].message).toContain('400.00'); // Additional needed: 1000 - 600
      expect(insights[0].message).toContain('1000.00'); // Required
      expect(insights[0].message).toContain('600.00'); // Current
    });

    it('should not generate recommendation when user is on track', async () => {
      const mockGoalsWithProgress = [
        {
          goal: {
            id: 'goal-123',
            userId: mockUserId,
            name: 'Vacation',
            targetAmount: 5000,
            deadline: new Date('2024-12-31'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          requiredMonthlySavings: 500,
          actualMonthlySavings: 600, // Ahead of schedule
          progressPercentage: 120,
          monthsRemaining: 10,
        },
      ];

      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue(mockGoalsWithProgress);

      const insights = await aiInsightsEngine.generateSavingsRecommendations(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should handle multiple savings goals', async () => {
      const mockGoalsWithProgress = [
        {
          goal: {
            id: 'goal-1',
            userId: mockUserId,
            name: 'Emergency Fund',
            targetAmount: 10000,
            deadline: new Date('2024-12-31'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          requiredMonthlySavings: 1000,
          actualMonthlySavings: 600,
          progressPercentage: 60,
          monthsRemaining: 10,
        },
        {
          goal: {
            id: 'goal-2',
            userId: mockUserId,
            name: 'Car Down Payment',
            targetAmount: 5000,
            deadline: new Date('2024-12-31'),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          requiredMonthlySavings: 500,
          actualMonthlySavings: 300,
          progressPercentage: 60,
          monthsRemaining: 10,
        },
      ];

      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue(mockGoalsWithProgress);

      const insights = await aiInsightsEngine.generateSavingsRecommendations(mockUserId);

      expect(insights).toHaveLength(2);
      expect(insights[0].message).toContain('Emergency Fund');
      expect(insights[1].message).toContain('Car Down Payment');
    });
  });

  describe('detectConsecutiveOverspending', () => {
    it('should detect consecutive overspending for 2 months', async () => {
      const categoryId = 'cat-123';
      const budgetAmount = 500;

      (pool.query as jest.Mock)
        // Get budgets
        .mockResolvedValueOnce({
          rows: [{ id: 'budget-123', category_id: categoryId, amount: budgetAmount }],
        })
        // Month 0 (current) spending: $600 (over budget)
        .mockResolvedValueOnce({
          rows: [{ total: '600' }],
        })
        // Month 1 (previous) spending: $550 (over budget)
        .mockResolvedValueOnce({
          rows: [{ total: '550' }],
        })
        // Month 2 (2 months ago) spending: $400 (under budget)
        .mockResolvedValueOnce({
          rows: [{ total: '400' }],
        })
        // Category name
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        });

      const insights = await aiInsightsEngine.detectConsecutiveOverspending(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].type).toBe('suggestion');
      expect(insights[0].priority).toBe('high');
      expect(insights[0].title).toBe('Consistent Overspending Pattern');
      expect(insights[0].message).toContain('Food');
      expect(insights[0].message).toContain('2 consecutive months');
      expect(insights[0].categoryId).toBe(categoryId);
    });

    it('should detect consecutive overspending for 3 months', async () => {
      const categoryId = 'cat-123';
      const budgetAmount = 500;

      (pool.query as jest.Mock)
        // Get budgets
        .mockResolvedValueOnce({
          rows: [{ id: 'budget-123', category_id: categoryId, amount: budgetAmount }],
        })
        // Month 0: $600 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '600' }],
        })
        // Month 1: $550 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '550' }],
        })
        // Month 2: $520 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '520' }],
        })
        // Category name
        .mockResolvedValueOnce({
          rows: [{ name: 'Shopping' }],
        });

      const insights = await aiInsightsEngine.detectConsecutiveOverspending(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].message).toContain('3 consecutive months');
    });

    it('should not detect when overspending is not consecutive', async () => {
      const categoryId = 'cat-123';
      const budgetAmount = 500;

      (pool.query as jest.Mock)
        // Get budgets
        .mockResolvedValueOnce({
          rows: [{ id: 'budget-123', category_id: categoryId, amount: budgetAmount }],
        })
        // Month 0: $600 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '600' }],
        })
        // Month 1: $400 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '400' }],
        })
        // Month 2: $550 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '550' }],
        });

      const insights = await aiInsightsEngine.detectConsecutiveOverspending(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should not detect when only 1 month of overspending', async () => {
      const categoryId = 'cat-123';
      const budgetAmount = 500;

      (pool.query as jest.Mock)
        // Get budgets
        .mockResolvedValueOnce({
          rows: [{ id: 'budget-123', category_id: categoryId, amount: budgetAmount }],
        })
        // Month 0: $600 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '600' }],
        })
        // Month 1: $400 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '400' }],
        })
        // Month 2: $450 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '450' }],
        });

      const insights = await aiInsightsEngine.detectConsecutiveOverspending(mockUserId);

      expect(insights).toHaveLength(0);
    });

    it('should handle multiple budgets independently', async () => {
      const categoryId1 = 'cat-1';
      const categoryId2 = 'cat-2';
      const budgetAmount = 500;

      (pool.query as jest.Mock)
        // Get budgets
        .mockResolvedValueOnce({
          rows: [
            { id: 'budget-1', category_id: categoryId1, amount: budgetAmount },
            { id: 'budget-2', category_id: categoryId2, amount: budgetAmount },
          ],
        })
        // Category 1 - Month 0: $600 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '600' }],
        })
        // Category 1 - Month 1: $550 (over)
        .mockResolvedValueOnce({
          rows: [{ total: '550' }],
        })
        // Category 1 - Month 2: $400 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '400' }],
        })
        // Category 1 name
        .mockResolvedValueOnce({
          rows: [{ name: 'Food' }],
        })
        // Category 2 - Month 0: $400 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '400' }],
        })
        // Category 2 - Month 1: $450 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '450' }],
        })
        // Category 2 - Month 2: $480 (under)
        .mockResolvedValueOnce({
          rows: [{ total: '480' }],
        });

      const insights = await aiInsightsEngine.detectConsecutiveOverspending(mockUserId);

      expect(insights).toHaveLength(1);
      expect(insights[0].categoryId).toBe(categoryId1);
    });
  });

  describe('prioritizeSuggestions', () => {
    it('should prioritize budget alerts (high) first', () => {
      const insights = [
        {
          id: '1',
          type: 'pattern' as const,
          priority: 'medium' as const,
          title: 'Pattern',
          message: 'Pattern message',
          generatedAt: new Date(),
        },
        {
          id: '2',
          type: 'alert' as const,
          priority: 'high' as const,
          title: 'Alert',
          message: 'Alert message',
          generatedAt: new Date(),
        },
        {
          id: '3',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Suggestion',
          message: 'Suggestion message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      expect(prioritized[0].type).toBe('alert');
      expect(prioritized[0].priority).toBe('high');
    });

    it('should prioritize budget warnings (medium alerts) second', () => {
      const insights = [
        {
          id: '1',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Suggestion',
          message: 'Suggestion message',
          generatedAt: new Date(),
        },
        {
          id: '2',
          type: 'alert' as const,
          priority: 'medium' as const,
          title: 'Warning',
          message: 'Warning message',
          generatedAt: new Date(),
        },
        {
          id: '3',
          type: 'pattern' as const,
          priority: 'medium' as const,
          title: 'Pattern',
          message: 'Pattern message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      expect(prioritized[0].type).toBe('alert');
      expect(prioritized[0].priority).toBe('medium');
      expect(prioritized[1].type).toBe('suggestion');
      expect(prioritized[2].type).toBe('pattern');
    });

    it('should prioritize suggestions third', () => {
      const insights = [
        {
          id: '1',
          type: 'pattern' as const,
          priority: 'low' as const,
          title: 'Pattern',
          message: 'Pattern message',
          generatedAt: new Date(),
        },
        {
          id: '2',
          type: 'suggestion' as const,
          priority: 'high' as const,
          title: 'Suggestion',
          message: 'Suggestion message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      expect(prioritized[0].type).toBe('suggestion');
      expect(prioritized[1].type).toBe('pattern');
    });

    it('should prioritize patterns fourth', () => {
      const insights = [
        {
          id: '1',
          type: 'pattern' as const,
          priority: 'medium' as const,
          title: 'Pattern',
          message: 'Pattern message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      expect(prioritized[0].type).toBe('pattern');
    });

    it('should maintain priority order within same type', () => {
      const insights = [
        {
          id: '1',
          type: 'suggestion' as const,
          priority: 'low' as const,
          title: 'Low Priority',
          message: 'Low message',
          generatedAt: new Date(),
        },
        {
          id: '2',
          type: 'suggestion' as const,
          priority: 'high' as const,
          title: 'High Priority',
          message: 'High message',
          generatedAt: new Date(),
        },
        {
          id: '3',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Medium Priority',
          message: 'Medium message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      expect(prioritized[0].priority).toBe('high');
      expect(prioritized[1].priority).toBe('medium');
      expect(prioritized[2].priority).toBe('low');
    });

    it('should handle complete priority ordering correctly', () => {
      const insights = [
        {
          id: '1',
          type: 'pattern' as const,
          priority: 'low' as const,
          title: 'Pattern Low',
          message: 'Pattern message',
          generatedAt: new Date(),
        },
        {
          id: '2',
          type: 'suggestion' as const,
          priority: 'high' as const,
          title: 'Suggestion High',
          message: 'Suggestion message',
          generatedAt: new Date(),
        },
        {
          id: '3',
          type: 'alert' as const,
          priority: 'medium' as const,
          title: 'Alert Medium',
          message: 'Alert message',
          generatedAt: new Date(),
        },
        {
          id: '4',
          type: 'alert' as const,
          priority: 'high' as const,
          title: 'Alert High',
          message: 'Alert message',
          generatedAt: new Date(),
        },
        {
          id: '5',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Suggestion Medium',
          message: 'Suggestion message',
          generatedAt: new Date(),
        },
      ];

      const prioritized = aiInsightsEngine.prioritizeSuggestions(insights);

      // Expected order:
      // 1. Alert High (type: alert, priority: high)
      // 2. Alert Medium (type: alert, priority: medium)
      // 3. Suggestion High (type: suggestion, priority: high)
      // 4. Suggestion Medium (type: suggestion, priority: medium)
      // 5. Pattern Low (type: pattern, priority: low)
      expect(prioritized[0].id).toBe('4'); // Alert High
      expect(prioritized[1].id).toBe('3'); // Alert Medium
      expect(prioritized[2].id).toBe('2'); // Suggestion High
      expect(prioritized[3].id).toBe('5'); // Suggestion Medium
      expect(prioritized[4].id).toBe('1'); // Pattern Low
    });
  });
});

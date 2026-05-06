import { SavingsGoalService } from '../../../src/services/savingsGoalService';
import pool from '../../../src/db/config';

describe('SavingsGoalService', () => {
  let service: SavingsGoalService;
  let testUserId: string;

  beforeAll(async () => {
    service = new SavingsGoalService();

    // Create a test user
    const userResult = await pool.query(
      `INSERT INTO users (email, password_hash, monthly_income, created_at, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id`,
      ['savingsgoal@test.com', 'hashedpassword', 5000]
    );
    testUserId = userResult.rows[0].id;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM savings_goals WHERE user_id = $1', [testUserId]);
    await pool.query('DELETE FROM users WHERE id = $1', [testUserId]);
    await pool.end();
  });

  afterEach(async () => {
    // Clean up savings goals after each test
    await pool.query('DELETE FROM savings_goals WHERE user_id = $1', [testUserId]);
  });

  describe('createSavingsGoal', () => {
    it('should create a savings goal with valid data', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      const goalData = {
        name: 'Emergency Fund',
        targetAmount: 10000,
        deadline,
      };

      const goal = await service.createSavingsGoal(testUserId, goalData);

      expect(goal).toBeDefined();
      expect(goal.id).toBeDefined();
      expect(goal.userId).toBe(testUserId);
      expect(goal.name).toBe('Emergency Fund');
      expect(goal.targetAmount).toBe(10000);
      expect(goal.deadline).toBeInstanceOf(Date);
      expect(goal.createdAt).toBeInstanceOf(Date);
      expect(goal.updatedAt).toBeInstanceOf(Date);
    });

    it('should reject goal with missing name', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      const goalData = {
        name: '',
        targetAmount: 10000,
        deadline,
      };

      await expect(service.createSavingsGoal(testUserId, goalData)).rejects.toThrow(
        'Goal name is required'
      );
    });

    it('should reject goal with negative target amount', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      const goalData = {
        name: 'Invalid Goal',
        targetAmount: -1000,
        deadline,
      };

      await expect(service.createSavingsGoal(testUserId, goalData)).rejects.toThrow(
        'Target amount must be positive'
      );
    });

    it('should reject goal with zero target amount', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      const goalData = {
        name: 'Invalid Goal',
        targetAmount: 0,
        deadline,
      };

      await expect(service.createSavingsGoal(testUserId, goalData)).rejects.toThrow(
        'Target amount must be positive'
      );
    });

    it('should reject goal with past deadline', async () => {
      const pastDate = new Date();
      pastDate.setMonth(pastDate.getMonth() - 1);
      const deadline = pastDate.toISOString().split('T')[0];

      const goalData = {
        name: 'Past Goal',
        targetAmount: 10000,
        deadline,
      };

      await expect(service.createSavingsGoal(testUserId, goalData)).rejects.toThrow(
        'Deadline must be in the future'
      );
    });

    it('should reject goal with invalid date format', async () => {
      const goalData = {
        name: 'Invalid Date Goal',
        targetAmount: 10000,
        deadline: 'invalid-date',
      };

      await expect(service.createSavingsGoal(testUserId, goalData)).rejects.toThrow(
        'Invalid date format'
      );
    });
  });

  describe('getSavingsGoals', () => {
    it('should return empty array when user has no goals', async () => {
      const goals = await service.getSavingsGoals(testUserId);
      expect(goals).toEqual([]);
    });

    it('should return goals with progress calculations', async () => {
      // Create a savings goal
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 12);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Vacation Fund',
        targetAmount: 6000,
        deadline,
      });

      const goals = await service.getSavingsGoals(testUserId);

      expect(goals).toHaveLength(1);
      expect(goals[0].goal.name).toBe('Vacation Fund');
      expect(goals[0].goal.targetAmount).toBe(6000);
      expect(goals[0].requiredMonthlySavings).toBeGreaterThan(0);
      expect(goals[0].actualMonthlySavings).toBeDefined();
      expect(goals[0].progressPercentage).toBeDefined();
      expect(goals[0].monthsRemaining).toBeGreaterThan(0);
    });

    it('should calculate required monthly savings correctly', async () => {
      // Create a goal with 6 months deadline
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Test Goal',
        targetAmount: 6000,
        deadline,
      });

      const goals = await service.getSavingsGoals(testUserId);

      expect(goals).toHaveLength(1);
      // Required monthly savings should be approximately 1000 (6000 / 6 months)
      expect(goals[0].requiredMonthlySavings).toBeCloseTo(1000, 0);
    });

    it('should calculate actual monthly savings from income minus expenses', async () => {
      // User has monthly income of 5000 (set in beforeAll)
      // Add some transactions for current month
      const categoryResult = await pool.query(
        `SELECT id FROM categories WHERE is_default = true LIMIT 1`
      );
      const categoryId = categoryResult.rows[0].id;

      const today = new Date();
      const dateStr = today.toISOString().split('T')[0];

      await pool.query(
        `INSERT INTO transactions (user_id, category_id, amount, date, created_at, updated_at)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [testUserId, categoryId, 2000, dateStr]
      );

      // Create a savings goal
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Test Goal',
        targetAmount: 6000,
        deadline,
      });

      const goals = await service.getSavingsGoals(testUserId);

      expect(goals).toHaveLength(1);
      // Actual monthly savings should be 5000 - 2000 = 3000
      expect(goals[0].actualMonthlySavings).toBe(3000);

      // Clean up transaction
      await pool.query('DELETE FROM transactions WHERE user_id = $1', [testUserId]);
    });

    it('should return multiple goals sorted by deadline', async () => {
      const futureDate1 = new Date();
      futureDate1.setMonth(futureDate1.getMonth() + 3);
      const deadline1 = futureDate1.toISOString().split('T')[0];

      const futureDate2 = new Date();
      futureDate2.setMonth(futureDate2.getMonth() + 12);
      const deadline2 = futureDate2.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Short Term Goal',
        targetAmount: 3000,
        deadline: deadline1,
      });

      await service.createSavingsGoal(testUserId, {
        name: 'Long Term Goal',
        targetAmount: 12000,
        deadline: deadline2,
      });

      const goals = await service.getSavingsGoals(testUserId);

      expect(goals).toHaveLength(2);
      // Should be sorted by deadline (earliest first)
      expect(goals[0].goal.name).toBe('Short Term Goal');
      expect(goals[1].goal.name).toBe('Long Term Goal');
    });
  });

  describe('updateUserIncome', () => {
    it('should update user monthly income', async () => {
      await service.updateUserIncome(testUserId, 6000);

      const result = await pool.query(
        'SELECT monthly_income FROM users WHERE id = $1',
        [testUserId]
      );

      expect(parseFloat(result.rows[0].monthly_income)).toBe(6000);
    });

    it('should recalculate savings progress after income update', async () => {
      // Create a savings goal
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Test Goal',
        targetAmount: 6000,
        deadline,
      });

      // Get initial progress with income of 5000
      const goalsBefore = await service.getSavingsGoals(testUserId);
      const actualSavingsBefore = goalsBefore[0].actualMonthlySavings;

      // Update income to 7000
      await service.updateUserIncome(testUserId, 7000);

      // Get updated progress
      const goalsAfter = await service.getSavingsGoals(testUserId);
      const actualSavingsAfter = goalsAfter[0].actualMonthlySavings;

      // Actual savings should increase by 2000 (7000 - 5000)
      expect(actualSavingsAfter).toBe(actualSavingsBefore + 2000);

      // Reset income
      await service.updateUserIncome(testUserId, 5000);
    });

    it('should reject negative income', async () => {
      await expect(service.updateUserIncome(testUserId, -1000)).rejects.toThrow(
        'Monthly income cannot be negative'
      );
    });

    it('should allow zero income', async () => {
      await service.updateUserIncome(testUserId, 0);

      const result = await pool.query(
        'SELECT monthly_income FROM users WHERE id = $1',
        [testUserId]
      );

      expect(parseFloat(result.rows[0].monthly_income)).toBe(0);

      // Reset income
      await service.updateUserIncome(testUserId, 5000);
    });
  });

  describe('progress calculations', () => {
    it('should calculate progress percentage correctly', async () => {
      // Set income to 5000, no expenses
      await service.updateUserIncome(testUserId, 5000);

      // Create goal requiring 1000/month (6000 over 6 months)
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Test Goal',
        targetAmount: 6000,
        deadline,
      });

      const goals = await service.getSavingsGoals(testUserId);

      // With 5000 income and 0 expenses, actual savings is 5000
      // Required is ~1000, so progress should be ~500%
      expect(goals[0].actualMonthlySavings).toBe(5000);
      expect(goals[0].progressPercentage).toBeGreaterThan(400);
    });

    it('should handle zero income scenario', async () => {
      await service.updateUserIncome(testUserId, 0);

      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 6);
      const deadline = futureDate.toISOString().split('T')[0];

      await service.createSavingsGoal(testUserId, {
        name: 'Test Goal',
        targetAmount: 6000,
        deadline,
      });

      const goals = await service.getSavingsGoals(testUserId);

      // With 0 income, actual savings should be 0 or negative
      expect(goals[0].actualMonthlySavings).toBeLessThanOrEqual(0);

      // Reset income
      await service.updateUserIncome(testUserId, 5000);
    });
  });
});

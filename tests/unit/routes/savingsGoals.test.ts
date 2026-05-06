import request from 'supertest';
import express from 'express';
import savingsGoalRoutes from '../../../src/routes/savingsGoals';
import savingsGoalService from '../../../src/services/savingsGoalService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/savingsGoalService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/savings-goals', savingsGoalRoutes);

describe('Savings Goal Routes', () => {
  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const mockToken = 'valid-jwt-token';

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock authentication by default
    (authService.verifyToken as jest.Mock).mockReturnValue({
      userId: mockUserId,
      email: 'test@example.com',
    });
  });

  describe('POST /api/savings-goals', () => {
    const mockGoal = {
      id: 'goal-123',
      userId: mockUserId,
      name: 'Emergency Fund',
      targetAmount: 10000,
      deadline: new Date('2025-12-31'),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should create a savings goal', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockResolvedValue(mockGoal);

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(201);
      expect(response.body.goal).toMatchObject({
        id: mockGoal.id,
        userId: mockGoal.userId,
        name: mockGoal.name,
        targetAmount: mockGoal.targetAmount,
      });
      expect(savingsGoalService.createSavingsGoal).toHaveBeenCalledWith(mockUserId, {
        name: 'Emergency Fund',
        targetAmount: 10000,
        deadline: '2025-12-31',
      });
    });

    it('should return 400 when name is missing', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          targetAmount: 10000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Name, target amount, and deadline are required');
      expect(savingsGoalService.createSavingsGoal).not.toHaveBeenCalled();
    });

    it('should return 400 when targetAmount is missing', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(savingsGoalService.createSavingsGoal).not.toHaveBeenCalled();
    });

    it('should return 400 when targetAmount is null', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: null,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(savingsGoalService.createSavingsGoal).not.toHaveBeenCalled();
    });

    it('should return 400 when deadline is missing', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(savingsGoalService.createSavingsGoal).not.toHaveBeenCalled();
    });

    it('should return 400 when targetAmount is negative', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockRejectedValue(
        new Error('Target amount must be positive')
      );

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: -1000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Target amount must be positive');
    });

    it('should return 400 when targetAmount is zero', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockRejectedValue(
        new Error('Target amount must be positive')
      );

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 0,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when deadline is in invalid format', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockRejectedValue(
        new Error('Invalid date format. Use YYYY-MM-DD')
      );

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '12/31/2025',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Invalid date format. Use YYYY-MM-DD');
    });

    it('should return 400 when deadline is in the past', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockRejectedValue(
        new Error('Deadline must be in the future')
      );

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '2020-01-01',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Deadline must be in the future');
    });

    it('should return 400 when name is empty string', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: '',
          targetAmount: 10000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Name, target amount, and deadline are required');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .post('/api/savings-goals')
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(401);
      expect(savingsGoalService.createSavingsGoal).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (savingsGoalService.createSavingsGoal as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .post('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '2025-12-31',
        });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('GET /api/savings-goals', () => {
    const mockGoalsWithProgress = [
      {
        goal: {
          id: 'goal-1',
          userId: mockUserId,
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: new Date('2025-12-31'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        requiredMonthlySavings: 833.33,
        actualMonthlySavings: 500,
        progressPercentage: 60,
        monthsRemaining: 12,
      },
      {
        goal: {
          id: 'goal-2',
          userId: mockUserId,
          name: 'Vacation',
          targetAmount: 5000,
          deadline: new Date('2025-06-30'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        requiredMonthlySavings: 833.33,
        actualMonthlySavings: 500,
        progressPercentage: 60,
        monthsRemaining: 6,
      },
    ];

    it('should retrieve all savings goals with progress', async () => {
      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue(mockGoalsWithProgress);

      const response = await request(app)
        .get('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.goals).toHaveLength(2);
      expect(response.body.progress).toHaveLength(2);
      
      // Verify goal data
      expect(response.body.goals[0]).toMatchObject({
        id: 'goal-1',
        name: 'Emergency Fund',
        targetAmount: 10000,
      });

      // Verify progress data
      expect(response.body.progress[0]).toMatchObject({
        goalId: 'goal-1',
        requiredMonthlySavings: 833.33,
        actualMonthlySavings: 500,
        progressPercentage: 60,
        monthsRemaining: 12,
      });

      expect(savingsGoalService.getSavingsGoals).toHaveBeenCalledWith(mockUserId);
    });

    it('should return empty arrays when user has no savings goals', async () => {
      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.goals).toEqual([]);
      expect(response.body.progress).toEqual([]);
      expect(savingsGoalService.getSavingsGoals).toHaveBeenCalledWith(mockUserId);
    });

    it('should include progress calculations for each goal', async () => {
      const singleGoal = [{
        goal: {
          id: 'goal-1',
          userId: mockUserId,
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: new Date('2025-12-31'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        requiredMonthlySavings: 1000,
        actualMonthlySavings: 800,
        progressPercentage: 80,
        monthsRemaining: 10,
      }];
      (savingsGoalService.getSavingsGoals as jest.Mock).mockResolvedValue(singleGoal);

      const response = await request(app)
        .get('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.progress[0]).toMatchObject({
        goalId: 'goal-1',
        requiredMonthlySavings: 1000,
        actualMonthlySavings: 800,
        progressPercentage: 80,
        monthsRemaining: 10,
      });
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/savings-goals');

      expect(response.status).toBe(401);
      expect(savingsGoalService.getSavingsGoals).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (savingsGoalService.getSavingsGoals as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/savings-goals')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });
});

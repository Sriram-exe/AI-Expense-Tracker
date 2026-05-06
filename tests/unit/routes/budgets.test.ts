import request from 'supertest';
import express from 'express';
import budgetRoutes from '../../../src/routes/budgets';
import budgetService from '../../../src/services/budgetService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/budgetService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/budgets', budgetRoutes);

describe('Budget Routes', () => {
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

  describe('POST /api/budgets', () => {
    const mockBudget = {
      id: 'budget-123',
      userId: mockUserId,
      categoryId: 'cat-123',
      amount: 500,
      period: 'monthly' as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should create a category-specific budget', async () => {
      (budgetService.createBudget as jest.Mock).mockResolvedValue(mockBudget);

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: 500,
          period: 'monthly',
        });

      expect(response.status).toBe(201);
      expect(response.body.budget).toMatchObject({
        id: mockBudget.id,
        userId: mockBudget.userId,
        categoryId: mockBudget.categoryId,
        amount: mockBudget.amount,
        period: mockBudget.period,
      });
      expect(budgetService.createBudget).toHaveBeenCalledWith(mockUserId, {
        categoryId: 'cat-123',
        amount: 500,
        period: 'monthly',
      });
    });

    it('should create an overall monthly budget without categoryId', async () => {
      const overallBudget = { ...mockBudget, categoryId: null };
      (budgetService.createBudget as jest.Mock).mockResolvedValue(overallBudget);

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          amount: 2000,
          period: 'monthly',
        });

      expect(response.status).toBe(201);
      expect(response.body.budget.categoryId).toBeNull();
      expect(budgetService.createBudget).toHaveBeenCalledWith(mockUserId, {
        categoryId: undefined,
        amount: 2000,
        period: 'monthly',
      });
    });

    it('should default to monthly period if not provided', async () => {
      (budgetService.createBudget as jest.Mock).mockResolvedValue(mockBudget);

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: 500,
        });

      expect(response.status).toBe(201);
      expect(budgetService.createBudget).toHaveBeenCalledWith(mockUserId, {
        categoryId: 'cat-123',
        amount: 500,
        period: 'monthly',
      });
    });

    it('should return 400 when amount is missing', async () => {
      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Budget amount must be positive');
      expect(budgetService.createBudget).not.toHaveBeenCalled();
    });

    it('should return 400 when amount is null', async () => {
      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: null,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(budgetService.createBudget).not.toHaveBeenCalled();
    });

    it('should return 400 when amount is negative', async () => {
      (budgetService.createBudget as jest.Mock).mockRejectedValue(
        new Error('Budget amount must be positive')
      );

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: -100,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Budget amount must be positive');
    });

    it('should return 400 when amount is zero', async () => {
      (budgetService.createBudget as jest.Mock).mockRejectedValue(
        new Error('Budget amount must be positive')
      );

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: 0,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when category does not exist', async () => {
      (budgetService.createBudget as jest.Mock).mockRejectedValue(
        new Error('Category not found')
      );

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'invalid-cat',
          amount: 500,
        });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('CATEGORY_NOT_FOUND');
      expect(response.body.error.message).toBe('Category not found');
    });

    it('should return 409 when budget already exists for category', async () => {
      (budgetService.createBudget as jest.Mock).mockRejectedValue(
        new Error('Budget already exists for this category')
      );

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: 500,
        });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('DUPLICATE_BUDGET');
      expect(response.body.error.message).toBe('Budget already exists for this category');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .post('/api/budgets')
        .send({
          categoryId: 'cat-123',
          amount: 500,
        });

      expect(response.status).toBe(401);
      expect(budgetService.createBudget).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (budgetService.createBudget as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          amount: 500,
        });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('GET /api/budgets', () => {
    const mockBudgetsWithSpending = [
      {
        id: 'budget-1',
        userId: mockUserId,
        categoryId: 'cat-1',
        amount: 500,
        period: 'monthly' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        currentSpending: 350,
        percentage: 70,
        status: 'normal' as const,
      },
      {
        id: 'budget-2',
        userId: mockUserId,
        categoryId: 'cat-2',
        amount: 1000,
        period: 'monthly' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        currentSpending: 950,
        percentage: 95,
        status: 'warning' as const,
      },
      {
        id: 'budget-3',
        userId: mockUserId,
        categoryId: null,
        amount: 3000,
        period: 'monthly' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        currentSpending: 3200,
        percentage: 106.67,
        status: 'alert' as const,
      },
    ];

    it('should retrieve all budgets with spending data', async () => {
      (budgetService.getBudgets as jest.Mock).mockResolvedValue(mockBudgetsWithSpending);

      const response = await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.budgets).toHaveLength(3);
      expect(response.body.spending).toHaveLength(3);
      
      // Verify budget data
      expect(response.body.budgets[0]).toMatchObject({
        id: 'budget-1',
        amount: 500,
        currentSpending: 350,
        percentage: 70,
        status: 'normal',
      });

      // Verify spending data
      expect(response.body.spending[0]).toMatchObject({
        budgetId: 'budget-1',
        currentSpending: 350,
        percentage: 70,
        status: 'normal',
      });

      expect(budgetService.getBudgets).toHaveBeenCalledWith(mockUserId);
    });

    it('should return empty arrays when user has no budgets', async () => {
      (budgetService.getBudgets as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.budgets).toEqual([]);
      expect(response.body.spending).toEqual([]);
      expect(budgetService.getBudgets).toHaveBeenCalledWith(mockUserId);
    });

    it('should include warning status for budgets at 90%', async () => {
      const warningBudget = [{
        id: 'budget-warning',
        userId: mockUserId,
        categoryId: 'cat-1',
        amount: 1000,
        period: 'monthly' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        currentSpending: 900,
        percentage: 90,
        status: 'warning' as const,
      }];
      (budgetService.getBudgets as jest.Mock).mockResolvedValue(warningBudget);

      const response = await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.budgets[0].status).toBe('warning');
      expect(response.body.spending[0].status).toBe('warning');
    });

    it('should include alert status for budgets over 100%', async () => {
      const alertBudget = [{
        id: 'budget-alert',
        userId: mockUserId,
        categoryId: 'cat-1',
        amount: 500,
        period: 'monthly' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        currentSpending: 600,
        percentage: 120,
        status: 'alert' as const,
      }];
      (budgetService.getBudgets as jest.Mock).mockResolvedValue(alertBudget);

      const response = await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.budgets[0].status).toBe('alert');
      expect(response.body.spending[0].status).toBe('alert');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/budgets');

      expect(response.status).toBe(401);
      expect(budgetService.getBudgets).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (budgetService.getBudgets as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('PUT /api/budgets/:id', () => {
    const mockUpdatedBudget = {
      id: 'budget-123',
      userId: mockUserId,
      categoryId: 'cat-123',
      amount: 750,
      period: 'monthly' as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should update budget amount', async () => {
      (budgetService.updateBudget as jest.Mock).mockResolvedValue(mockUpdatedBudget);

      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 750 });

      expect(response.status).toBe(200);
      expect(response.body.budget).toMatchObject({
        id: 'budget-123',
        amount: 750,
      });
      expect(budgetService.updateBudget).toHaveBeenCalledWith(
        mockUserId,
        'budget-123',
        750
      );
    });

    it('should return 400 when amount is missing', async () => {
      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Budget amount must be positive');
      expect(budgetService.updateBudget).not.toHaveBeenCalled();
    });

    it('should return 400 when amount is null', async () => {
      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: null });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(budgetService.updateBudget).not.toHaveBeenCalled();
    });

    it('should return 400 when amount is negative', async () => {
      (budgetService.updateBudget as jest.Mock).mockRejectedValue(
        new Error('Budget amount must be positive')
      );

      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: -100 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Budget amount must be positive');
    });

    it('should return 400 when amount is zero', async () => {
      (budgetService.updateBudget as jest.Mock).mockRejectedValue(
        new Error('Budget amount must be positive')
      );

      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 0 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when budget does not exist', async () => {
      (budgetService.updateBudget as jest.Mock).mockRejectedValue(
        new Error('Budget not found')
      );

      const response = await request(app)
        .put('/api/budgets/invalid-budget')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 750 });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('BUDGET_NOT_FOUND');
      expect(response.body.error.message).toBe('Budget not found');
    });

    it('should return 404 when budget belongs to another user', async () => {
      (budgetService.updateBudget as jest.Mock).mockRejectedValue(
        new Error('Budget not found')
      );

      const response = await request(app)
        .put('/api/budgets/other-user-budget')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 750 });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('BUDGET_NOT_FOUND');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .put('/api/budgets/budget-123')
        .send({ amount: 750 });

      expect(response.status).toBe(401);
      expect(budgetService.updateBudget).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (budgetService.updateBudget as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .put('/api/budgets/budget-123')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 750 });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });
});

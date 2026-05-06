import request from 'supertest';
import express from 'express';
import analyticsRoutes from '../../../src/routes/analytics';
import analyticsService from '../../../src/services/analyticsService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/analyticsService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/analytics', analyticsRoutes);

describe('Analytics Routes', () => {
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

  describe('GET /api/analytics/summary', () => {
    const mockCategoryBreakdown = [
      {
        categoryId: 'cat-1',
        categoryName: 'Food',
        amount: 500,
        percentage: 50,
      },
      {
        categoryId: 'cat-2',
        categoryName: 'Shopping',
        amount: 300,
        percentage: 30,
      },
      {
        categoryId: 'cat-3',
        categoryName: 'Travel',
        amount: 200,
        percentage: 20,
      },
    ];

    const mockTopCategories = [
      {
        categoryId: 'cat-1',
        categoryName: 'Food',
        amount: 500,
      },
      {
        categoryId: 'cat-2',
        categoryName: 'Shopping',
        amount: 300,
      },
      {
        categoryId: 'cat-3',
        categoryName: 'Travel',
        amount: 200,
      },
    ];

    const mockMonthComparison = {
      currentMonth: 1000,
      previousMonth: 800,
      percentageChange: 25,
    };

    beforeEach(() => {
      (analyticsService.calculateTotalSpending as jest.Mock).mockResolvedValue(1000);
      (analyticsService.getCategoryBreakdown as jest.Mock).mockResolvedValue(mockCategoryBreakdown);
      (analyticsService.getTopCategories as jest.Mock).mockResolvedValue(mockTopCategories);
      (analyticsService.compareMonths as jest.Mock).mockResolvedValue(mockMonthComparison);
    });

    it('should return analytics summary with default date range (current month)', async () => {
      const response = await request(app)
        .get('/api/analytics/summary')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        totalSpending: 1000,
        categoryBreakdown: mockCategoryBreakdown,
        topCategories: mockTopCategories,
        monthComparison: mockMonthComparison,
      });

      expect(analyticsService.calculateTotalSpending).toHaveBeenCalledWith(
        mockUserId,
        expect.any(Date),
        expect.any(Date)
      );
      expect(analyticsService.getCategoryBreakdown).toHaveBeenCalledWith(
        mockUserId,
        expect.any(Date),
        expect.any(Date)
      );
      expect(analyticsService.getTopCategories).toHaveBeenCalledWith(
        mockUserId,
        expect.any(Date),
        expect.any(Date),
        3
      );
      expect(analyticsService.compareMonths).toHaveBeenCalledWith(
        mockUserId,
        expect.any(Date),
        expect.any(Date)
      );
    });

    it('should return analytics summary with custom date range', async () => {
      const startDate = '2024-01-01';
      const endDate = '2024-01-31';

      const response = await request(app)
        .get('/api/analytics/summary')
        .query({ startDate, endDate })
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        totalSpending: 1000,
        categoryBreakdown: mockCategoryBreakdown,
        topCategories: mockTopCategories,
        monthComparison: mockMonthComparison,
      });

      // Verify the service was called with the correct dates
      const calls = (analyticsService.calculateTotalSpending as jest.Mock).mock.calls[0];
      expect(calls[0]).toBe(mockUserId);
      expect(calls[1]).toEqual(new Date(startDate));
      expect(calls[2]).toEqual(new Date(endDate));
    });

    it('should return zero spending when no transactions exist', async () => {
      (analyticsService.calculateTotalSpending as jest.Mock).mockResolvedValue(0);
      (analyticsService.getCategoryBreakdown as jest.Mock).mockResolvedValue([]);
      (analyticsService.getTopCategories as jest.Mock).mockResolvedValue([]);
      (analyticsService.compareMonths as jest.Mock).mockResolvedValue({
        currentMonth: 0,
        previousMonth: 0,
        percentageChange: 0,
      });

      const response = await request(app)
        .get('/api/analytics/summary')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.totalSpending).toBe(0);
      expect(response.body.categoryBreakdown).toEqual([]);
      expect(response.body.topCategories).toEqual([]);
    });

    it('should handle negative percentage change in month comparison', async () => {
      const negativeComparison = {
        currentMonth: 800,
        previousMonth: 1000,
        percentageChange: -20,
      };
      (analyticsService.compareMonths as jest.Mock).mockResolvedValue(negativeComparison);

      const response = await request(app)
        .get('/api/analytics/summary')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.monthComparison.percentageChange).toBe(-20);
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/analytics/summary');

      expect(response.status).toBe(401);
      expect(analyticsService.calculateTotalSpending).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (analyticsService.calculateTotalSpending as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/analytics/summary')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
      expect(response.body.error.message).toBe('An error occurred while retrieving analytics summary');
    });
  });

  describe('GET /api/analytics/trends', () => {
    const mockMonthlyTotals = [
      { month: '2024-01', amount: 800 },
      { month: '2024-02', amount: 900 },
      { month: '2024-03', amount: 1000 },
    ];

    const mockCategoryBreakdown1 = [
      { categoryId: 'cat-1', categoryName: 'Food', amount: 400, percentage: 50 },
      { categoryId: 'cat-2', categoryName: 'Shopping', amount: 400, percentage: 50 },
    ];

    const mockCategoryBreakdown2 = [
      { categoryId: 'cat-1', categoryName: 'Food', amount: 450, percentage: 50 },
      { categoryId: 'cat-2', categoryName: 'Shopping', amount: 450, percentage: 50 },
    ];

    const mockCategoryBreakdown3 = [
      { categoryId: 'cat-1', categoryName: 'Food', amount: 500, percentage: 50 },
      { categoryId: 'cat-2', categoryName: 'Shopping', amount: 500, percentage: 50 },
    ];

    beforeEach(() => {
      (analyticsService.getSpendingTrends as jest.Mock).mockResolvedValue(mockMonthlyTotals);
      (analyticsService.getCategoryBreakdown as jest.Mock)
        .mockResolvedValueOnce(mockCategoryBreakdown1)
        .mockResolvedValueOnce(mockCategoryBreakdown2)
        .mockResolvedValueOnce(mockCategoryBreakdown3)
        .mockResolvedValueOnce(mockCategoryBreakdown1)
        .mockResolvedValueOnce(mockCategoryBreakdown2)
        .mockResolvedValueOnce(mockCategoryBreakdown3);
    });

    it('should return spending trends with default 6 months', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.monthlyTotals).toEqual(mockMonthlyTotals);
      expect(response.body.categoryTrends).toBeDefined();
      expect(Array.isArray(response.body.categoryTrends)).toBe(true);

      expect(analyticsService.getSpendingTrends).toHaveBeenCalledWith(mockUserId, 6);
    });

    it('should return spending trends with custom months parameter', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .query({ months: 12 })
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.monthlyTotals).toEqual(mockMonthlyTotals);
      expect(analyticsService.getSpendingTrends).toHaveBeenCalledWith(mockUserId, 12);
    });

    it('should include category trends with monthly data', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.categoryTrends).toBeDefined();
      expect(response.body.categoryTrends.length).toBeGreaterThan(0);

      // Verify structure of category trends
      const firstCategoryTrend = response.body.categoryTrends[0];
      expect(firstCategoryTrend).toHaveProperty('categoryId');
      expect(firstCategoryTrend).toHaveProperty('categoryName');
      expect(firstCategoryTrend).toHaveProperty('data');
      expect(Array.isArray(firstCategoryTrend.data)).toBe(true);
    });

    it('should return 400 when months parameter is invalid', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .query({ months: 'invalid' })
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_PARAMETER');
      expect(response.body.error.message).toBe('Months parameter must be a positive number');
      expect(analyticsService.getSpendingTrends).not.toHaveBeenCalled();
    });

    it('should return 400 when months parameter is negative', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .query({ months: -5 })
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_PARAMETER');
      expect(response.body.error.message).toBe('Months parameter must be a positive number');
      expect(analyticsService.getSpendingTrends).not.toHaveBeenCalled();
    });

    it('should return 400 when months parameter is zero', async () => {
      const response = await request(app)
        .get('/api/analytics/trends')
        .query({ months: 0 })
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_PARAMETER');
      expect(analyticsService.getSpendingTrends).not.toHaveBeenCalled();
    });

    it('should handle empty trends when no transactions exist', async () => {
      (analyticsService.getSpendingTrends as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/analytics/trends')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.monthlyTotals).toEqual([]);
      expect(response.body.categoryTrends).toEqual([]);
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/analytics/trends');

      expect(response.status).toBe(401);
      expect(analyticsService.getSpendingTrends).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (analyticsService.getSpendingTrends as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/analytics/trends')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
      expect(response.body.error.message).toBe('An error occurred while retrieving analytics trends');
    });
  });
});

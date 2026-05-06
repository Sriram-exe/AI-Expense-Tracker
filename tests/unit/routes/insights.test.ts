import request from 'supertest';
import express from 'express';
import insightsRoutes from '../../../src/routes/insights';
import aiInsightsEngine from '../../../src/services/aiInsightsEngine';
import authService from '../../../src/services/authService';
import { Insight } from '../../../src/types/models';

// Mock the services
jest.mock('../../../src/services/aiInsightsEngine');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/insights', insightsRoutes);

describe('Insights Routes', () => {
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

  describe('GET /api/insights', () => {
    const mockInsights: Insight[] = [
      {
        id: 'alert-1',
        type: 'alert',
        priority: 'high',
        title: 'Budget Exceeded',
        message: 'You have exceeded your Food budget',
        categoryId: 'cat-1',
        generatedAt: new Date('2024-01-15'),
      },
      {
        id: 'alert-2',
        type: 'alert',
        priority: 'medium',
        title: 'Budget Warning',
        message: 'You are approaching your Shopping budget limit',
        categoryId: 'cat-2',
        generatedAt: new Date('2024-01-15'),
      },
      {
        id: 'suggestion-1',
        type: 'suggestion',
        priority: 'medium',
        title: 'Behind on Savings Goal',
        message: 'You need to save an additional $200 per month',
        generatedAt: new Date('2024-01-15'),
      },
      {
        id: 'pattern-1',
        type: 'pattern',
        priority: 'medium',
        title: 'Spending Increase Detected',
        message: 'Your spending has increased by 15% this month',
        generatedAt: new Date('2024-01-15'),
      },
    ];

    beforeEach(() => {
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(mockInsights);
    });

    it('should return all insights with categorization', async () => {
      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('insights');
      expect(response.body).toHaveProperty('alerts');
      expect(response.body).toHaveProperty('suggestions');
      expect(response.body).toHaveProperty('patterns');

      expect(response.body.insights).toHaveLength(4);
      expect(response.body.alerts).toHaveLength(2);
      expect(response.body.suggestions).toHaveLength(1);
      expect(response.body.patterns).toHaveLength(1);

      expect(aiInsightsEngine.generateInsights).toHaveBeenCalledWith(mockUserId);
    });

    it('should separate alerts correctly', async () => {
      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.alerts).toHaveLength(2);
      expect(response.body.alerts[0].id).toBe('alert-1');
      expect(response.body.alerts[1].id).toBe('alert-2');
      expect(response.body.alerts.every((i: Insight) => i.type === 'alert')).toBe(true);
    });

    it('should separate suggestions correctly', async () => {
      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.suggestions).toHaveLength(1);
      expect(response.body.suggestions[0].id).toBe('suggestion-1');
      expect(response.body.suggestions.every((i: Insight) => i.type === 'suggestion')).toBe(true);
    });

    it('should separate patterns correctly', async () => {
      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.patterns).toHaveLength(1);
      expect(response.body.patterns[0].id).toBe('pattern-1');
      expect(response.body.patterns.every((i: Insight) => i.type === 'pattern')).toBe(true);
    });

    it('should return empty arrays when no insights are generated', async () => {
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.insights).toEqual([]);
      expect(response.body.alerts).toEqual([]);
      expect(response.body.suggestions).toEqual([]);
      expect(response.body.patterns).toEqual([]);
    });

    it('should return empty arrays when user has insufficient data', async () => {
      // When user has less than 7 days of data, generateInsights returns []
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.insights).toEqual([]);
      expect(aiInsightsEngine.generateInsights).toHaveBeenCalledWith(mockUserId);
    });

    it('should handle insights with only alerts', async () => {
      const alertsOnly: Insight[] = [
        {
          id: 'alert-1',
          type: 'alert',
          priority: 'high',
          title: 'Budget Exceeded',
          message: 'You have exceeded your budget',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(alertsOnly);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.alerts).toHaveLength(1);
      expect(response.body.suggestions).toHaveLength(0);
      expect(response.body.patterns).toHaveLength(0);
    });

    it('should handle insights with only suggestions', async () => {
      const suggestionsOnly: Insight[] = [
        {
          id: 'suggestion-1',
          type: 'suggestion',
          priority: 'medium',
          title: 'Savings Recommendation',
          message: 'Consider saving more',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(suggestionsOnly);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.alerts).toHaveLength(0);
      expect(response.body.suggestions).toHaveLength(1);
      expect(response.body.patterns).toHaveLength(0);
    });

    it('should handle insights with only patterns', async () => {
      const patternsOnly: Insight[] = [
        {
          id: 'pattern-1',
          type: 'pattern',
          priority: 'low',
          title: 'Spending Pattern',
          message: 'Your spending pattern has changed',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(patternsOnly);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.alerts).toHaveLength(0);
      expect(response.body.suggestions).toHaveLength(0);
      expect(response.body.patterns).toHaveLength(1);
    });

    it('should preserve insight priority ordering from AI engine', async () => {
      // The AI engine should return insights in priority order
      const orderedInsights: Insight[] = [
        {
          id: 'alert-high',
          type: 'alert',
          priority: 'high',
          title: 'High Priority Alert',
          message: 'Critical issue',
          generatedAt: new Date('2024-01-15'),
        },
        {
          id: 'alert-medium',
          type: 'alert',
          priority: 'medium',
          title: 'Medium Priority Alert',
          message: 'Warning',
          generatedAt: new Date('2024-01-15'),
        },
        {
          id: 'suggestion-1',
          type: 'suggestion',
          priority: 'medium',
          title: 'Suggestion',
          message: 'Consider this',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(orderedInsights);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.insights).toHaveLength(3);
      // Verify the order is preserved
      expect(response.body.insights[0].priority).toBe('high');
      expect(response.body.insights[1].priority).toBe('medium');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/insights');

      expect(response.status).toBe(401);
      expect(aiInsightsEngine.generateInsights).not.toHaveBeenCalled();
    });

    it('should return 401 when token is invalid', async () => {
      (authService.verifyToken as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid token');
      });

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(aiInsightsEngine.generateInsights).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (aiInsightsEngine.generateInsights as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
      expect(response.body.error.message).toBe('An error occurred while generating insights');
    });

    it('should handle insights with categoryId', async () => {
      const insightsWithCategory: Insight[] = [
        {
          id: 'alert-1',
          type: 'alert',
          priority: 'high',
          title: 'Overspending',
          message: 'Overspending in Food category',
          categoryId: 'cat-food-123',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(insightsWithCategory);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.insights[0].categoryId).toBe('cat-food-123');
    });

    it('should handle insights without categoryId', async () => {
      const insightsWithoutCategory: Insight[] = [
        {
          id: 'suggestion-1',
          type: 'suggestion',
          priority: 'medium',
          title: 'General Suggestion',
          message: 'Consider saving more',
          generatedAt: new Date('2024-01-15'),
        },
      ];
      (aiInsightsEngine.generateInsights as jest.Mock).mockResolvedValue(insightsWithoutCategory);

      const response = await request(app)
        .get('/api/insights')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.insights[0].categoryId).toBeUndefined();
    });
  });
});

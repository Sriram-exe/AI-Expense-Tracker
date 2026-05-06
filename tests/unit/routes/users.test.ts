import request from 'supertest';
import express from 'express';
import userRoutes from '../../../src/routes/users';
import savingsGoalService from '../../../src/services/savingsGoalService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/savingsGoalService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/users', userRoutes);

describe('User Routes', () => {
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

  describe('GET /api/users/profile', () => {
    it('should return user profile', async () => {
      const mockUser = {
        id: mockUserId,
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        monthlyIncome: 5000,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      };

      (authService.getUserById as jest.Mock).mockResolvedValue(mockUser);

      const response = await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        id: mockUserId,
        email: 'test@example.com',
        monthlyIncome: 5000,
        createdAt: mockUser.createdAt.toISOString(),
        updatedAt: mockUser.updatedAt.toISOString(),
      });
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(authService.getUserById).toHaveBeenCalledWith(mockUserId);
    });

    it('should return 404 when user not found', async () => {
      (authService.getUserById as jest.Mock).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('USER_NOT_FOUND');
      expect(response.body.error.message).toBe('User not found');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/users/profile');

      expect(response.status).toBe(401);
      expect(authService.getUserById).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (authService.getUserById as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('PUT /api/users/income', () => {
    it('should update user monthly income', async () => {
      (savingsGoalService.updateUserIncome as jest.Mock).mockResolvedValue(undefined);

      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ monthlyIncome: 5000 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(savingsGoalService.updateUserIncome).toHaveBeenCalledWith(mockUserId, 5000);
    });

    it('should accept zero as valid monthly income', async () => {
      (savingsGoalService.updateUserIncome as jest.Mock).mockResolvedValue(undefined);

      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ monthlyIncome: 0 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(savingsGoalService.updateUserIncome).toHaveBeenCalledWith(mockUserId, 0);
    });

    it('should return 400 when monthlyIncome is missing', async () => {
      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Monthly income is required');
      expect(savingsGoalService.updateUserIncome).not.toHaveBeenCalled();
    });

    it('should return 400 when monthlyIncome is null', async () => {
      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ monthlyIncome: null });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(savingsGoalService.updateUserIncome).not.toHaveBeenCalled();
    });

    it('should return 400 when monthlyIncome is negative', async () => {
      (savingsGoalService.updateUserIncome as jest.Mock).mockRejectedValue(
        new Error('Monthly income cannot be negative')
      );

      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ monthlyIncome: -1000 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Monthly income cannot be negative');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .put('/api/users/income')
        .send({ monthlyIncome: 5000 });

      expect(response.status).toBe(401);
      expect(savingsGoalService.updateUserIncome).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (savingsGoalService.updateUserIncome as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .put('/api/users/income')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ monthlyIncome: 5000 });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });
});

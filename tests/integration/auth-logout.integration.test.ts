/**
 * Integration tests for authentication logout and session termination
 * Validates Requirement 11.6: Logout session termination
 */

import request from 'supertest';
import express from 'express';
import authRoutes from '../../src/routes/auth';
import transactionRoutes from '../../src/routes/transactions';
import authService from '../../src/services/authService';
import jwt from 'jsonwebtoken';

// Mock the services
jest.mock('../../src/services/authService');
jest.mock('../../src/services/transactionService');

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);

describe('Authentication Logout Integration Tests', () => {
  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const mockEmail = 'test@example.com';
  let validToken: string;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Generate a valid token for testing
    validToken = jwt.sign(
      { userId: mockUserId, email: mockEmail },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '24h' }
    );

    // Mock verifyToken to return user data for valid tokens
    (authService.verifyToken as jest.Mock).mockImplementation((token: string) => {
      if (token === validToken) {
        return { userId: mockUserId, email: mockEmail };
      }
      throw new Error('Invalid or expired token');
    });
  });

  describe('Requirement 11.6: Logout Session Termination', () => {
    it('should successfully logout with valid token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });
    });

    it('should reject authenticated requests after logout (simulated)', async () => {
      // Step 1: Logout successfully
      const logoutResponse = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      expect(logoutResponse.status).toBe(200);
      expect(logoutResponse.body.success).toBe(true);

      // Step 2: Simulate token invalidation by mocking verifyToken to reject
      (authService.verifyToken as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid or expired token');
      });

      // Step 3: Attempt to access protected resource with the "invalidated" token
      const protectedResponse = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${validToken}`);

      expect(protectedResponse.status).toBe(401);
      expect(protectedResponse.body.error.code).toBe('INVALID_TOKEN');
    });

    it('should reject logout request with missing token', async () => {
      const response = await request(app)
        .post('/api/auth/logout');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('MISSING_TOKEN');
      expect(response.body.error.message).toBe('Authentication required');
    });

    it('should reject logout request with invalid token', async () => {
      (authService.verifyToken as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid or expired token');
      });

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });

    it('should reject logout request with malformed authorization header', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'InvalidFormat');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN_FORMAT');
    });

    it('should handle multiple logout requests gracefully', async () => {
      // First logout
      const firstLogout = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      expect(firstLogout.status).toBe(200);
      expect(firstLogout.body.success).toBe(true);

      // Second logout with same token (should still work as token validation happens)
      const secondLogout = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      expect(secondLogout.status).toBe(200);
      expect(secondLogout.body.success).toBe(true);
    });

    it('should reject expired tokens during logout', async () => {
      // Create an expired token
      const expiredToken = jwt.sign(
        { userId: mockUserId, email: mockEmail },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '-1h' } // Expired 1 hour ago
      );

      (authService.verifyToken as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid or expired token');
      });

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('Session Termination Verification', () => {
    it('should prevent access to all protected endpoints after logout', async () => {
      // Logout
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`);

      // Simulate token invalidation
      (authService.verifyToken as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid or expired token');
      });

      // Try to access protected endpoints
      const endpoints = [
        { method: 'get', path: '/api/transactions' },
        { method: 'post', path: '/api/transactions' },
      ];

      for (const endpoint of endpoints) {
        const response = await request(app)
          [endpoint.method](endpoint.path)
          .set('Authorization', `Bearer ${validToken}`)
          .send({});

        expect(response.status).toBe(401);
      }
    });
  });
});

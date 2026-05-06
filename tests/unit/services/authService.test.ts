import { AuthService } from '../../../src/services/authService';
import pool from '../../../src/db/config';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Mock the database pool
jest.mock('../../../src/db/config', () => ({
  __esModule: true,
  default: {
    query: jest.fn(),
  },
}));

// Mock bcrypt
jest.mock('bcrypt');

// Mock jsonwebtoken
jest.mock('jsonwebtoken');

describe('AuthService', () => {
  let authService: AuthService;
  const mockPool = pool as any;
  const mockBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;
  const mockJwt = jwt as jest.Mocked<typeof jwt>;

  beforeEach(() => {
    authService = new AuthService();
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should successfully register a user with valid credentials', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123',
      };

      // Mock database responses
      mockPool.query
        .mockResolvedValueOnce({ rows: [] } as any) // Check existing user
        .mockResolvedValueOnce({ rows: [{ id: 'user-123' }] } as any); // Insert user

      mockBcrypt.hash.mockResolvedValue('hashed-password' as never);
      mockJwt.sign.mockReturnValue('jwt-token' as never);

      const result = await authService.register(userData);

      expect(result).toEqual({
        userId: 'user-123',
        token: 'jwt-token',
      });

      expect(mockBcrypt.hash).toHaveBeenCalledWith('Password123', 10);
      expect(mockJwt.sign).toHaveBeenCalled();
    });

    it('should reject password with less than 8 characters', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Pass1',
      };

      await expect(authService.register(userData)).rejects.toThrow(
        'Password must be at least 8 characters'
      );
    });

    it('should reject password without a letter', async () => {
      const userData = {
        email: 'test@example.com',
        password: '12345678',
      };

      await expect(authService.register(userData)).rejects.toThrow(
        'Password must be at least 8 characters with at least one letter and one number'
      );
    });

    it('should reject password without a number', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password',
      };

      await expect(authService.register(userData)).rejects.toThrow(
        'Password must be at least 8 characters with at least one letter and one number'
      );
    });

    it('should reject invalid email format', async () => {
      const userData = {
        email: 'invalid-email',
        password: 'Password123',
      };

      await expect(authService.register(userData)).rejects.toThrow(
        'Invalid email format'
      );
    });

    it('should reject empty email', async () => {
      const userData = {
        email: '',
        password: 'Password123',
      };

      await expect(authService.register(userData)).rejects.toThrow(
        'Email is required'
      );
    });

    it('should reject duplicate email', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123',
      };

      mockPool.query.mockResolvedValueOnce({
        rows: [{ id: 'existing-user' }],
      } as any);

      await expect(authService.register(userData)).rejects.toThrow(
        'Email already registered'
      );
    });

    it('should convert email to lowercase', async () => {
      const userData = {
        email: 'Test@Example.COM',
        password: 'Password123',
      };

      mockPool.query
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({ rows: [{ id: 'user-123' }] } as any);

      mockBcrypt.hash.mockResolvedValue('hashed-password' as never);
      mockJwt.sign.mockReturnValue('jwt-token' as never);

      await authService.register(userData);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.any(String),
        expect.arrayContaining(['test@example.com'])
      );
    });
  });

  describe('login', () => {
    it('should successfully login with valid credentials', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'Password123',
      };

      mockPool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'user-123',
            email: 'test@example.com',
            password_hash: 'hashed-password',
          },
        ],
      } as any);

      mockBcrypt.compare.mockResolvedValue(true as never);
      mockJwt.sign.mockReturnValue('jwt-token' as never);

      const result = await authService.login(loginData);

      expect(result).toEqual({
        userId: 'user-123',
        token: 'jwt-token',
      });

      expect(mockBcrypt.compare).toHaveBeenCalledWith(
        'Password123',
        'hashed-password'
      );
    });

    it('should reject login with non-existent email', async () => {
      const loginData = {
        email: 'nonexistent@example.com',
        password: 'Password123',
      };

      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);

      await expect(authService.login(loginData)).rejects.toThrow(
        'Invalid email or password'
      );
    });

    it('should reject login with incorrect password', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'WrongPassword123',
      };

      mockPool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'user-123',
            email: 'test@example.com',
            password_hash: 'hashed-password',
          },
        ],
      } as any);

      mockBcrypt.compare.mockResolvedValue(false as never);

      await expect(authService.login(loginData)).rejects.toThrow(
        'Invalid email or password'
      );
    });

    it('should reject login with missing email', async () => {
      const loginData = {
        email: '',
        password: 'Password123',
      };

      await expect(authService.login(loginData)).rejects.toThrow(
        'Email and password are required'
      );
    });

    it('should reject login with missing password', async () => {
      const loginData = {
        email: 'test@example.com',
        password: '',
      };

      await expect(authService.login(loginData)).rejects.toThrow(
        'Email and password are required'
      );
    });

    it('should convert email to lowercase during login', async () => {
      const loginData = {
        email: 'Test@Example.COM',
        password: 'Password123',
      };

      mockPool.query.mockResolvedValueOnce({
        rows: [
          {
            id: 'user-123',
            email: 'test@example.com',
            password_hash: 'hashed-password',
          },
        ],
      } as any);

      mockBcrypt.compare.mockResolvedValue(true as never);
      mockJwt.sign.mockReturnValue('jwt-token' as never);

      await authService.login(loginData);

      expect(mockPool.query).toHaveBeenCalledWith(
        expect.any(String),
        ['test@example.com']
      );
    });
  });

  describe('verifyToken', () => {
    it('should successfully verify a valid token', () => {
      const mockDecoded = {
        userId: 'user-123',
        email: 'test@example.com',
      };

      mockJwt.verify.mockReturnValue(mockDecoded as never);

      const result = authService.verifyToken('valid-token');

      expect(result).toEqual(mockDecoded);
      expect(mockJwt.verify).toHaveBeenCalledWith(
        'valid-token',
        expect.any(String)
      );
    });

    it('should throw error for invalid token', () => {
      mockJwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      expect(() => authService.verifyToken('invalid-token')).toThrow(
        'Invalid or expired token'
      );
    });

    it('should throw error for expired token', () => {
      mockJwt.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });

      expect(() => authService.verifyToken('expired-token')).toThrow(
        'Invalid or expired token'
      );
    });
  });

  describe('getUserById', () => {
    it('should return user when found', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        monthly_income: '1000.00',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      };

      mockPool.query.mockResolvedValueOnce({ rows: [mockUser] } as any);

      const result = await authService.getUserById('user-123');

      expect(result).toEqual({
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        monthlyIncome: 1000,
        createdAt: mockUser.created_at,
        updatedAt: mockUser.updated_at,
      });
    });

    it('should return null when user not found', async () => {
      mockPool.query.mockResolvedValueOnce({ rows: [] } as any);

      const result = await authService.getUserById('nonexistent-id');

      expect(result).toBeNull();
    });
  });

  describe('password hashing', () => {
    it('should hash passwords before storing', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Password123',
      };

      mockPool.query
        .mockResolvedValueOnce({ rows: [] } as any)
        .mockResolvedValueOnce({ rows: [{ id: 'user-123' }] } as any);

      mockBcrypt.hash.mockResolvedValue('hashed-password' as never);
      mockJwt.sign.mockReturnValue('jwt-token' as never);

      await authService.register(userData);

      // Verify that bcrypt.hash was called with the password
      expect(mockBcrypt.hash).toHaveBeenCalledWith('Password123', 10);

      // Verify that the hashed password was stored, not the plain password
      expect(mockPool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO users'),
        expect.arrayContaining(['test@example.com', 'hashed-password', 0])
      );
    });
  });
});

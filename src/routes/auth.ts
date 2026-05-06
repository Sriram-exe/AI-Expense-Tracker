import { Router, Request, Response } from 'express';
import authService from '../services/authService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { UserRegistration, UserLogin } from '../types/models';

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user with email and password
 * Requirements: 11.1, 11.2, 11.3
 */
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email and password are required',
        },
      });
      return;
    }

    const registrationData: UserRegistration = { email, password };
    const result = await authService.register(registrationData);

    res.status(201).json(result);
  } catch (error) {
    // Log the actual error for debugging
    console.error('Registration error:', error);
    
    if (error instanceof Error) {
      // Handle specific error cases
      if (error.message === 'Email already registered') {
        res.status(409).json({
          error: {
            code: 'DUPLICATE_EMAIL',
            message: error.message,
          },
        });
        return;
      }

      if (
        error.message.includes('Password must') ||
        error.message.includes('Invalid email')
      ) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }
    }

    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred during registration',
      },
    });
  }
});

/**
 * POST /api/auth/login
 * Authenticate a user with email and password
 * Requirements: 11.4, 11.5
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Email and password are required',
        },
      });
      return;
    }

    const loginData: UserLogin = { email, password };
    const result = await authService.login(loginData);

    res.status(200).json(result);
  } catch (error) {
    if (error instanceof Error) {
      // Handle invalid credentials
      if (error.message === 'Invalid email or password') {
        res.status(401).json({
          error: {
            code: 'INVALID_CREDENTIALS',
            message: error.message,
          },
        });
        return;
      }
    }

    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred during login',
      },
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout a user and invalidate their session
 * Requirements: 11.6
 * 
 * Note: With JWT tokens, logout is primarily handled client-side by removing the token.
 * This endpoint validates the token and returns success, allowing the client to clear it.
 * For enhanced security, a token blacklist could be implemented in the future.
 */
router.post('/logout', authenticate, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    // Token is already validated by authenticate middleware
    // In a production system, you might want to add the token to a blacklist here
    
    res.status(200).json({
      success: true,
    });
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred during logout',
      },
    });
  }
});

export default router;

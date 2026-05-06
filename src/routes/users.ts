import { Router, Response } from 'express';
import savingsGoalService from '../services/savingsGoalService';
import authService from '../services/authService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply authentication middleware to all user routes
router.use(authenticate);

/**
 * GET /api/users/profile
 * Get current user's profile information
 * Requirements: 5.5
 */
router.get('/profile', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const user = await authService.getUserById(userId);

    if (!user) {
      res.status(404).json({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
      return;
    }

    // Return user profile without password hash
    res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        monthlyIncome: user.monthlyIncome,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while fetching user profile',
      },
    });
  }
});

/**
 * PUT /api/users/income
 * Update user's monthly income
 * Requirements: 5.5
 */
router.put('/income', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { monthlyIncome } = req.body;

    // Validate required field
    if (monthlyIncome === undefined || monthlyIncome === null) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Monthly income is required',
        },
      });
      return;
    }

    await savingsGoalService.updateUserIncome(userId, monthlyIncome);

    res.status(200).json({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (error.message === 'Monthly income cannot be negative') {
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
        message: 'An error occurred while updating income',
      },
    });
  }
});

export default router;

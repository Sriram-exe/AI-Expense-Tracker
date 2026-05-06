import { Router, Response } from 'express';
import savingsGoalService from '../services/savingsGoalService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { SavingsGoalInput } from '../types/models';

const router = Router();

// Apply authentication middleware to all savings goal routes
router.use(authenticate);

/**
 * POST /api/savings-goals
 * Create a new savings goal
 * Requirements: 5.1
 */
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { name, targetAmount, deadline } = req.body;

    // Validate required fields
    if (!name || targetAmount === undefined || targetAmount === null || !deadline) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Name, target amount, and deadline are required',
        },
      });
      return;
    }

    const goalData: SavingsGoalInput = {
      name,
      targetAmount,
      deadline,
    };

    const goal = await savingsGoalService.createSavingsGoal(userId, goalData);

    res.status(201).json({ goal });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (
        error.message.includes('Target amount must be positive') ||
        error.message.includes('Goal name is required') ||
        error.message.includes('Deadline is required') ||
        error.message.includes('Invalid date format')
      ) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }

      // Handle deadline in the past
      if (error.message === 'Deadline must be in the future') {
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
        message: 'An error occurred while creating the savings goal',
      },
    });
  }
});

/**
 * GET /api/savings-goals
 * Retrieve all savings goals for the user with progress calculations
 * Requirements: 5.2, 5.3, 5.4
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const goalsWithProgress = await savingsGoalService.getSavingsGoals(userId);

    res.status(200).json({
      goals: goalsWithProgress.map(gp => gp.goal),
      progress: goalsWithProgress.map(gp => ({
        goalId: gp.goal.id,
        requiredMonthlySavings: gp.requiredMonthlySavings,
        currentSavings: gp.currentSavings,
        progressPercentage: gp.progressPercentage,
        monthsRemaining: gp.monthsRemaining,
      })),
    });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving savings goals',
      },
    });
  }
});

/**
 * DELETE /api/savings-goals/:id
 * Delete a savings goal
 */
router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const goalId = req.params.id;

    await savingsGoalService.deleteSavingsGoal(userId, goalId);

    res.status(200).json({ message: 'Savings goal deleted successfully' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Savings goal not found') {
      res.status(404).json({
        error: { code: 'NOT_FOUND', message: error.message },
      });
      return;
    }
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'An error occurred while deleting the savings goal' },
    });
  }
});

export default router;

import { Router, Response } from 'express';
import budgetService from '../services/budgetService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { BudgetInput } from '../types/models';

const router = Router();

// Apply authentication middleware to all budget routes
router.use(authenticate);

/**
 * POST /api/budgets
 * Create a new budget (category-specific or overall monthly)
 * Requirements: 4.1, 4.2
 */
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { categoryId, amount, period } = req.body;

    // Validate required fields
    if (amount === undefined || amount === null) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Budget amount must be positive',
        },
      });
      return;
    }

    const budgetData: BudgetInput = {
      categoryId,
      amount: parseFloat(amount),
      period: period || 'monthly',
    };

    const budget = await budgetService.createBudget(userId, budgetData);

    res.status(201).json({ budget });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (error.message.includes('Budget amount must be positive')) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }

      // Handle category not found
      if (error.message === 'Category not found') {
        res.status(404).json({
          error: {
            code: 'CATEGORY_NOT_FOUND',
            message: error.message,
          },
        });
        return;
      }

      // Handle duplicate budget
      if (error.message === 'Budget already exists for this category') {
        res.status(409).json({
          error: {
            code: 'DUPLICATE_BUDGET',
            message: error.message,
          },
        });
        return;
      }
    }

    // Generic error handler
    console.error('Create budget error:', error);
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while creating the budget',
      },
    });
  }
});

/**
 * GET /api/budgets
 * Retrieve all budgets for the user with current spending
 * Requirements: 4.2, 4.3, 4.4, 4.5
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const budgets = await budgetService.getBudgets(userId);

    res.status(200).json({ 
      budgets,
      spending: budgets.map(b => ({
        budgetId: b.id,
        currentSpending: b.currentSpending,
        percentage: b.percentage,
        status: b.status,
      })),
    });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving budgets',
      },
    });
  }
});

/**
 * PUT /api/budgets/:id
 * Update an existing budget amount
 * Requirements: 4.1
 */
router.put('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const budgetId = req.params.id;
    const { amount } = req.body;

    // Validate required fields
    if (amount === undefined || amount === null) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Budget amount must be positive',
        },
      });
      return;
    }

    const budget = await budgetService.updateBudget(userId, budgetId, amount);

    res.status(200).json({ budget });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (error.message.includes('Budget amount must be positive')) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }

      // Handle not found errors
      if (error.message === 'Budget not found') {
        res.status(404).json({
          error: {
            code: 'BUDGET_NOT_FOUND',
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
        message: 'An error occurred while updating the budget',
      },
    });
  }
});

/**
 * DELETE /api/budgets/:id
 * Delete a budget
 * Requirements: 4.1
 */
router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const budgetId = req.params.id;

    await budgetService.deleteBudget(userId, budgetId);

    res.status(200).json({ message: 'Budget deleted successfully' });
  } catch (error) {
    if (error instanceof Error) {
      // Handle not found errors
      if (error.message === 'Budget not found') {
        res.status(404).json({
          error: {
            code: 'BUDGET_NOT_FOUND',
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
        message: 'An error occurred while deleting the budget',
      },
    });
  }
});

export default router;

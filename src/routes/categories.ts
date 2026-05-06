import { Router, Response } from 'express';
import categoryService from '../services/categoryService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply authentication middleware to all category routes
router.use(authenticate);

/**
 * GET /api/categories
 * Retrieve all categories accessible to the user
 * Requirements: 2.1
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const categories = await categoryService.getCategories(userId);

    res.status(200).json({ categories });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving categories',
      },
    });
  }
});

/**
 * POST /api/categories
 * Create a new custom category
 * Requirements: 2.3
 */
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { name } = req.body;

    // Validate required fields
    if (!name) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Category name is required',
        },
      });
      return;
    }

    const category = await categoryService.createCategory(userId, name);

    res.status(201).json({ category });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (error.message === 'Category name is required') {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }

      // Handle duplicate category name
      if (error.message === 'Category name already exists') {
        res.status(409).json({
          error: {
            code: 'DUPLICATE_CATEGORY',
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
        message: 'An error occurred while creating the category',
      },
    });
  }
});

export default router;

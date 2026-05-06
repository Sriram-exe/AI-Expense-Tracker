import { Router, Response } from 'express';
import transactionService from '../services/transactionService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { TransactionInput, TransactionFilters } from '../types/models';

const router = Router();

// Apply authentication middleware to all transaction routes
router.use(authenticate);

/**
 * GET /api/transactions/export
 * Export transactions in CSV or JSON format
 * Requirements: 10.1, 10.2, 10.4
 * Note: This route must be defined BEFORE the generic GET / route
 */
router.get('/export', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    // Extract format parameter
    const format = req.query.format as 'csv' | 'json' | undefined;

    // Validate format
    if (!format || (format !== 'csv' && format !== 'json')) {
      res.status(400).json({
        error: {
          code: 'INVALID_FORMAT',
          message: 'Format must be either "csv" or "json"',
        },
      });
      return;
    }

    // Extract filter parameters
    const filters: TransactionFilters = {
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
    };

    const exportData = await transactionService.exportTransactions(userId, format, filters);

    // Set appropriate content type and headers
    const contentType = format === 'csv' ? 'text/csv' : 'application/json';
    const filename = `transactions-${new Date().toISOString().split('T')[0]}.${format}`;

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(exportData);
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while exporting transactions',
      },
    });
  }
});

/**
 * POST /api/transactions
 * Create a new transaction
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */
router.post('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { amount, categoryId, date, description } = req.body;

    // Validate required fields
    if (amount === undefined || amount === null || !categoryId || !date) {
      res.status(400).json({
        error: {
          code: 'MISSING_FIELDS',
          message: 'Amount and category are required',
        },
      });
      return;
    }

    const transactionData: TransactionInput = {
      amount,
      categoryId,
      date,
      description,
    };

    const transaction = await transactionService.createTransaction(userId, transactionData);

    res.status(201).json({ transaction });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (
        error.message.includes('Amount') ||
        error.message.includes('category') ||
        error.message.includes('date')
      ) {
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
    }

    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while creating the transaction',
      },
    });
  }
});

/**
 * GET /api/transactions
 * List transactions with optional filters
 * Requirements: 8.1, 8.2, 8.3, 8.4
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    // Extract query parameters
    const filters: TransactionFilters = {
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      categoryId: req.query.categoryId as string | undefined,
      search: req.query.search as string | undefined,
    };

    const transactions = await transactionService.getTransactions(userId, filters);

    res.status(200).json({ transactions });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving transactions',
      },
    });
  }
});

/**
 * PUT /api/transactions/:id
 * Update an existing transaction
 * Requirements: 9.1
 */
router.put('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const transactionId = req.params.id;
    const { amount, categoryId, date, description } = req.body;

    // Build update data from provided fields
    const updateData: Partial<TransactionInput> = {};
    if (amount !== undefined) updateData.amount = amount;
    if (categoryId !== undefined) updateData.categoryId = categoryId;
    if (date !== undefined) updateData.date = date;
    if (description !== undefined) updateData.description = description;

    const transaction = await transactionService.updateTransaction(
      userId,
      transactionId,
      updateData
    );

    res.status(200).json({ transaction });
  } catch (error) {
    if (error instanceof Error) {
      // Handle validation errors
      if (
        error.message.includes('Amount') ||
        error.message.includes('category') ||
        error.message.includes('date')
      ) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: error.message,
          },
        });
        return;
      }

      // Handle not found errors
      if (error.message === 'Transaction not found') {
        res.status(404).json({
          error: {
            code: 'TRANSACTION_NOT_FOUND',
            message: error.message,
          },
        });
        return;
      }

      if (error.message === 'Category not found') {
        res.status(404).json({
          error: {
            code: 'CATEGORY_NOT_FOUND',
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
        message: 'An error occurred while updating the transaction',
      },
    });
  }
});

/**
 * DELETE /api/transactions/:id
 * Delete a transaction
 * Requirements: 9.3, 9.5
 */
router.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const transactionId = req.params.id;

    await transactionService.deleteTransaction(userId, transactionId);

    res.status(200).json({ success: true });
  } catch (error) {
    if (error instanceof Error) {
      // Handle not found errors
      if (error.message === 'Transaction not found') {
        res.status(404).json({
          error: {
            code: 'TRANSACTION_NOT_FOUND',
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
        message: 'An error occurred while deleting the transaction',
      },
    });
  }
});

export default router;

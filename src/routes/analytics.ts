import { Router, Response } from 'express';
import analyticsService from '../services/analyticsService';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply authentication middleware to all analytics routes
router.use(authenticate);

/**
 * GET /api/analytics/summary
 * Get analytics summary including total spending, category breakdown, top categories, and month comparison
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
 */
router.get('/summary', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    // Extract date range parameters (optional)
    const startDateParam = req.query.startDate as string | undefined;
    const endDateParam = req.query.endDate as string | undefined;

    // Default to current month if no date range provided
    const now = new Date();
    const startDate = startDateParam 
      ? new Date(startDateParam) 
      : new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = endDateParam 
      ? new Date(endDateParam) 
      : new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Calculate all summary metrics
    const totalSpending = await analyticsService.calculateTotalSpending(userId, startDate, endDate);
    const categoryBreakdown = await analyticsService.getCategoryBreakdown(userId, startDate, endDate);
    const topCategories = await analyticsService.getTopCategories(userId, startDate, endDate, 3);

    // Calculate month comparison (current month vs previous month)
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const monthComparison = await analyticsService.compareMonths(userId, currentMonth, previousMonth);

    res.status(200).json({
      totalSpending,
      categoryBreakdown,
      topCategories,
      monthComparison,
    });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving analytics summary',
      },
    });
  }
});

/**
 * GET /api/analytics/trends
 * Get spending trends over multiple months
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
 */
router.get('/trends', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    
    // Extract months parameter (default to 6 months)
    const monthsParam = req.query.months as string | undefined;
    const months = monthsParam ? parseInt(monthsParam, 10) : 6;

    // Validate months parameter
    if (isNaN(months) || months < 1) {
      res.status(400).json({
        error: {
          code: 'INVALID_PARAMETER',
          message: 'Months parameter must be a positive number',
        },
      });
      return;
    }

    // Get monthly totals
    const monthlyTotals = await analyticsService.getSpendingTrends(userId, months);

    // Get category trends for each month
    const categoryTrends: { categoryId: string; categoryName: string; data: { month: string; amount: number }[] }[] = [];
    
    // Get all categories that have transactions in the period
    const allCategories = new Map<string, { categoryId: string; categoryName: string }>();
    
    for (const monthData of monthlyTotals) {
      const monthDate = new Date(monthData.month + '-01');
      const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
      const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
      
      const breakdown = await analyticsService.getCategoryBreakdown(userId, monthStart, monthEnd);
      
      for (const cat of breakdown) {
        if (!allCategories.has(cat.categoryId)) {
          allCategories.set(cat.categoryId, {
            categoryId: cat.categoryId,
            categoryName: cat.categoryName,
          });
        }
      }
    }

    // Build category trends data
    for (const [categoryId, categoryInfo] of allCategories) {
      const data: { month: string; amount: number }[] = [];
      
      for (const monthData of monthlyTotals) {
        const monthDate = new Date(monthData.month + '-01');
        const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
        const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
        
        const breakdown = await analyticsService.getCategoryBreakdown(userId, monthStart, monthEnd);
        const categoryAmount = breakdown.find(b => b.categoryId === categoryId)?.amount || 0;
        
        data.push({
          month: monthData.month,
          amount: categoryAmount,
        });
      }
      
      categoryTrends.push({
        categoryId: categoryInfo.categoryId,
        categoryName: categoryInfo.categoryName,
        data,
      });
    }

    res.status(200).json({
      monthlyTotals,
      categoryTrends,
    });
  } catch (error) {
    // Generic error handler
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred while retrieving analytics trends',
      },
    });
  }
});

export default router;

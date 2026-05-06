import { Router, Response } from 'express';
import aiInsightsEngine from '../services/aiInsightsEngine';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { generateAIInsights, SpendingContext } from '../services/geminiService';
import pool from '../db/config';

const router = Router();

router.use(authenticate);

/**
 * GET /api/insights
 * Get AI-generated insights for the user
 */
router.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;

    // Get rule-based insights
    const ruleInsights = await aiInsightsEngine.generateInsights(userId);

    // Build spending context for Gemini
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    // Current month total
    const currentTotalResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, currentMonthStart, currentMonthEnd]
    );
    const totalSpending = parseFloat(currentTotalResult.rows[0].total);

    // Previous month total
    const prevTotalResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, prevMonthStart, prevMonthEnd]
    );
    const previousMonthSpending = parseFloat(prevTotalResult.rows[0].total);

    const monthOverMonthChange = previousMonthSpending > 0
      ? ((totalSpending - previousMonthSpending) / previousMonthSpending) * 100
      : 0;

    // Category breakdown
    const categoryResult = await pool.query(
      `SELECT c.name, COALESCE(SUM(t.amount), 0) as amount
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.date >= $2 AND t.date <= $3
       GROUP BY c.name ORDER BY amount DESC`,
      [userId, currentMonthStart, currentMonthEnd]
    );

    const categoryBreakdown = categoryResult.rows.map((r: any) => ({
      name: r.name,
      amount: parseFloat(r.amount),
      percentage: totalSpending > 0 ? (parseFloat(r.amount) / totalSpending) * 100 : 0,
    }));

    const topSpendingCategory = categoryBreakdown[0]?.name || 'None';

    // Budgets
    const budgetResult = await pool.query(
      `SELECT b.amount, b.category_id, c.name as category_name
       FROM budgets b LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = $1`,
      [userId]
    );

    const budgets = await Promise.all(budgetResult.rows.map(async (b: any) => {
      const spentResult = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
         WHERE user_id = $1 AND category_id = $2 AND date >= $3 AND date <= $4`,
        [userId, b.category_id, currentMonthStart, currentMonthEnd]
      );
      const spent = parseFloat(spentResult.rows[0].total);
      return {
        categoryName: b.category_name || 'Overall',
        amount: parseFloat(b.amount),
        spent,
        percentage: parseFloat(b.amount) > 0 ? (spent / parseFloat(b.amount)) * 100 : 0,
      };
    }));

    // Savings goals
    const goalsResult = await pool.query(
      `SELECT name, target_amount, deadline FROM savings_goals WHERE user_id = $1`,
      [userId]
    );

    const savingsGoals = goalsResult.rows.map((g: any) => {
      const monthsLeft = Math.max(1, Math.ceil(
        (new Date(g.deadline).getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30)
      ));
      return {
        name: g.name,
        target: parseFloat(g.target_amount),
        monthlySaved: 0,
        required: parseFloat(g.target_amount) / monthsLeft,
        monthsLeft,
      };
    });

    // Only call Gemini if there's actual spending data
    let geminiInsights: any[] = [];
    if (totalSpending > 0 || previousMonthSpending > 0) {
      const context: SpendingContext = {
        totalSpending,
        previousMonthSpending,
        categoryBreakdown,
        budgets,
        savingsGoals,
        topSpendingCategory,
        monthOverMonthChange,
      };

      const aiMessages = await generateAIInsights(context);
      geminiInsights = aiMessages.map((msg, i) => ({
        id: `ai-gemini-${i}-${Date.now()}`,
        type: 'suggestion',
        priority: 'medium',
        title: '🤖 AI Insight',
        message: msg,
        generatedAt: new Date(),
        isAI: true,
      }));
    }

    // Combine: AI insights first, then rule-based
    const allInsights = [...geminiInsights, ...ruleInsights];

    res.status(200).json({
      insights: allInsights,
      alerts: allInsights.filter(i => i.type === 'alert'),
      suggestions: allInsights.filter(i => i.type === 'suggestion'),
      patterns: allInsights.filter(i => i.type === 'pattern'),
      aiPowered: geminiInsights.length > 0,
    });
  } catch (error) {
    console.error('Insights error:', error);
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'An error occurred while generating insights' },
    });
  }
});

export default router;

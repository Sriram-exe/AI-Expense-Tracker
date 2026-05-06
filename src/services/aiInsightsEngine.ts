import pool from '../db/config';
import { Insight } from '../types/models';
import budgetService from './budgetService';
import savingsGoalService from './savingsGoalService';

export interface CategorySpendingComparison {
  categoryId: string;
  categoryName: string;
  currentAmount: number;
  previousAmount: number;
  percentageChange: number;
}

export class AIInsightsEngine {
  /**
   * Checks if user has minimum required data for insights generation
   * Requirements: 6.1
   */
  async hasMinimumData(userId: string): Promise<boolean> {
    const result = await pool.query(
      `SELECT COUNT(*) as count
       FROM transactions
       WHERE user_id = $1`,
      [userId]
    );

    // Only require at least 1 transaction to generate insights
    return parseInt(result.rows[0].count) > 0;
  }

  /**
   * Generates all insights for a user
   * Requirements: 6.1, 7.1, 7.2, 7.5
   */
  async generateInsights(userId: string): Promise<Insight[]> {
    // Check if user has minimum data
    const hasMinData = await this.hasMinimumData(userId);
    if (!hasMinData) {
      return [];
    }

    const insights: Insight[] = [];

    // Generate overspending alerts
    const overspendingAlerts = await this.detectOverspending(userId);
    insights.push(...overspendingAlerts);

    // Generate budget warnings
    const budgetWarnings = await this.generateBudgetWarnings(userId);
    insights.push(...budgetWarnings);

    // Generate spending increase notifications
    const spendingIncreaseInsight = await this.detectSpendingIncrease(userId);
    if (spendingIncreaseInsight) {
      insights.push(spendingIncreaseInsight);
    }

    // Generate savings recommendations
    const savingsRecommendations = await this.generateSavingsRecommendations(userId);
    insights.push(...savingsRecommendations);

    // Generate savings goal motivational messages
    const savingsMotivation = await this.generateSavingsMotivation(userId);
    insights.push(...savingsMotivation);

    // Detect consecutive overspending
    const consecutiveOverspending = await this.detectConsecutiveOverspending(userId);
    insights.push(...consecutiveOverspending);

    // Prioritize all insights according to requirements
    return this.prioritizeSuggestions(insights);
  }

  /**
   * Detects overspending in categories (20% above historical average)
   * Requirements: 6.2
   */
  async detectOverspending(userId: string): Promise<Insight[]> {
    const insights: Insight[] = [];

    // Get all categories with transactions for this user
    const categoriesResult = await pool.query(
      `SELECT DISTINCT category_id
       FROM transactions
       WHERE user_id = $1`,
      [userId]
    );

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    for (const row of categoriesResult.rows) {
      const categoryId = row.category_id;

      // Calculate current period spending (last 30 days)
      const currentResult = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total
         FROM transactions
         WHERE user_id = $1 AND category_id = $2 AND date >= $3 AND date <= $4`,
        [userId, categoryId, thirtyDaysAgo, now]
      );
      const currentSpending = parseFloat(currentResult.rows[0].total);

      // Calculate historical average (30 days before that)
      const historicalResult = await pool.query(
        `SELECT COALESCE(SUM(amount), 0) as total
         FROM transactions
         WHERE user_id = $1 AND category_id = $2 AND date >= $3 AND date < $4`,
        [userId, categoryId, sixtyDaysAgo, thirtyDaysAgo]
      );
      const historicalSpending = parseFloat(historicalResult.rows[0].total);

      // Check if current spending exceeds historical by 5% or more
      if (historicalSpending > 0) {
        const threshold = historicalSpending * 1.05;
        if (currentSpending >= threshold) {
          // Get category name
          const categoryNameResult = await pool.query(
            'SELECT name FROM categories WHERE id = $1',
            [categoryId]
          );
          const categoryName = categoryNameResult.rows[0]?.name || 'Unknown';

          const percentageIncrease = ((currentSpending - historicalSpending) / historicalSpending) * 100;

          insights.push({
            id: `overspending-${categoryId}-${Date.now()}`,
            type: 'alert',
            priority: 'high',
            title: 'Overspending Detected',
            message: `Your spending in ${categoryName} has increased by ${percentageIncrease.toFixed(1)}% compared to your historical average. Current: ₹${currentSpending.toFixed(2)}, Average: ₹${historicalSpending.toFixed(2)}`,
            categoryId,
            generatedAt: new Date(),
          });
        }
      }
    }

    return insights;
  }

  /**
   * Generates budget warnings for budgets at 90% or above
   * Requirements: 6.3
   */
  async generateBudgetWarnings(userId: string): Promise<Insight[]> {
    const insights: Insight[] = [];

    const budgetAlerts = await budgetService.checkBudgetThresholds(userId);

    for (const alert of budgetAlerts) {
      const categoryName = alert.categoryName || 'Overall';
      const priority = alert.status === 'alert' ? 'high' : 'medium';
      const title = alert.status === 'alert' ? 'Budget Exceeded' : 'Budget Warning';

      const suggestion = this.getCategorySuggestion(categoryName, alert.status === 'alert');

      let message: string;
      if (alert.status === 'alert') {
        message = `You have exceeded your ${categoryName} budget. Spent ₹${alert.currentSpending.toFixed(0)} of ₹${alert.amount.toFixed(0)} (${alert.percentage.toFixed(0)}%). ${suggestion}`;
      } else {
        message = `You are approaching your ${categoryName} budget limit. Spent ₹${alert.currentSpending.toFixed(0)} of ₹${alert.amount.toFixed(0)} (${alert.percentage.toFixed(0)}%). ${suggestion}`;
      }

      insights.push({
        id: `budget-${alert.budgetId}-${Date.now()}`,
        type: 'alert',
        priority,
        title,
        message,
        categoryId: alert.categoryId || undefined,
        generatedAt: new Date(),
      });
    }

    return insights;
  }

  private getCategorySuggestion(categoryName: string, exceeded: boolean): string {
    const name = categoryName.toLowerCase();
    const prefix = exceeded ? 'For the rest of the month,' : 'To stay on track,';

    if (name.includes('food') || name.includes('dining') || name.includes('restaurant')) {
      return exceeded
        ? 'Try cooking at home and avoid eating out for the rest of the month.'
        : `${prefix} consider meal prepping and reducing restaurant visits.`;
    }
    if (name.includes('shopping') || name.includes('clothes') || name.includes('fashion')) {
      return exceeded
        ? 'Pause non-essential purchases and revisit your wishlist next month.'
        : `${prefix} avoid impulse buys — wait 24 hours before purchasing anything non-essential.`;
    }
    if (name.includes('entertainment') || name.includes('movies') || name.includes('fun')) {
      return exceeded
        ? 'Switch to free entertainment options like parks, YouTube, or library books.'
        : `${prefix} look for free or low-cost activities this week.`;
    }
    if (name.includes('transport') || name.includes('travel') || name.includes('fuel') || name.includes('cab')) {
      return exceeded
        ? 'Use public transport or carpool to cut travel costs this month.'
        : `${prefix} consider public transport or combining trips to save fuel costs.`;
    }
    if (name.includes('bill') || name.includes('utilities') || name.includes('electricity')) {
      return exceeded
        ? 'Review your subscriptions and cancel any unused services to reduce bills.'
        : `${prefix} check for unused subscriptions you can pause or cancel.`;
    }
    if (name.includes('health') || name.includes('medical') || name.includes('pharmacy')) {
      return exceeded
        ? 'Prioritise essential medical expenses and defer non-urgent ones if possible.'
        : `${prefix} check if generic medicines or preventive care can reduce costs.`;
    }
    if (name.includes('education') || name.includes('course') || name.includes('book')) {
      return exceeded
        ? 'Look for free resources like YouTube tutorials or library books as alternatives.'
        : `${prefix} explore free online courses or borrow books instead of buying.`;
    }

    // Generic fallback
    return exceeded
      ? 'Try to avoid new expenses in this category for the rest of the month.'
      : `${prefix} be mindful of spending in this category to stay within your limit.`;
  }

  /**
   * Detects spending increase of 10% or more month-over-month
   * Requirements: 6.4, 6.5
   */
  async detectSpendingIncrease(userId: string): Promise<Insight | null> {
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    // Calculate current month spending
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const currentResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, currentMonth, currentMonthEnd]
    );
    const currentTotal = parseFloat(currentResult.rows[0].total);

    // Calculate previous month spending
    const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const previousResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, previousMonth, previousMonthEnd]
    );
    const previousTotal = parseFloat(previousResult.rows[0].total);

    // Check if increase is 5% or more
    if (previousTotal > 0) {
      const percentageIncrease = ((currentTotal - previousTotal) / previousTotal) * 100;
      
      if (percentageIncrease >= 5) {
        // Identify category with highest increase
        const highestIncreaseCategory = await this.identifyHighestIncreaseCategory(
          userId,
          currentMonth,
          currentMonthEnd,
          previousMonth,
          previousMonthEnd
        );

        let message = `Your spending has increased by ${percentageIncrease.toFixed(1)}% this month compared to last month. Current: ₹${currentTotal.toFixed(2)}, Previous: ₹${previousTotal.toFixed(2)}`;
        
        if (highestIncreaseCategory) {
          message += `. The biggest increase is in ${highestIncreaseCategory.categoryName} (+${highestIncreaseCategory.percentageChange.toFixed(1)}%)`;
        }

        return {
          id: `spending-increase-${Date.now()}`,
          type: 'pattern',
          priority: 'medium',
          title: 'Spending Increase Detected',
          message,
          categoryId: highestIncreaseCategory?.categoryId,
          generatedAt: new Date(),
        };
      }
    }

    return null;
  }

  /**
   * Identifies the category with the highest spending increase
   * Requirements: 6.5
   */
  async identifyHighestIncreaseCategory(
    userId: string,
    currentStart: Date,
    currentEnd: Date,
    previousStart: Date,
    previousEnd: Date
  ): Promise<CategorySpendingComparison | null> {
    // Get spending by category for current period
    const currentResult = await pool.query(
      `SELECT category_id, SUM(amount) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3
       GROUP BY category_id`,
      [userId, currentStart, currentEnd]
    );

    // Get spending by category for previous period
    const previousResult = await pool.query(
      `SELECT category_id, SUM(amount) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3
       GROUP BY category_id`,
      [userId, previousStart, previousEnd]
    );

    // Build maps for easy lookup
    const currentMap = new Map<string, number>();
    for (const row of currentResult.rows) {
      currentMap.set(row.category_id, parseFloat(row.total));
    }

    const previousMap = new Map<string, number>();
    for (const row of previousResult.rows) {
      previousMap.set(row.category_id, parseFloat(row.total));
    }

    // Calculate percentage changes
    const comparisons: CategorySpendingComparison[] = [];
    const allCategoryIds = new Set([...currentMap.keys(), ...previousMap.keys()]);

    for (const categoryId of allCategoryIds) {
      const currentAmount = currentMap.get(categoryId) || 0;
      const previousAmount = previousMap.get(categoryId) || 0;

      // Only consider categories with previous spending
      if (previousAmount > 0) {
        const percentageChange = ((currentAmount - previousAmount) / previousAmount) * 100;

        // Get category name
        const categoryNameResult = await pool.query(
          'SELECT name FROM categories WHERE id = $1',
          [categoryId]
        );
        const categoryName = categoryNameResult.rows[0]?.name || 'Unknown';

        comparisons.push({
          categoryId,
          categoryName,
          currentAmount,
          previousAmount,
          percentageChange,
        });
      }
    }

    // Find the category with highest percentage increase
    if (comparisons.length === 0) {
      return null;
    }

    comparisons.sort((a, b) => b.percentageChange - a.percentageChange);
    return comparisons[0];
  }

  /**
   * Generates savings recommendations when user is behind schedule
   * Requirements: 7.1
   */
  async generateSavingsRecommendations(userId: string): Promise<Insight[]> {
    const insights: Insight[] = [];

    // Get user's savings goals with progress
    const goalsWithProgress = await savingsGoalService.getSavingsGoals(userId);

    for (const goalProgress of goalsWithProgress) {
      const { goal, requiredMonthlySavings, actualMonthlySavings, monthsRemaining } = goalProgress;

      // Check if user is behind schedule (actual savings < required savings)
      if (actualMonthlySavings < requiredMonthlySavings) {
        const additionalNeeded = requiredMonthlySavings - actualMonthlySavings;

        insights.push({
          id: `savings-behind-${goal.id}-${Date.now()}`,
          type: 'suggestion',
          priority: 'medium',
          title: 'Behind on Savings Goal',
          message: `You need to save an additional ₹${additionalNeeded.toFixed(2)} per month to reach your "${goal.name}" goal. Required: ₹${requiredMonthlySavings.toFixed(2)}, Current: ₹${actualMonthlySavings.toFixed(2)}`,
          generatedAt: new Date(),
        });
      }
    }

    return insights;
  }

  /**
   * Detects consecutive overspending in categories (2+ months)
   * Requirements: 7.2
   */
  async detectConsecutiveOverspending(userId: string): Promise<Insight[]> {
    const insights: Insight[] = [];

    // Get all budgets for the user
    const budgetsResult = await pool.query(
      `SELECT id, category_id, amount
       FROM budgets
       WHERE user_id = $1 AND category_id IS NOT NULL`,
      [userId]
    );

    const now = new Date();

    for (const budgetRow of budgetsResult.rows) {
      const { id: budgetId, category_id: categoryId, amount: budgetAmount } = budgetRow;

      // Check spending for the last 3 months
      const monthsToCheck = 3;
      const overspendingMonths: Date[] = [];

      for (let i = 0; i < monthsToCheck; i++) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

        // Calculate spending for this month
        const spendingResult = await pool.query(
          `SELECT COALESCE(SUM(amount), 0) as total
           FROM transactions
           WHERE user_id = $1 AND category_id = $2 AND date >= $3 AND date <= $4`,
          [userId, categoryId, monthStart, monthEnd]
        );

        const monthSpending = parseFloat(spendingResult.rows[0].total);

        // Check if spending exceeded budget
        if (monthSpending > parseFloat(budgetAmount)) {
          overspendingMonths.push(monthStart);
        }
      }

      // Check for consecutive overspending (2+ months)
      if (overspendingMonths.length >= 2) {
        // Check if the months are consecutive
        const sortedMonths = overspendingMonths.sort((a, b) => b.getTime() - a.getTime());
        let consecutiveCount = 1;

        for (let i = 0; i < sortedMonths.length - 1; i++) {
          const currentMonth = sortedMonths[i];
          const nextMonth = sortedMonths[i + 1];

          // Check if months are consecutive (difference of 1 month)
          const monthDiff = (currentMonth.getFullYear() - nextMonth.getFullYear()) * 12 +
                           (currentMonth.getMonth() - nextMonth.getMonth());

          if (monthDiff === 1) {
            consecutiveCount++;
          } else {
            break;
          }
        }

        if (consecutiveCount >= 2) {
          // Get category name
          const categoryNameResult = await pool.query(
            'SELECT name FROM categories WHERE id = $1',
            [categoryId]
          );
          const categoryName = categoryNameResult.rows[0]?.name || 'Unknown';

          insights.push({
            id: `consecutive-overspending-${categoryId}-${Date.now()}`,
            type: 'suggestion',
            priority: 'high',
            title: 'Consistent Overspending Pattern',
            message: `You have exceeded your ${categoryName} budget for ${consecutiveCount} consecutive months. Consider reducing spending in this category or adjusting your budget.`,
            categoryId,
            generatedAt: new Date(),
          });
        }
      }
    }

    return insights;
  }

  /**
   * Generates motivational messages tied to savings goals and month-end timing
   */
  async generateSavingsMotivation(userId: string): Promise<Insight[]> {
    const insights: Insight[] = [];

    const now = new Date();
    const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeftInMonth = lastDayOfMonth - now.getDate();

    // Get savings goals
    const goalsResult = await pool.query(
      `SELECT id, name, target_amount, deadline FROM savings_goals WHERE user_id = $1 ORDER BY deadline ASC`,
      [userId]
    );

    if (goalsResult.rows.length === 0) return insights;

    // Month-end motivation (last 5 days of month)
    if (daysLeftInMonth <= 5 && daysLeftInMonth >= 0) {
      const dayWord = daysLeftInMonth === 1 ? 'day' : 'days';
      const messages = [
        `Only ${daysLeftInMonth} ${dayWord} left this month — you're almost there! Stay strong and avoid unnecessary spending to protect your savings.`,
        `${daysLeftInMonth} ${dayWord} to go this month. Every rupee you hold onto now goes straight toward your goals. Keep it up!`,
        `The month is nearly over — just ${daysLeftInMonth} ${dayWord} remaining. This is the hardest part, but also where the real savings happen. Stay focused!`,
      ];
      const msg = messages[now.getDate() % messages.length];

      insights.push({
        id: `motivation-month-end-${Date.now()}`,
        type: 'suggestion',
        priority: 'medium',
        title: '💪 Month-End Push',
        message: msg,
        generatedAt: new Date(),
      });
    }

    // Per-goal motivational messages
    for (const row of goalsResult.rows) {
      const deadline = new Date(row.deadline);
      const daysToDeadline = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const goalName: string = row.name;
      const target: number = parseFloat(row.target_amount);

      if (daysToDeadline <= 0) continue;

      let title = '';
      let message = '';

      if (daysToDeadline <= 7) {
        // Final week before deadline
        title = '🏁 Goal Deadline Near';
        message = `Your "${goalName}" goal deadline is in ${daysToDeadline} day${daysToDeadline === 1 ? '' : 's'}! Make one last push — avoid any non-essential spending this week to hit ₹${target.toLocaleString('en-IN')}.`;
      } else if (daysToDeadline <= 30) {
        // Within a month
        title = '🎯 Almost There';
        message = `Less than a month left to reach your "${goalName}" goal (₹${target.toLocaleString('en-IN')}). Stay disciplined — cut back on small daily expenses like coffee or snacks and watch the savings add up fast.`;
      } else if (daysToDeadline <= 90) {
        // Within 3 months
        title = '📈 Keep the Momentum';
        message = `You're ${daysToDeadline} days away from your "${goalName}" goal. Consistency is key — even saving ₹100 extra per day gets you ₹${(100 * daysToDeadline).toLocaleString('en-IN')} closer to your target.`;
      } else {
        // Long-term goal — monthly nudge
        const monthsLeft = Math.ceil(daysToDeadline / 30);
        title = '🌱 Stay on Track';
        message = `Your "${goalName}" goal is ${monthsLeft} month${monthsLeft === 1 ? '' : 's'} away. Small consistent savings now make a big difference later. Try setting aside a fixed amount each week.`;
      }

      insights.push({
        id: `motivation-goal-${row.id}-${Date.now()}`,
        type: 'suggestion',
        priority: daysToDeadline <= 7 ? 'high' : 'low',
        title,
        message,
        generatedAt: new Date(),
      });
    }

    return insights;
  }

  /**
   * Prioritizes suggestions according to priority rules
   * Requirements: 7.5
   * Priority order:
   * 1. Budget alerts (overspending)
   * 2. Budget warnings (approaching limit)
   * 3. Savings goal recommendations
   * 4. Spending optimization tips
   */
  prioritizeSuggestions(insights: Insight[]): Insight[] {
    return insights.sort((a, b) => {
      // Define priority weights
      const getPriorityWeight = (insight: Insight): number => {
        // Budget alerts (type: alert, priority: high) - highest priority
        if (insight.type === 'alert' && insight.priority === 'high') {
          return 1;
        }
        // Budget warnings (type: alert, priority: medium)
        if (insight.type === 'alert' && insight.priority === 'medium') {
          return 2;
        }
        // Savings recommendations (type: suggestion)
        if (insight.type === 'suggestion') {
          return 3;
        }
        // Spending patterns and optimization tips (type: pattern)
        if (insight.type === 'pattern') {
          return 4;
        }
        // Default
        return 5;
      };

      const weightA = getPriorityWeight(a);
      const weightB = getPriorityWeight(b);

      // Sort by weight (lower weight = higher priority)
      if (weightA !== weightB) {
        return weightA - weightB;
      }

      // If same weight, sort by priority level
      const priorityOrder = { high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }
}

export default new AIInsightsEngine();

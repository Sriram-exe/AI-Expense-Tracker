import pool from '../db/config';
import { CategoryBreakdown, MonthComparison, TopCategory, MonthlyTrend } from '../types/models';

export class AnalyticsService {
  /**
   * Calculates total spending for a user within a date range
   * Requirements: 3.1, 3.4
   */
  async calculateTotalSpending(userId: string, startDate: Date, endDate: Date): Promise<number> {
    const result = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, startDate, endDate]
    );

    return parseFloat(result.rows[0].total);
  }

  /**
   * Gets spending breakdown by category with percentages
   * Requirements: 3.2
   */
  async getCategoryBreakdown(userId: string, startDate: Date, endDate: Date): Promise<CategoryBreakdown[]> {
    const result = await pool.query(
      `SELECT 
        t.category_id,
        c.name as category_name,
        SUM(t.amount) as amount
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.date >= $2 AND t.date <= $3
       GROUP BY t.category_id, c.name
       ORDER BY amount DESC`,
      [userId, startDate, endDate]
    );

    // Calculate total for percentage calculation
    const total = result.rows.reduce((sum, row) => sum + parseFloat(row.amount), 0);

    return result.rows.map(row => ({
      categoryId: row.category_id,
      categoryName: row.category_name,
      amount: parseFloat(row.amount),
      percentage: total > 0 ? (parseFloat(row.amount) / total) * 100 : 0,
    }));
  }

  /**
   * Gets spending trends over multiple months
   * Requirements: 3.3
   */
  async getSpendingTrends(userId: string, months: number): Promise<MonthlyTrend[]> {
    const result = await pool.query(
      `SELECT 
        TO_CHAR(date, 'YYYY-MM') as month,
        SUM(amount) as amount
       FROM transactions
       WHERE user_id = $1 
         AND date >= CURRENT_DATE - INTERVAL '${months} months'
       GROUP BY TO_CHAR(date, 'YYYY-MM')
       ORDER BY month ASC`,
      [userId]
    );

    return result.rows.map(row => ({
      month: row.month,
      amount: parseFloat(row.amount),
    }));
  }

  /**
   * Compares spending between two months
   * Requirements: 3.3
   */
  async compareMonths(userId: string, currentMonth: Date, previousMonth: Date): Promise<MonthComparison> {
    // Get current month's last day
    const currentMonthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const currentMonthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);

    // Get previous month's last day
    const previousMonthEnd = new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0);
    const previousMonthStart = new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1);

    const currentTotal = await this.calculateTotalSpending(userId, currentMonthStart, currentMonthEnd);
    const previousTotal = await this.calculateTotalSpending(userId, previousMonthStart, previousMonthEnd);

    const percentageChange = previousTotal > 0 
      ? ((currentTotal - previousTotal) / previousTotal) * 100 
      : 0;

    return {
      currentMonth: currentTotal,
      previousMonth: previousTotal,
      percentageChange,
    };
  }

  /**
   * Gets top N categories by spending
   * Requirements: 3.5
   */
  async getTopCategories(userId: string, startDate: Date, endDate: Date, limit: number = 3): Promise<TopCategory[]> {
    const result = await pool.query(
      `SELECT 
        t.category_id,
        c.name as category_name,
        SUM(t.amount) as amount
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.date >= $2 AND t.date <= $3
       GROUP BY t.category_id, c.name
       ORDER BY amount DESC
       LIMIT $4`,
      [userId, startDate, endDate, limit]
    );

    return result.rows.map(row => ({
      categoryId: row.category_id,
      categoryName: row.category_name,
      amount: parseFloat(row.amount),
    }));
  }
}

export default new AnalyticsService();

import pool from '../db/config';
import { Budget, BudgetInput } from '../types/models';

export interface BudgetWithSpending extends Budget {
  currentSpending: number;
  percentage: number;
  status: 'normal' | 'warning' | 'alert';
}

export interface BudgetAlert {
  budgetId: string;
  categoryId: string | null;
  categoryName?: string;
  amount: number;
  currentSpending: number;
  percentage: number;
  status: 'warning' | 'alert';
}

export class BudgetService {
  /**
   * Validates budget input data
   * Requirements: 4.1
   */
  private validateBudgetInput(data: BudgetInput): { valid: boolean; error?: string } {
    // Validate amount is a positive number
    if (data.amount === undefined || data.amount === null) {
      return { valid: false, error: 'Budget amount must be positive' };
    }

    if (typeof data.amount !== 'number' || isNaN(data.amount)) {
      return { valid: false, error: 'Budget amount must be positive' };
    }

    if (data.amount <= 0) {
      return { valid: false, error: 'Budget amount must be positive' };
    }

    return { valid: true };
  }

  /**
   * Verifies that a category exists and is accessible to the user
   */
  private async verifyCategoryAccess(categoryId: string, userId: string): Promise<boolean> {
    const result = await pool.query(
      `SELECT id FROM categories 
       WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)`,
      [categoryId, userId]
    );

    return result.rows.length > 0;
  }

  /**
   * Creates a new budget for a user (category-specific or overall monthly)
   * Requirements: 4.1, 4.2
   */
  async createBudget(userId: string, data: BudgetInput): Promise<Budget> {
    // Validate input
    const validation = this.validateBudgetInput(data);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // If categoryId is provided, verify it exists and is accessible
    if (data.categoryId) {
      const categoryExists = await this.verifyCategoryAccess(data.categoryId, userId);
      if (!categoryExists) {
        throw new Error('Category not found');
      }
    }

    // Check if budget already exists for this user and category combination
    const existingBudget = await pool.query(
      `SELECT id FROM budgets 
       WHERE user_id = $1 AND (category_id = $2 OR (category_id IS NULL AND $2 IS NULL))`,
      [userId, data.categoryId || null]
    );

    if (existingBudget.rows.length > 0) {
      throw new Error('Budget already exists for this category');
    }

    // Insert budget
    const result = await pool.query(
      `INSERT INTO budgets (user_id, category_id, amount, period, created_at, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, user_id, category_id, amount, period, created_at, updated_at`,
      [userId, data.categoryId || null, data.amount, data.period]
    );

    const row = result.rows[0];
    return this.mapRowToBudget(row);
  }

  /**
   * Retrieves all budgets for a user with current spending calculations
   * Requirements: 4.2, 4.3
   */
  async getBudgets(userId: string): Promise<BudgetWithSpending[]> {
    // Get all budgets for the user with category names
    const budgetsResult = await pool.query(
      `SELECT b.id, b.user_id, b.category_id, b.amount, b.period, b.created_at, b.updated_at,
              c.name as category_name
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = $1
       ORDER BY b.category_id NULLS FIRST`,
      [userId]
    );

    const budgets: BudgetWithSpending[] = [];

    // Calculate spending for each budget
    for (const row of budgetsResult.rows) {
      const budget = this.mapRowToBudget(row);
      const currentSpending = await this.calculateSpending(userId, budget.id, new Date());
      const percentage = (currentSpending / budget.amount) * 100;
      
      // Determine status based on percentage
      let status: 'normal' | 'warning' | 'alert' = 'normal';
      if (percentage >= 100) {
        status = 'alert';
      } else if (percentage >= 50) {
        status = 'warning';
      }

      budgets.push({
        ...budget,
        currentSpending,
        percentage,
        status,
        category_name: row.category_name || 'Overall Budget',
      } as any);
    }

    return budgets;
  }

  /**
   * Updates an existing budget amount
   * Requirements: 4.1
   */
  async updateBudget(userId: string, budgetId: string, amount: number): Promise<Budget> {
    // Validate amount
    const validation = this.validateBudgetInput({ amount, period: 'monthly' });
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Verify budget exists and belongs to user
    const existingBudget = await pool.query(
      'SELECT id FROM budgets WHERE id = $1 AND user_id = $2',
      [budgetId, userId]
    );

    if (existingBudget.rows.length === 0) {
      throw new Error('Budget not found');
    }

    // Update budget
    const result = await pool.query(
      `UPDATE budgets
       SET amount = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND user_id = $3
       RETURNING id, user_id, category_id, amount, period, created_at, updated_at`,
      [amount, budgetId, userId]
    );

    return this.mapRowToBudget(result.rows[0]);
  }

  /**
   * Calculates current spending for a budget period
   * Requirements: 4.3
   */
  async calculateSpending(userId: string, budgetId: string, period: Date): Promise<number> {
    // Get budget details
    const budgetResult = await pool.query(
      'SELECT category_id FROM budgets WHERE id = $1 AND user_id = $2',
      [budgetId, userId]
    );

    if (budgetResult.rows.length === 0) {
      throw new Error('Budget not found');
    }

    const categoryId = budgetResult.rows[0].category_id;

    // Calculate start and end of the current month
    const startOfMonth = new Date(period.getFullYear(), period.getMonth(), 1);
    const endOfMonth = new Date(period.getFullYear(), period.getMonth() + 1, 0);

    let query: string;
    let params: any[];

    if (categoryId === null) {
      // Overall monthly budget - sum all transactions
      query = `
        SELECT COALESCE(SUM(amount), 0) as total
        FROM transactions
        WHERE user_id = $1 AND date >= $2 AND date <= $3
      `;
      params = [userId, startOfMonth, endOfMonth];
    } else {
      // Category-specific budget
      query = `
        SELECT COALESCE(SUM(amount), 0) as total
        FROM transactions
        WHERE user_id = $1 AND category_id = $2 AND date >= $3 AND date <= $4
      `;
      params = [userId, categoryId, startOfMonth, endOfMonth];
    }

    const result = await pool.query(query, params);
    return parseFloat(result.rows[0].total);
  }

  /**
   * Checks budget thresholds and returns warnings/alerts
   * Requirements: 4.4, 4.5
   */
  async checkBudgetThresholds(userId: string): Promise<BudgetAlert[]> {
    const budgets = await this.getBudgets(userId);
    const alerts: BudgetAlert[] = [];

    for (const budget of budgets) {
      // Only include budgets that are at warning (50%) or alert (100%+) levels
      if (budget.percentage >= 50) {
        // Get category name if applicable
        let categoryName: string | undefined;
        if (budget.categoryId) {
          const categoryResult = await pool.query(
            'SELECT name FROM categories WHERE id = $1',
            [budget.categoryId]
          );
          if (categoryResult.rows.length > 0) {
            categoryName = categoryResult.rows[0].name;
          }
        }

        alerts.push({
          budgetId: budget.id,
          categoryId: budget.categoryId,
          categoryName,
          amount: budget.amount,
          currentSpending: budget.currentSpending,
          percentage: budget.percentage,
          status: budget.status === 'alert' ? 'alert' : 'warning',
        });
      }
    }

    return alerts;
  }

  /**
   * Deletes a budget
   * Requirements: 4.1
   */
  async deleteBudget(userId: string, budgetId: string): Promise<void> {
    // Verify budget exists and belongs to user
    const existingBudget = await pool.query(
      'SELECT id FROM budgets WHERE id = $1 AND user_id = $2',
      [budgetId, userId]
    );

    if (existingBudget.rows.length === 0) {
      throw new Error('Budget not found');
    }

    // Delete budget
    await pool.query(
      'DELETE FROM budgets WHERE id = $1 AND user_id = $2',
      [budgetId, userId]
    );
  }

  /**
   * Maps a database row to a Budget object
   */
  private mapRowToBudget(row: any): Budget {
    return {
      id: row.id,
      userId: row.user_id,
      categoryId: row.category_id,
      amount: parseFloat(row.amount),
      period: row.period,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export default new BudgetService();

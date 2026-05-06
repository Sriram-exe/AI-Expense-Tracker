import pool from '../db/config';
import { SavingsGoal, SavingsGoalInput } from '../types/models';

export interface SavingsGoalProgress {
  goal: SavingsGoal;
  requiredMonthlySavings: number;
  actualMonthlySavings: number;
  currentSavings: number;
  progressPercentage: number;
  monthsRemaining: number;
}

export class SavingsGoalService {
  /**
   * Validates savings goal input data
   * Requirements: 5.1
   */
  private validateSavingsGoalInput(data: SavingsGoalInput): { valid: boolean; error?: string } {
    // Validate name
    if (!data.name || data.name.trim().length === 0) {
      return { valid: false, error: 'Goal name is required' };
    }

    // Validate target amount is a positive number
    if (data.targetAmount === undefined || data.targetAmount === null) {
      return { valid: false, error: 'Target amount must be positive' };
    }

    if (typeof data.targetAmount !== 'number' || isNaN(data.targetAmount)) {
      return { valid: false, error: 'Target amount must be positive' };
    }

    if (data.targetAmount <= 0) {
      return { valid: false, error: 'Target amount must be positive' };
    }

    // Validate deadline format
    if (!data.deadline) {
      return { valid: false, error: 'Deadline is required' };
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(data.deadline)) {
      return { valid: false, error: 'Invalid date format. Use YYYY-MM-DD' };
    }

    // Check if date is valid
    const parsedDate = new Date(data.deadline);
    if (isNaN(parsedDate.getTime())) {
      return { valid: false, error: 'Invalid date format. Use YYYY-MM-DD' };
    }

    // Validate deadline is in the future
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    parsedDate.setHours(0, 0, 0, 0);

    if (parsedDate <= today) {
      return { valid: false, error: 'Deadline must be in the future' };
    }

    return { valid: true };
  }

  /**
   * Creates a new savings goal for a user
   * Requirements: 5.1
   */
  async createSavingsGoal(userId: string, data: SavingsGoalInput): Promise<SavingsGoal> {
    // Validate input
    const validation = this.validateSavingsGoalInput(data);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Insert savings goal
    const result = await pool.query(
      `INSERT INTO savings_goals (user_id, name, target_amount, deadline, created_at, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, user_id, name, target_amount, deadline, created_at, updated_at`,
      [userId, data.name.trim(), data.targetAmount, data.deadline]
    );

    const row = result.rows[0];
    return this.mapRowToSavingsGoal(row);
  }

  /**
   * Retrieves all savings goals for a user with progress calculations
   * Requirements: 5.2, 5.3, 5.4
   */
  async getSavingsGoals(userId: string): Promise<SavingsGoalProgress[]> {
    // Get all savings goals for the user
    const goalsResult = await pool.query(
      `SELECT id, user_id, name, target_amount, deadline, created_at, updated_at
       FROM savings_goals
       WHERE user_id = $1
       ORDER BY deadline ASC`,
      [userId]
    );

    // Get user's monthly income
    const userResult = await pool.query(
      'SELECT monthly_income FROM users WHERE id = $1',
      [userId]
    );

    const monthlyIncome = userResult.rows.length > 0 
      ? parseFloat(userResult.rows[0].monthly_income) 
      : 0;

    // Calculate total monthly expenses (current month)
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const expensesResult = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM transactions
       WHERE user_id = $1 AND date >= $2 AND date <= $3`,
      [userId, startOfMonth, endOfMonth]
    );

    const totalMonthlyExpenses = parseFloat(expensesResult.rows[0].total);
    const actualMonthlySavings = monthlyIncome - totalMonthlyExpenses;

    // Calculate progress for each goal
    const goalsWithProgress: SavingsGoalProgress[] = [];

    for (const row of goalsResult.rows) {
      const goal = this.mapRowToSavingsGoal(row);
      
      // Calculate months remaining
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const deadline = new Date(goal.deadline);
      deadline.setHours(0, 0, 0, 0);
      
      const monthsRemaining = this.calculateMonthsRemaining(today, deadline);

      // Calculate time-based progress: how far through the goal period are we?
      const createdDate = new Date(goal.createdAt);
      createdDate.setHours(0, 0, 0, 0);

      const totalDays = Math.max(1, Math.ceil(
        (deadline.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)
      ));
      const daysElapsed = Math.max(0, Math.ceil(
        (today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24)
      ));

      // Progress = time elapsed / total time * 100 (capped at 100)
      const progressPercentage = Math.min(100, (daysElapsed / totalDays) * 100);

      // Current savings estimate = progress% of target
      const currentSavings = (progressPercentage / 100) * goal.targetAmount;

      // Required monthly savings = remaining amount / months remaining
      const remainingAmount = Math.max(0, goal.targetAmount - currentSavings);
      const requiredMonthlySavings = monthsRemaining > 0
        ? remainingAmount / monthsRemaining
        : remainingAmount;

      goalsWithProgress.push({
        goal,
        requiredMonthlySavings,
        actualMonthlySavings,
        currentSavings,
        progressPercentage,
        monthsRemaining,
      });
    }

    return goalsWithProgress;
  }

  /**
   * Deletes a savings goal for a user
   */
  async deleteSavingsGoal(userId: string, goalId: string): Promise<void> {
    const result = await pool.query(
      `DELETE FROM savings_goals WHERE id = $1 AND user_id = $2 RETURNING id`,
      [goalId, userId]
    );
    if (result.rowCount === 0) {
      throw new Error('Savings goal not found');
    }
  }

  /**
   * Updates user's monthly income
   * Requirements: 5.5
   */
  async updateUserIncome(userId: string, monthlyIncome: number): Promise<void> {
    // Validate income is non-negative
    if (monthlyIncome < 0) {
      throw new Error('Monthly income cannot be negative');
    }

    // Update user's monthly income
    await pool.query(
      'UPDATE users SET monthly_income = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [monthlyIncome, userId]
    );
  }

  /**
   * Calculates the number of months remaining between two dates
   * Requirements: 5.2
   */
  private calculateMonthsRemaining(startDate: Date, endDate: Date): number {
    const yearsDiff = endDate.getFullYear() - startDate.getFullYear();
    const monthsDiff = endDate.getMonth() - startDate.getMonth();
    const daysDiff = endDate.getDate() - startDate.getDate();

    let totalMonths = yearsDiff * 12 + monthsDiff;

    // If we're past the day of the month in the end date, add a partial month
    if (daysDiff > 0) {
      totalMonths += 1;
    }

    // Ensure at least 1 month if deadline is in the future
    return Math.max(totalMonths, 1);
  }

  /**
   * Calculates the number of months elapsed between two dates
   */
  private calculateMonthsElapsed(startDate: Date, endDate: Date): number {
    const yearsDiff = endDate.getFullYear() - startDate.getFullYear();
    const monthsDiff = endDate.getMonth() - startDate.getMonth();
    
    const totalMonths = yearsDiff * 12 + monthsDiff;
    
    // Return 0 if no time has elapsed
    return Math.max(totalMonths, 0);
  }

  /**
   * Maps a database row to a SavingsGoal object
   */
  private mapRowToSavingsGoal(row: any): SavingsGoal {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      targetAmount: parseFloat(row.target_amount),
      deadline: new Date(row.deadline),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export default new SavingsGoalService();

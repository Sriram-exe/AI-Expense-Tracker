import pool from '../db/config';
import { Transaction, TransactionInput, TransactionFilters } from '../types/models';

export class TransactionService {
  /**
   * Validates transaction input data
   * Requirements: 1.2, 1.4
   */
  private validateTransactionInput(data: Partial<TransactionInput>): { valid: boolean; error?: string } {
    // Check required fields
    if (data.amount === undefined || data.amount === null) {
      return { valid: false, error: 'Amount and category are required' };
    }

    if (!data.categoryId) {
      return { valid: false, error: 'Amount and category are required' };
    }

    // Validate amount is a positive number
    if (typeof data.amount !== 'number' || isNaN(data.amount)) {
      return { valid: false, error: 'Amount must be a positive number' };
    }

    if (data.amount <= 0) {
      return { valid: false, error: 'Amount must be a positive number' };
    }

    // Validate date format if provided
    if (data.date) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(data.date)) {
        return { valid: false, error: 'Invalid date format. Use YYYY-MM-DD' };
      }

      // Check if date is valid
      const parsedDate = new Date(data.date);
      if (isNaN(parsedDate.getTime())) {
        return { valid: false, error: 'Invalid date format. Use YYYY-MM-DD' };
      }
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
   * Creates a new transaction for a user
   * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 12.1
   */
  async createTransaction(userId: string, data: TransactionInput): Promise<Transaction> {
    // Validate input
    const validation = this.validateTransactionInput(data);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Verify category exists and is accessible
    const categoryExists = await this.verifyCategoryAccess(data.categoryId, userId);
    if (!categoryExists) {
      throw new Error('Category not found');
    }

    // Insert transaction
    const result = await pool.query(
      `INSERT INTO transactions (user_id, category_id, amount, date, description, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING id, user_id, category_id, amount, date, description, created_at, updated_at`,
      [
        userId,
        data.categoryId,
        data.amount,
        data.date,
        data.description || null,
      ]
    );

    const row = result.rows[0];
    return this.mapRowToTransaction(row);
  }

  /**
   * Retrieves transactions for a user with optional filtering
   * Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 12.2
   */
  async getTransactions(userId: string, filters: TransactionFilters = {}): Promise<Transaction[]> {
    let query = `
      SELECT id, user_id, category_id, amount, date, description, created_at, updated_at
      FROM transactions
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    // Apply date range filter
    if (filters.startDate) {
      query += ` AND date >= $${paramIndex}`;
      params.push(filters.startDate);
      paramIndex++;
    }

    if (filters.endDate) {
      query += ` AND date <= $${paramIndex}`;
      params.push(filters.endDate);
      paramIndex++;
    }

    // Apply category filter
    if (filters.categoryId) {
      query += ` AND category_id = $${paramIndex}`;
      params.push(filters.categoryId);
      paramIndex++;
    }

    // Apply description search (case-insensitive)
    if (filters.search) {
      query += ` AND description ILIKE $${paramIndex}`;
      params.push(`%${filters.search}%`);
      paramIndex++;
    }

    // Order by date descending (newest first)
    query += ` ORDER BY date DESC, created_at DESC`;

    const result = await pool.query(query, params);
    return result.rows.map(row => this.mapRowToTransaction(row));
  }

  /**
   * Updates an existing transaction
   * Requirements: 9.1, 12.2
   */
  async updateTransaction(
    userId: string,
    transactionId: string,
    data: Partial<TransactionInput>
  ): Promise<Transaction> {
    // Validate input if fields are provided
    if (Object.keys(data).length > 0) {
      // Only validate fields that are being updated
      const validationData: Partial<TransactionInput> = {};
      
      if (data.amount !== undefined) {
        validationData.amount = data.amount;
        // Add a dummy categoryId for validation if not provided
        validationData.categoryId = 'dummy';
      }
      
      if (data.categoryId !== undefined) {
        validationData.categoryId = data.categoryId;
        // Add a dummy amount for validation if not provided
        if (validationData.amount === undefined) {
          validationData.amount = 1;
        }
      }
      
      if (data.date !== undefined) {
        validationData.date = data.date;
      }

      const validation = this.validateTransactionInput(validationData);
      if (!validation.valid) {
        throw new Error(validation.error);
      }
    }

    // Verify transaction exists and belongs to user
    const existingTransaction = await pool.query(
      'SELECT id FROM transactions WHERE id = $1 AND user_id = $2',
      [transactionId, userId]
    );

    if (existingTransaction.rows.length === 0) {
      throw new Error('Transaction not found');
    }

    // Verify category if being updated
    if (data.categoryId) {
      const categoryExists = await this.verifyCategoryAccess(data.categoryId, userId);
      if (!categoryExists) {
        throw new Error('Category not found');
      }
    }

    // Build update query dynamically
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (data.amount !== undefined) {
      updates.push(`amount = $${paramIndex}`);
      params.push(data.amount);
      paramIndex++;
    }

    if (data.categoryId !== undefined) {
      updates.push(`category_id = $${paramIndex}`);
      params.push(data.categoryId);
      paramIndex++;
    }

    if (data.date !== undefined) {
      updates.push(`date = $${paramIndex}`);
      params.push(data.date);
      paramIndex++;
    }

    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex}`);
      params.push(data.description || null);
      paramIndex++;
    }

    // Always update the updated_at timestamp
    updates.push(`updated_at = CURRENT_TIMESTAMP`);

    // Add WHERE clause parameters
    params.push(transactionId);
    params.push(userId);

    const query = `
      UPDATE transactions
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}
      RETURNING id, user_id, category_id, amount, date, description, created_at, updated_at
    `;

    const result = await pool.query(query, params);
    return this.mapRowToTransaction(result.rows[0]);
  }

  /**
   * Deletes a transaction
   * Requirements: 9.3, 12.2
   */
  async deleteTransaction(userId: string, transactionId: string): Promise<void> {
    // Verify transaction exists and belongs to user
    const result = await pool.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id',
      [transactionId, userId]
    );

    if (result.rows.length === 0) {
      throw new Error('Transaction not found');
    }
  }

  /**
   * Exports transactions in CSV or JSON format
   * Requirements: 10.1, 10.2, 10.3, 10.4
   */
  async exportTransactions(
    userId: string,
    format: 'csv' | 'json',
    filters: TransactionFilters = {}
  ): Promise<Buffer> {
    // Get transactions with filters
    const transactions = await this.getTransactions(userId, filters);

    if (format === 'json') {
      return Buffer.from(JSON.stringify(transactions, null, 2));
    }

    // CSV format - fetch category names for better readability
    const categoryIds = [...new Set(transactions.map(t => t.categoryId))];
    const categoryMap = new Map<string, string>();
    
    if (categoryIds.length > 0) {
      const categoryResult = await pool.query(
        `SELECT id, name FROM categories WHERE id = ANY($1)`,
        [categoryIds]
      );
      categoryResult.rows.forEach(row => {
        categoryMap.set(row.id, row.name);
      });
    }

    const headers = ['date', 'amount', 'category', 'description', 'timestamp'];
    const csvRows = [headers.join(',')];

    for (const transaction of transactions) {
      const categoryName = categoryMap.get(transaction.categoryId) || transaction.categoryId;
      const row = [
        transaction.date.toISOString().split('T')[0],
        transaction.amount.toString(),
        categoryName,
        transaction.description ? `"${transaction.description.replace(/"/g, '""')}"` : '',
        transaction.createdAt.toISOString(),
      ];
      csvRows.push(row.join(','));
    }

    return Buffer.from(csvRows.join('\n'));
  }

  /**
   * Maps a database row to a Transaction object
   */
  private mapRowToTransaction(row: any): Transaction {
    return {
      id: row.id,
      userId: row.user_id,
      categoryId: row.category_id,
      amount: parseFloat(row.amount),
      date: new Date(row.date),
      description: row.description,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export default new TransactionService();

import pool from '../db/config';
import { Category } from '../types/models';

export class CategoryService {
  /**
   * Retrieves all categories accessible to a user (default + user's custom categories)
   * Requirements: 2.1
   */
  async getCategories(userId: string): Promise<Category[]> {
    const result = await pool.query(
      `SELECT id, user_id, name, is_default, created_at
       FROM categories
       WHERE user_id IS NULL OR user_id = $1
       ORDER BY is_default DESC, 
                CASE WHEN name = 'Other' THEN 1 ELSE 0 END,
                name ASC`,
      [userId]
    );

    return result.rows.map(row => this.mapRowToCategory(row));
  }

  /**
   * Creates a new custom category for a user with uniqueness validation
   * Requirements: 2.3
   */
  async createCategory(userId: string, name: string): Promise<Category> {
    // Validate name is provided
    if (!name || name.trim().length === 0) {
      throw new Error('Category name is required');
    }

    const trimmedName = name.trim();

    // Check for uniqueness - category name must be unique for this user
    // This includes both default categories and user's custom categories
    const existingCategory = await pool.query(
      `SELECT id FROM categories
       WHERE name = $1 AND (user_id IS NULL OR user_id = $2)`,
      [trimmedName, userId]
    );

    if (existingCategory.rows.length > 0) {
      throw new Error('Category name already exists');
    }

    // Insert the new custom category
    const result = await pool.query(
      `INSERT INTO categories (user_id, name, is_default, created_at)
       VALUES ($1, $2, FALSE, CURRENT_TIMESTAMP)
       RETURNING id, user_id, name, is_default, created_at`,
      [userId, trimmedName]
    );

    return this.mapRowToCategory(result.rows[0]);
  }

  /**
   * Maps a database row to a Category object
   */
  private mapRowToCategory(row: any): Category {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      isDefault: row.is_default,
      createdAt: new Date(row.created_at),
    };
  }
}

export default new CategoryService();

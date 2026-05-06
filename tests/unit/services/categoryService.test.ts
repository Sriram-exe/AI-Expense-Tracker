import { CategoryService } from '../../../src/services/categoryService';
import pool from '../../../src/db/config';

describe('CategoryService', () => {
  let categoryService: CategoryService;
  let testUserId: string;
  let testUserId2: string;

  beforeAll(async () => {
    categoryService = new CategoryService();

    // Create test users
    const user1Result = await pool.query(
      `INSERT INTO users (email, password_hash) 
       VALUES ($1, $2) 
       RETURNING id`,
      ['categorytest1@example.com', 'hashedpassword123']
    );
    testUserId = user1Result.rows[0].id;

    const user2Result = await pool.query(
      `INSERT INTO users (email, password_hash) 
       VALUES ($1, $2) 
       RETURNING id`,
      ['categorytest2@example.com', 'hashedpassword456']
    );
    testUserId2 = user2Result.rows[0].id;
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM users WHERE email LIKE $1', ['categorytest%@example.com']);
    await pool.end();
  });

  afterEach(async () => {
    // Clean up custom categories created during tests
    await pool.query('DELETE FROM categories WHERE user_id = $1 OR user_id = $2', [testUserId, testUserId2]);
  });

  describe('getCategories', () => {
    it('should return default categories for a user', async () => {
      const categories = await categoryService.getCategories(testUserId);

      // Should have at least the 8 default categories
      expect(categories.length).toBeGreaterThanOrEqual(8);

      // Check for default categories
      const categoryNames = categories.map(c => c.name);
      expect(categoryNames).toContain('Food');
      expect(categoryNames).toContain('Shopping');
      expect(categoryNames).toContain('Travel');
      expect(categoryNames).toContain('Bills');
      expect(categoryNames).toContain('Entertainment');
      expect(categoryNames).toContain('Healthcare');
      expect(categoryNames).toContain('Education');
      expect(categoryNames).toContain('Other');

      // All default categories should have isDefault = true and userId = null
      const defaultCategories = categories.filter(c => c.isDefault);
      defaultCategories.forEach(cat => {
        expect(cat.userId).toBeNull();
        expect(cat.isDefault).toBe(true);
      });
    });

    it('should return default categories plus user custom categories', async () => {
      // Create a custom category for the user
      await categoryService.createCategory(testUserId, 'Custom Category 1');
      await categoryService.createCategory(testUserId, 'Custom Category 2');

      const categories = await categoryService.getCategories(testUserId);

      // Should have default categories + 2 custom ones
      expect(categories.length).toBeGreaterThanOrEqual(10);

      // Check custom categories are included
      const categoryNames = categories.map(c => c.name);
      expect(categoryNames).toContain('Custom Category 1');
      expect(categoryNames).toContain('Custom Category 2');

      // Custom categories should have isDefault = false and userId = testUserId
      const customCategories = categories.filter(c => !c.isDefault);
      customCategories.forEach(cat => {
        expect(cat.userId).toBe(testUserId);
        expect(cat.isDefault).toBe(false);
      });
    });

    it('should not return other users custom categories', async () => {
      // Create custom categories for two different users
      await categoryService.createCategory(testUserId, 'User1 Category');
      await categoryService.createCategory(testUserId2, 'User2 Category');

      // Get categories for user 1
      const user1Categories = await categoryService.getCategories(testUserId);
      const user1CategoryNames = user1Categories.map(c => c.name);

      // User 1 should see their own custom category but not user 2's
      expect(user1CategoryNames).toContain('User1 Category');
      expect(user1CategoryNames).not.toContain('User2 Category');

      // Get categories for user 2
      const user2Categories = await categoryService.getCategories(testUserId2);
      const user2CategoryNames = user2Categories.map(c => c.name);

      // User 2 should see their own custom category but not user 1's
      expect(user2CategoryNames).toContain('User2 Category');
      expect(user2CategoryNames).not.toContain('User1 Category');
    });

    it('should order categories with defaults first, then alphabetically', async () => {
      // Create custom categories with names that would sort differently
      await categoryService.createCategory(testUserId, 'Zebra');
      await categoryService.createCategory(testUserId, 'Apple');

      const categories = await categoryService.getCategories(testUserId);

      // Find indices of default and custom categories
      const firstDefaultIndex = categories.findIndex(c => c.isDefault);
      const lastDefaultIndex = categories.map(c => c.isDefault).lastIndexOf(true);
      const firstCustomIndex = categories.findIndex(c => !c.isDefault);

      // All defaults should come before customs
      expect(firstDefaultIndex).toBeLessThan(firstCustomIndex);

      // Custom categories should be alphabetically sorted
      const customCategories = categories.filter(c => !c.isDefault);
      const customNames = customCategories.map(c => c.name);
      expect(customNames[0]).toBe('Apple');
      expect(customNames[1]).toBe('Zebra');
    });
  });

  describe('createCategory', () => {
    it('should create a new custom category successfully', async () => {
      const categoryName = 'New Custom Category';
      const category = await categoryService.createCategory(testUserId, categoryName);

      expect(category).toBeDefined();
      expect(category.id).toBeDefined();
      expect(category.name).toBe(categoryName);
      expect(category.userId).toBe(testUserId);
      expect(category.isDefault).toBe(false);
      expect(category.createdAt).toBeInstanceOf(Date);
    });

    it('should trim whitespace from category name', async () => {
      const category = await categoryService.createCategory(testUserId, '  Trimmed Category  ');

      expect(category.name).toBe('Trimmed Category');
    });

    it('should reject empty category name', async () => {
      await expect(
        categoryService.createCategory(testUserId, '')
      ).rejects.toThrow('Category name is required');

      await expect(
        categoryService.createCategory(testUserId, '   ')
      ).rejects.toThrow('Category name is required');
    });

    it('should reject duplicate category name for same user', async () => {
      const categoryName = 'Duplicate Category';

      // Create first category
      await categoryService.createCategory(testUserId, categoryName);

      // Attempt to create duplicate
      await expect(
        categoryService.createCategory(testUserId, categoryName)
      ).rejects.toThrow('Category name already exists');
    });

    it('should reject category name that matches a default category', async () => {
      // Attempt to create a custom category with a default category name
      await expect(
        categoryService.createCategory(testUserId, 'Food')
      ).rejects.toThrow('Category name already exists');

      await expect(
        categoryService.createCategory(testUserId, 'Shopping')
      ).rejects.toThrow('Category name already exists');
    });

    it('should allow different users to create categories with same name', async () => {
      const categoryName = 'Shared Name';

      // User 1 creates category
      const category1 = await categoryService.createCategory(testUserId, categoryName);
      expect(category1.name).toBe(categoryName);
      expect(category1.userId).toBe(testUserId);

      // User 2 creates category with same name - should succeed
      const category2 = await categoryService.createCategory(testUserId2, categoryName);
      expect(category2.name).toBe(categoryName);
      expect(category2.userId).toBe(testUserId2);

      // They should have different IDs
      expect(category1.id).not.toBe(category2.id);
    });

    it('should handle case-sensitive category names', async () => {
      // Create category with specific casing
      await categoryService.createCategory(testUserId, 'MyCategory');

      // Attempt to create with different casing - should succeed (case-sensitive)
      const category2 = await categoryService.createCategory(testUserId, 'mycategory');
      expect(category2.name).toBe('mycategory');
    });
  });
});

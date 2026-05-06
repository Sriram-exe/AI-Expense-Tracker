import request from 'supertest';
import express from 'express';
import categoryRoutes from '../../../src/routes/categories';
import categoryService from '../../../src/services/categoryService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/categoryService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/categories', categoryRoutes);

describe('Category Routes', () => {
  const mockUserId = '123e4567-e89b-12d3-a456-426614174000';
  const mockToken = 'valid-jwt-token';

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock authentication by default
    (authService.verifyToken as jest.Mock).mockReturnValue({
      userId: mockUserId,
      email: 'test@example.com',
    });
  });

  describe('GET /api/categories', () => {
    const mockCategories = [
      {
        id: 'cat-1',
        userId: null,
        name: 'Food',
        isDefault: true,
        createdAt: new Date(),
      },
      {
        id: 'cat-2',
        userId: mockUserId,
        name: 'Custom Category',
        isDefault: false,
        createdAt: new Date(),
      },
    ];

    it('should retrieve all categories for the user', async () => {
      (categoryService.getCategories as jest.Mock).mockResolvedValue(mockCategories);

      const response = await request(app)
        .get('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.categories).toHaveLength(2);
      expect(response.body.categories[0]).toMatchObject({
        id: mockCategories[0].id,
        name: mockCategories[0].name,
        isDefault: mockCategories[0].isDefault,
      });
      expect(categoryService.getCategories).toHaveBeenCalledWith(mockUserId);
    });

    it('should return empty array when user has no categories', async () => {
      (categoryService.getCategories as jest.Mock).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.categories).toEqual([]);
      expect(categoryService.getCategories).toHaveBeenCalledWith(mockUserId);
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/categories');

      expect(response.status).toBe(401);
      expect(categoryService.getCategories).not.toHaveBeenCalled();
    });

    it('should return 500 on service error', async () => {
      (categoryService.getCategories as jest.Mock).mockRejectedValue(
        new Error('Database error')
      );

      const response = await request(app)
        .get('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('POST /api/categories', () => {
    const mockCategory = {
      id: 'cat-123',
      userId: mockUserId,
      name: 'New Category',
      isDefault: false,
      createdAt: new Date(),
    };

    it('should create a category with valid name', async () => {
      (categoryService.createCategory as jest.Mock).mockResolvedValue(mockCategory);

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ name: 'New Category' });

      expect(response.status).toBe(201);
      expect(response.body.category).toMatchObject({
        id: mockCategory.id,
        userId: mockCategory.userId,
        name: mockCategory.name,
        isDefault: mockCategory.isDefault,
      });
      expect(categoryService.createCategory).toHaveBeenCalledWith(
        mockUserId,
        'New Category'
      );
    });

    it('should return 400 when name is missing', async () => {
      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Category name is required');
      expect(categoryService.createCategory).not.toHaveBeenCalled();
    });

    it('should return 400 when name is empty string', async () => {
      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ name: '' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(categoryService.createCategory).not.toHaveBeenCalled();
    });

    it('should return 400 when service validates empty name', async () => {
      (categoryService.createCategory as jest.Mock).mockRejectedValue(
        new Error('Category name is required')
      );

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ name: '   ' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toBe('Category name is required');
    });

    it('should return 409 when category name already exists', async () => {
      (categoryService.createCategory as jest.Mock).mockRejectedValue(
        new Error('Category name already exists')
      );

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ name: 'Food' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('DUPLICATE_CATEGORY');
      expect(response.body.error.message).toBe('Category name already exists');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send({ name: 'New Category' });

      expect(response.status).toBe(401);
      expect(categoryService.createCategory).not.toHaveBeenCalled();
    });

    it('should return 500 on unexpected service error', async () => {
      (categoryService.createCategory as jest.Mock).mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ name: 'New Category' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_ERROR');
    });
  });
});

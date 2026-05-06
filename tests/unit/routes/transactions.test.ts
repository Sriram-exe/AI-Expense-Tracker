import request from 'supertest';
import express from 'express';
import transactionRoutes from '../../../src/routes/transactions';
import transactionService from '../../../src/services/transactionService';
import authService from '../../../src/services/authService';

// Mock the services
jest.mock('../../../src/services/transactionService');
jest.mock('../../../src/services/authService');

const app = express();
app.use(express.json());
app.use('/api/transactions', transactionRoutes);

describe('Transaction Routes', () => {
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

  describe('POST /api/transactions', () => {
    const validTransactionData = {
      amount: 50.00,
      categoryId: 'cat-123',
      date: '2024-01-15',
      description: 'Grocery shopping',
    };

    const mockTransaction = {
      id: 'txn-123',
      userId: mockUserId,
      categoryId: 'cat-123',
      amount: 50.00,
      date: new Date('2024-01-15'),
      description: 'Grocery shopping',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should create a transaction with valid data', async () => {
      (transactionService.createTransaction as jest.Mock).mockResolvedValue(mockTransaction);

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send(validTransactionData);

      expect(response.status).toBe(201);
      expect(response.body.transaction).toMatchObject({
        id: mockTransaction.id,
        userId: mockTransaction.userId,
        categoryId: mockTransaction.categoryId,
        amount: mockTransaction.amount,
        description: mockTransaction.description,
      });
      expect(transactionService.createTransaction).toHaveBeenCalledWith(
        mockUserId,
        validTransactionData
      );
    });

    it('should create a transaction without description', async () => {
      const dataWithoutDescription = {
        amount: 50.00,
        categoryId: 'cat-123',
        date: '2024-01-15',
      };

      (transactionService.createTransaction as jest.Mock).mockResolvedValue({
        ...mockTransaction,
        description: null,
      });

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send(dataWithoutDescription);

      expect(response.status).toBe(201);
      expect(transactionService.createTransaction).toHaveBeenCalledWith(
        mockUserId,
        dataWithoutDescription
      );
    });

    it('should return 400 when amount is missing', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          categoryId: 'cat-123',
          date: '2024-01-15',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(response.body.error.message).toBe('Amount and category are required');
      expect(transactionService.createTransaction).not.toHaveBeenCalled();
    });

    it('should return 400 when categoryId is missing', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          amount: 50.00,
          date: '2024-01-15',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(transactionService.createTransaction).not.toHaveBeenCalled();
    });

    it('should return 400 when date is missing', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          amount: 50.00,
          categoryId: 'cat-123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('MISSING_FIELDS');
      expect(transactionService.createTransaction).not.toHaveBeenCalled();
    });

    it('should return 400 when amount is invalid', async () => {
      (transactionService.createTransaction as jest.Mock).mockRejectedValue(
        new Error('Amount must be a positive number')
      );

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          amount: -10,
          categoryId: 'cat-123',
          date: '2024-01-15',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toContain('Amount');
    });

    it('should return 400 when date format is invalid', async () => {
      (transactionService.createTransaction as jest.Mock).mockRejectedValue(
        new Error('Invalid date format. Use YYYY-MM-DD')
      );

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send({
          amount: 50.00,
          categoryId: 'cat-123',
          date: '15/01/2024',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toContain('date');
    });

    it('should return 404 when category does not exist', async () => {
      (transactionService.createTransaction as jest.Mock).mockRejectedValue(
        new Error('Category not found')
      );

      const response = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .send(validTransactionData);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('CATEGORY_NOT_FOUND');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .post('/api/transactions')
        .send(validTransactionData);

      expect(response.status).toBe(401);
      expect(transactionService.createTransaction).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/transactions', () => {
    const mockTransactions = [
      {
        id: 'txn-1',
        userId: mockUserId,
        categoryId: 'cat-123',
        amount: 50.00,
        date: new Date('2024-01-15'),
        description: 'Grocery shopping',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'txn-2',
        userId: mockUserId,
        categoryId: 'cat-456',
        amount: 30.00,
        date: new Date('2024-01-14'),
        description: 'Coffee',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    it('should retrieve all transactions without filters', async () => {
      (transactionService.getTransactions as jest.Mock).mockResolvedValue(mockTransactions);

      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.transactions).toHaveLength(2);
      expect(response.body.transactions[0]).toMatchObject({
        id: mockTransactions[0].id,
        userId: mockTransactions[0].userId,
        categoryId: mockTransactions[0].categoryId,
        amount: mockTransactions[0].amount,
        description: mockTransactions[0].description,
      });
      expect(transactionService.getTransactions).toHaveBeenCalledWith(mockUserId, {});
    });

    it('should retrieve transactions with date range filter', async () => {
      (transactionService.getTransactions as jest.Mock).mockResolvedValue([mockTransactions[0]]);

      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ startDate: '2024-01-15', endDate: '2024-01-31' });

      expect(response.status).toBe(200);
      expect(transactionService.getTransactions).toHaveBeenCalledWith(mockUserId, {
        startDate: '2024-01-15',
        endDate: '2024-01-31',
      });
    });

    it('should retrieve transactions with category filter', async () => {
      (transactionService.getTransactions as jest.Mock).mockResolvedValue([mockTransactions[0]]);

      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ categoryId: 'cat-123' });

      expect(response.status).toBe(200);
      expect(transactionService.getTransactions).toHaveBeenCalledWith(mockUserId, {
        categoryId: 'cat-123',
      });
    });

    it('should retrieve transactions with search filter', async () => {
      (transactionService.getTransactions as jest.Mock).mockResolvedValue([mockTransactions[0]]);

      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ search: 'grocery' });

      expect(response.status).toBe(200);
      expect(transactionService.getTransactions).toHaveBeenCalledWith(mockUserId, {
        search: 'grocery',
      });
    });

    it('should retrieve transactions with multiple filters', async () => {
      (transactionService.getTransactions as jest.Mock).mockResolvedValue([mockTransactions[0]]);

      const response = await request(app)
        .get('/api/transactions')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({
          startDate: '2024-01-01',
          endDate: '2024-01-31',
          categoryId: 'cat-123',
          search: 'grocery',
        });

      expect(response.status).toBe(200);
      expect(transactionService.getTransactions).toHaveBeenCalledWith(mockUserId, {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        categoryId: 'cat-123',
        search: 'grocery',
      });
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/transactions');

      expect(response.status).toBe(401);
      expect(transactionService.getTransactions).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/transactions/:id', () => {
    const transactionId = 'txn-123';
    const mockUpdatedTransaction = {
      id: transactionId,
      userId: mockUserId,
      categoryId: 'cat-456',
      amount: 75.00,
      date: new Date('2024-01-16'),
      description: 'Updated description',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should update a transaction with all fields', async () => {
      (transactionService.updateTransaction as jest.Mock).mockResolvedValue(mockUpdatedTransaction);

      const updateData = {
        amount: 75.00,
        categoryId: 'cat-456',
        date: '2024-01-16',
        description: 'Updated description',
      };

      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.transaction).toMatchObject({
        id: mockUpdatedTransaction.id,
        userId: mockUpdatedTransaction.userId,
        categoryId: mockUpdatedTransaction.categoryId,
        amount: mockUpdatedTransaction.amount,
        description: mockUpdatedTransaction.description,
      });
      expect(transactionService.updateTransaction).toHaveBeenCalledWith(
        mockUserId,
        transactionId,
        updateData
      );
    });

    it('should update a transaction with partial fields', async () => {
      (transactionService.updateTransaction as jest.Mock).mockResolvedValue(mockUpdatedTransaction);

      const updateData = {
        amount: 75.00,
      };

      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(transactionService.updateTransaction).toHaveBeenCalledWith(
        mockUserId,
        transactionId,
        updateData
      );
    });

    it('should return 400 when amount is invalid', async () => {
      (transactionService.updateTransaction as jest.Mock).mockRejectedValue(
        new Error('Amount must be a positive number')
      );

      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: -10 });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 404 when transaction does not exist', async () => {
      (transactionService.updateTransaction as jest.Mock).mockRejectedValue(
        new Error('Transaction not found')
      );

      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ amount: 75.00 });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('should return 404 when category does not exist', async () => {
      (transactionService.updateTransaction as jest.Mock).mockRejectedValue(
        new Error('Category not found')
      );

      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`)
        .send({ categoryId: 'invalid-cat' });

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('CATEGORY_NOT_FOUND');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .put(`/api/transactions/${transactionId}`)
        .send({ amount: 75.00 });

      expect(response.status).toBe(401);
      expect(transactionService.updateTransaction).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/transactions/:id', () => {
    const transactionId = 'txn-123';

    it('should delete a transaction successfully', async () => {
      (transactionService.deleteTransaction as jest.Mock).mockResolvedValue(undefined);

      const response = await request(app)
        .delete(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ success: true });
      expect(transactionService.deleteTransaction).toHaveBeenCalledWith(
        mockUserId,
        transactionId
      );
    });

    it('should return 404 when transaction does not exist', async () => {
      (transactionService.deleteTransaction as jest.Mock).mockRejectedValue(
        new Error('Transaction not found')
      );

      const response = await request(app)
        .delete(`/api/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('TRANSACTION_NOT_FOUND');
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .delete(`/api/transactions/${transactionId}`);

      expect(response.status).toBe(401);
      expect(transactionService.deleteTransaction).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/transactions/export', () => {
    const mockCsvData = Buffer.from('date,amount,category,description,timestamp\n2024-01-15,50.00,Food,Grocery,2024-01-15T10:00:00Z');
    const mockJsonData = Buffer.from(JSON.stringify([{ id: 'txn-1', amount: 50.00 }]));

    it('should export transactions in CSV format', async () => {
      (transactionService.exportTransactions as jest.Mock).mockResolvedValue(mockCsvData);

      const response = await request(app)
        .get('/api/transactions/export')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ format: 'csv' });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/csv');
      expect(response.headers['content-disposition']).toContain('attachment');
      expect(response.headers['content-disposition']).toContain('.csv');
      expect(transactionService.exportTransactions).toHaveBeenCalledWith(
        mockUserId,
        'csv',
        {}
      );
    });

    it('should export transactions in JSON format', async () => {
      (transactionService.exportTransactions as jest.Mock).mockResolvedValue(mockJsonData);

      const response = await request(app)
        .get('/api/transactions/export')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ format: 'json' });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/json');
      expect(response.headers['content-disposition']).toContain('attachment');
      expect(response.headers['content-disposition']).toContain('.json');
      expect(transactionService.exportTransactions).toHaveBeenCalledWith(
        mockUserId,
        'json',
        {}
      );
    });

    it('should export transactions with date range filter', async () => {
      (transactionService.exportTransactions as jest.Mock).mockResolvedValue(mockCsvData);

      const response = await request(app)
        .get('/api/transactions/export')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({
          format: 'csv',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        });

      expect(response.status).toBe(200);
      expect(transactionService.exportTransactions).toHaveBeenCalledWith(
        mockUserId,
        'csv',
        {
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        }
      );
    });

    it('should return 400 when format is missing', async () => {
      const response = await request(app)
        .get('/api/transactions/export')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_FORMAT');
      expect(transactionService.exportTransactions).not.toHaveBeenCalled();
    });

    it('should return 400 when format is invalid', async () => {
      const response = await request(app)
        .get('/api/transactions/export')
        .set('Authorization', `Bearer ${mockToken}`)
        .query({ format: 'xml' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_FORMAT');
      expect(response.body.error.message).toContain('csv');
      expect(response.body.error.message).toContain('json');
      expect(transactionService.exportTransactions).not.toHaveBeenCalled();
    });

    it('should return 401 when token is missing', async () => {
      const response = await request(app)
        .get('/api/transactions/export')
        .query({ format: 'csv' });

      expect(response.status).toBe(401);
      expect(transactionService.exportTransactions).not.toHaveBeenCalled();
    });
  });
});

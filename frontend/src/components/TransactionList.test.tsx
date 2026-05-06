import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TransactionList from './TransactionList';
import { api } from '../utils/api';

// Mock the API module
vi.mock('../utils/api', () => ({
  api: {
    transactions: {
      list: vi.fn(),
    },
    categories: {
      list: vi.fn(),
    },
  },
}));

describe('TransactionList', () => {
  const mockCategories = [
    { id: 'cat-1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: 'cat-2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: 'cat-3', name: 'Travel', isDefault: true, userId: null, createdAt: '2024-01-01' },
  ];

  const mockTransactions = [
    {
      id: 'txn-1',
      userId: 'user-1',
      categoryId: 'cat-1',
      amount: 50.00,
      date: '2024-01-15',
      description: 'Grocery shopping',
      createdAt: '2024-01-15T10:00:00Z',
      updatedAt: '2024-01-15T10:00:00Z',
    },
    {
      id: 'txn-2',
      userId: 'user-1',
      categoryId: 'cat-2',
      amount: 120.50,
      date: '2024-01-14',
      description: 'New shoes',
      createdAt: '2024-01-14T15:30:00Z',
      updatedAt: '2024-01-14T15:30:00Z',
    },
    {
      id: 'txn-3',
      userId: 'user-1',
      categoryId: 'cat-3',
      amount: 200.00,
      date: '2024-01-10',
      description: null,
      createdAt: '2024-01-10T08:00:00Z',
      updatedAt: '2024-01-10T08:00:00Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.categories.list).mockResolvedValue({ categories: mockCategories });
    vi.mocked(api.transactions.list).mockResolvedValue({ transactions: mockTransactions });
  });

  describe('Initial Rendering', () => {
    it('should display loading state initially', () => {
      render(<TransactionList />);
      expect(screen.getByText('Loading transactions...')).toBeInTheDocument();
    });

    it('should load and display transactions (Requirement 8.1, 8.5)', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Check all transactions are displayed with all fields (Requirement 8.5)
      expect(screen.getByText('$50.00')).toBeInTheDocument();
      expect(screen.getByText('$120.50')).toBeInTheDocument();
      expect(screen.getByText('$200.00')).toBeInTheDocument();

      expect(screen.getByText('Grocery shopping')).toBeInTheDocument();
      expect(screen.getByText('New shoes')).toBeInTheDocument();

      expect(screen.getByText('Food')).toBeInTheDocument();
      expect(screen.getByText('Shopping')).toBeInTheDocument();
      expect(screen.getByText('Travel')).toBeInTheDocument();
    });

    it('should display empty state when no transactions exist', async () => {
      vi.mocked(api.transactions.list).mockResolvedValue({ transactions: [] });

      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText(/No transactions yet/)).toBeInTheDocument();
      });
    });

    it('should display error message when loading fails', async () => {
      vi.mocked(api.transactions.list).mockRejectedValue(new Error('Network error'));

      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });
    });
  });

  describe('Category Filter (Requirement 8.2)', () => {
    it('should filter transactions by category', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Select Food category
      const categorySelect = screen.getByLabelText('Category');
      await user.selectOptions(categorySelect, 'cat-1');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          categoryId: 'cat-1',
        });
      });
    });

    it('should show all categories in filter dropdown', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const categorySelect = screen.getByLabelText('Category');
      expect(categorySelect).toHaveTextContent('All Categories');
      expect(categorySelect).toHaveTextContent('Food');
      expect(categorySelect).toHaveTextContent('Shopping');
      expect(categorySelect).toHaveTextContent('Travel');
    });
  });

  describe('Date Range Filter (Requirement 8.3)', () => {
    it('should filter transactions by start date', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const startDateInput = screen.getByLabelText('Start Date');
      await user.type(startDateInput, '2024-01-12');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          startDate: '2024-01-12',
        });
      });
    });

    it('should filter transactions by end date', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const endDateInput = screen.getByLabelText('End Date');
      await user.type(endDateInput, '2024-01-14');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          endDate: '2024-01-14',
        });
      });
    });

    it('should filter transactions by date range', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const startDateInput = screen.getByLabelText('Start Date');
      const endDateInput = screen.getByLabelText('End Date');

      await user.type(startDateInput, '2024-01-10');
      await user.type(endDateInput, '2024-01-14');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          startDate: '2024-01-10',
          endDate: '2024-01-14',
        });
      });
    });
  });

  describe('Description Search (Requirement 8.4)', () => {
    it('should search transactions by description', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const searchInput = screen.getByLabelText('Search Description');
      await user.type(searchInput, 'grocery');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          search: 'grocery',
        });
      });
    });

    it('should trim search query before sending', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const searchInput = screen.getByLabelText('Search Description');
      await user.type(searchInput, '  shoes  ');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          search: 'shoes',
        });
      });
    });

    it('should not send empty search query', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const searchInput = screen.getByLabelText('Search Description');
      await user.type(searchInput, '   ');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({});
      });
    });
  });

  describe('Combined Filters', () => {
    it('should apply multiple filters simultaneously', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const categorySelect = screen.getByLabelText('Category');
      const startDateInput = screen.getByLabelText('Start Date');
      const searchInput = screen.getByLabelText('Search Description');

      await user.selectOptions(categorySelect, 'cat-1');
      await user.type(startDateInput, '2024-01-01');
      await user.type(searchInput, 'grocery');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({
          categoryId: 'cat-1',
          startDate: '2024-01-01',
          search: 'grocery',
        });
      });
    });

    it('should clear all filters when clear button is clicked', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Apply filters
      const categorySelect = screen.getByLabelText('Category');
      const startDateInput = screen.getByLabelText('Start Date');
      const searchInput = screen.getByLabelText('Search Description');

      await user.selectOptions(categorySelect, 'cat-1');
      await user.type(startDateInput, '2024-01-01');
      await user.type(searchInput, 'grocery');

      // Clear filters
      const clearButton = screen.getByText('Clear All Filters');
      await user.click(clearButton);

      expect(categorySelect).toHaveValue('');
      expect(startDateInput).toHaveValue('');
      expect(searchInput).toHaveValue('');

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledWith({});
      });
    });

    it('should show clear filters button only when filters are active', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // No clear button initially
      expect(screen.queryByText('Clear All Filters')).not.toBeInTheDocument();

      // Apply a filter
      const searchInput = screen.getByLabelText('Search Description');
      await user.type(searchInput, 'test');

      // Clear button should appear
      expect(screen.getByText('Clear All Filters')).toBeInTheDocument();
    });
  });

  describe('Transaction Display (Requirement 8.5)', () => {
    it('should display all transaction fields', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Amount
      expect(screen.getByText('$50.00')).toBeInTheDocument();
      
      // Category
      expect(screen.getByText('Food')).toBeInTheDocument();
      
      // Date (formatted)
      expect(screen.getByText(/Jan 15, 2024/)).toBeInTheDocument();
      
      // Description
      expect(screen.getByText('Grocery shopping')).toBeInTheDocument();
    });

    it('should handle transactions without description', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Transaction with null description should still display
      expect(screen.getByText('$200.00')).toBeInTheDocument();
      expect(screen.getByText('Travel')).toBeInTheDocument();
    });

    it('should format currency correctly', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('$120.50')).toBeInTheDocument();
      });
    });
  });

  describe('Edit Functionality', () => {
    it('should call onEdit when edit button is clicked', async () => {
      const user = userEvent.setup();
      const onEdit = vi.fn();
      render(<TransactionList onEdit={onEdit} />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      const editButtons = screen.getAllByText('Edit');
      await user.click(editButtons[0]);

      expect(onEdit).toHaveBeenCalledWith(mockTransactions[0]);
    });

    it('should not show edit buttons when onEdit is not provided', async () => {
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });
  });

  describe('Refresh Functionality', () => {
    it('should reload transactions when refreshTrigger changes', async () => {
      const { rerender } = render(<TransactionList refreshTrigger={0} />);

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledTimes(1);
      });

      // Change refresh trigger
      rerender(<TransactionList refreshTrigger={1} />);

      await waitFor(() => {
        expect(api.transactions.list).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Empty State with Filters', () => {
    it('should show filtered empty state when no results match filters', async () => {
      const user = userEvent.setup();
      render(<TransactionList />);

      await waitFor(() => {
        expect(screen.getByText('Transactions (3)')).toBeInTheDocument();
      });

      // Apply filter that returns no results
      vi.mocked(api.transactions.list).mockResolvedValue({ transactions: [] });
      
      const searchInput = screen.getByLabelText('Search Description');
      await user.type(searchInput, 'nonexistent');

      await waitFor(() => {
        expect(screen.getByText('No transactions found matching your filters.')).toBeInTheDocument();
      });
    });
  });
});

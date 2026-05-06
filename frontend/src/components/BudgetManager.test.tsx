import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BudgetManager from './BudgetManager';
import { api } from '../utils/api';

// Mock the API module
vi.mock('../utils/api', () => ({
  api: {
    budgets: {
      list: vi.fn(),
      create: vi.fn(),
    },
    categories: {
      list: vi.fn(),
    },
  },
}));

describe('BudgetManager', () => {
  const mockCategories = [
    { id: '1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '3', name: 'Travel', isDefault: true, userId: null, createdAt: '2024-01-01' },
  ];

  const mockBudgets = [
    {
      id: 'b1',
      userId: 'user1',
      categoryId: '1',
      amount: 500,
      period: 'monthly' as const,
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    },
    {
      id: 'b2',
      userId: 'user1',
      categoryId: null,
      amount: 2000,
      period: 'monthly' as const,
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    },
  ];

  const mockSpending = [
    {
      budgetId: 'b1',
      categoryId: '1',
      spent: 450,
      percentage: 90,
      status: 'warning' as const,
    },
    {
      budgetId: 'b2',
      categoryId: null,
      spent: 2100,
      percentage: 105,
      status: 'exceeded' as const,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading State', () => {
    it('should display loading message while fetching data', () => {
      vi.mocked(api.budgets.list).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );
      vi.mocked(api.categories.list).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<BudgetManager />);

      expect(screen.getByText('Loading budgets...')).toBeInTheDocument();
    });
  });

  describe('Budgets Display', () => {
    it('should display current budgets with spending information (Requirements 4.3)', async () => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: mockBudgets,
        spending: mockSpending,
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('Current Budgets')).toBeInTheDocument();
      });

      expect(screen.getByText('Food')).toBeInTheDocument();
      expect(screen.getByText('Overall Monthly Budget')).toBeInTheDocument();
      expect(screen.getByText('$450.00 of $500.00')).toBeInTheDocument();
      expect(screen.getByText('$2100.00 of $2000.00')).toBeInTheDocument();
    });

    it('should display warning indicator for 90% budget usage (Requirement 4.4)', async () => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [mockBudgets[0]],
        spending: [mockSpending[0]],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('Approaching Limit')).toBeInTheDocument();
      });

      expect(screen.getByText("⚠️ You've used 90% or more of this budget")).toBeInTheDocument();
    });

    it('should display alert indicator for exceeded budget (Requirement 4.5)', async () => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [mockBudgets[1]],
        spending: [mockSpending[1]],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('Budget Exceeded')).toBeInTheDocument();
      });

      expect(screen.getByText("🚨 You've exceeded this budget by $100.00")).toBeInTheDocument();
    });

    it('should display message when no budgets exist', async () => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [],
        spending: [],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(
          screen.getByText('No budgets set yet. Create one using the form above.')
        ).toBeInTheDocument();
      });
    });

    it('should handle API error when loading budgets', async () => {
      vi.mocked(api.budgets.list).mockRejectedValue(new Error('Network error'));
      vi.mocked(api.categories.list).mockRejectedValue(new Error('Network error'));

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('Failed to load budgets')).toBeInTheDocument();
      });
    });
  });

  describe('Create Budget Form', () => {
    beforeEach(() => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [],
        spending: [],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });
    });

    it('should render the create budget form (Requirements 4.1, 4.2)', async () => {
      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('Create New Budget')).toBeInTheDocument();
      });

      expect(screen.getByLabelText('Budget Type')).toBeInTheDocument();
      expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create Budget' })).toBeInTheDocument();
    });

    it('should create a category budget successfully (Requirement 4.1)', async () => {
      const user = userEvent.setup();
      const newBudget = {
        id: 'b3',
        userId: 'user1',
        categoryId: '1',
        amount: 300,
        period: 'monthly' as const,
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };

      vi.mocked(api.budgets.create).mockResolvedValue({
        budget: newBudget,
      });

      // Mock the reload after creation
      vi.mocked(api.budgets.list).mockResolvedValueOnce({
        budgets: [],
        spending: [],
      }).mockResolvedValueOnce({
        budgets: [newBudget],
        spending: [],
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Type')).toBeInTheDocument();
      });

      const categorySelect = screen.getByLabelText('Budget Type');
      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.selectOptions(categorySelect, '1');
      await user.type(amountInput, '300');
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.budgets.create).toHaveBeenCalledWith({
          categoryId: '1',
          amount: 300,
          period: 'monthly',
        });
      });
    });

    it('should create an overall monthly budget successfully (Requirement 4.2)', async () => {
      const user = userEvent.setup();
      const newBudget = {
        id: 'b3',
        userId: 'user1',
        categoryId: null,
        amount: 2000,
        period: 'monthly' as const,
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
      };

      vi.mocked(api.budgets.create).mockResolvedValue({
        budget: newBudget,
      });

      vi.mocked(api.budgets.list).mockResolvedValueOnce({
        budgets: [],
        spending: [],
      }).mockResolvedValueOnce({
        budgets: [newBudget],
        spending: [],
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Type')).toBeInTheDocument();
      });

      const categorySelect = screen.getByLabelText('Budget Type');
      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      // Overall budget is the default (empty value)
      expect(categorySelect).toHaveValue('');
      
      await user.type(amountInput, '2000');
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.budgets.create).toHaveBeenCalledWith({
          categoryId: undefined,
          amount: 2000,
          period: 'monthly',
        });
      });
    });

    it('should show validation error for empty amount', async () => {
      const user = userEvent.setup();

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Budget amount is required')).toBeInTheDocument();
      });

      expect(api.budgets.create).not.toHaveBeenCalled();
    });

    it('should show validation error for negative amount', async () => {
      const user = userEvent.setup();

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.type(amountInput, '-100');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Budget amount must be a positive number')).toBeInTheDocument();
      });

      expect(api.budgets.create).not.toHaveBeenCalled();
    });

    it('should show validation error for zero amount', async () => {
      const user = userEvent.setup();

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.type(amountInput, '0');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Budget amount must be a positive number')).toBeInTheDocument();
      });

      expect(api.budgets.create).not.toHaveBeenCalled();
    });

    it('should handle API error when creating budget', async () => {
      const user = userEvent.setup();

      vi.mocked(api.budgets.create).mockRejectedValue(
        new Error('Budget already exists for this category')
      );

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.type(amountInput, '500');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Budget already exists for this category')).toBeInTheDocument();
      });
    });

    it('should disable submit button when creating', async () => {
      const user = userEvent.setup();

      vi.mocked(api.budgets.create).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const amountInput = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.type(amountInput, '500');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled();
      });
    });
  });

  describe('Progress Bar Display', () => {
    it('should display progress bar with correct percentage', async () => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [mockBudgets[0]],
        spending: [mockSpending[0]],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByText('90.0%')).toBeInTheDocument();
      });

      const progressBar = screen.getByRole('progressbar');
      expect(progressBar).toHaveAttribute('aria-valuenow', '90');
      expect(progressBar).toHaveAttribute('aria-valuemin', '0');
      expect(progressBar).toHaveAttribute('aria-valuemax', '100');
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      vi.mocked(api.budgets.list).mockResolvedValue({
        budgets: [],
        spending: [],
      });
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockCategories,
      });
    });

    it('should have proper ARIA attributes for form input', async () => {
      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Budget Amount ($)');

      expect(input).toHaveAttribute('required');
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });

    it('should set aria-invalid when validation fails', async () => {
      const user = userEvent.setup();

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Budget Amount ($)');
      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.click(submitButton);

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAttribute('aria-describedby', 'budget-amount-error');
      });
    });

    it('should have role="alert" for error messages', async () => {
      const user = userEvent.setup();

      render(<BudgetManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Budget Amount ($)')).toBeInTheDocument();
      });

      const submitButton = screen.getByRole('button', { name: 'Create Budget' });

      await user.click(submitButton);

      await waitFor(() => {
        const errorMessage = screen.getByText('Budget amount is required');
        expect(errorMessage).toHaveAttribute('role', 'alert');
      });
    });
  });
});

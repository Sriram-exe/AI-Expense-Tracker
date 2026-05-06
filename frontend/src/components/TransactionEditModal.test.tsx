import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TransactionEditModal from './TransactionEditModal';
import { api, Transaction } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    categories: {
      list: vi.fn(),
    },
    transactions: {
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

describe('TransactionEditModal', () => {
  const mockCategories = [
    { id: 'cat-1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: 'cat-2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
  ];

  const mockTransaction: Transaction = {
    id: 'txn-1',
    userId: 'user-1',
    categoryId: 'cat-1',
    amount: 50.00,
    date: '2024-01-15T00:00:00.000Z',
    description: 'Grocery shopping',
    createdAt: '2024-01-15T10:00:00.000Z',
    updatedAt: '2024-01-15T10:00:00.000Z',
  };

  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.categories.list).mockResolvedValue({ categories: mockCategories });
  });

  it('should not render when isOpen is false', () => {
    const { container } = render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={false}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('should render modal when isOpen is true', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    expect(screen.getByText('Edit Transaction')).toBeInTheDocument();
    expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
  });

  it('should populate form fields with transaction data', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      const amountInput = screen.getByLabelText(/amount/i) as HTMLInputElement;
      const categorySelect = screen.getByLabelText(/category/i) as HTMLSelectElement;
      const dateInput = screen.getByLabelText(/date/i) as HTMLInputElement;
      const descriptionTextarea = screen.getByLabelText(/description/i) as HTMLTextAreaElement;

      expect(amountInput.value).toBe('50');
      expect(categorySelect.value).toBe('cat-1');
      expect(dateInput.value).toBe('2024-01-15');
      expect(descriptionTextarea.value).toBe('Grocery shopping');
    });
  });

  it('should update transaction when form is submitted with changes (Requirement 9.1)', async () => {
    vi.mocked(api.transactions.update).mockResolvedValue({
      transaction: { ...mockTransaction, amount: 75.50 },
    });

    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    });

    // Change amount
    const amountInput = screen.getByLabelText(/amount/i);
    fireEvent.change(amountInput, { target: { value: '75.50' } });

    // Submit form
    const saveButton = screen.getByText('Save Changes');
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(api.transactions.update).toHaveBeenCalledWith('txn-1', {
        amount: 75.50,
      });
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it('should update multiple fields when changed (Requirement 9.1)', async () => {
    vi.mocked(api.transactions.update).mockResolvedValue({
      transaction: mockTransaction,
    });

    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    });

    // Change multiple fields
    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: 'cat-2' } });
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: 'Updated description' } });

    // Submit form
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(api.transactions.update).toHaveBeenCalledWith('txn-1', {
        amount: 100,
        categoryId: 'cat-2',
        description: 'Updated description',
      });
    });
  });

  it('should show validation error for invalid amount', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    });

    // Set invalid amount
    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '-10' } });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(screen.getByText(/amount must be a positive number/i)).toBeInTheDocument();
      expect(api.transactions.update).not.toHaveBeenCalled();
    });
  });

  it('should show delete confirmation dialog when delete button is clicked (Requirement 9.5)', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Delete Transaction')).toBeInTheDocument();
    });

    // Click delete button
    fireEvent.click(screen.getByText('Delete Transaction'));

    // Confirmation dialog should appear
    await waitFor(() => {
      expect(screen.getByText('Confirm Deletion')).toBeInTheDocument();
      expect(screen.getByText(/are you sure you want to delete/i)).toBeInTheDocument();
    });
  });

  it('should delete transaction when confirmed (Requirement 9.3)', async () => {
    vi.mocked(api.transactions.delete).mockResolvedValue({ success: true });

    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Delete Transaction')).toBeInTheDocument();
    });

    // Click delete button
    fireEvent.click(screen.getByText('Delete Transaction'));

    // Confirm deletion
    await waitFor(() => {
      expect(screen.getByText('Confirm Deletion')).toBeInTheDocument();
    });

    const deleteButton = screen.getAllByText('Delete')[0]; // Get the confirm delete button
    fireEvent.click(deleteButton);

    await waitFor(() => {
      expect(api.transactions.delete).toHaveBeenCalledWith('txn-1');
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it('should cancel delete when cancel button is clicked', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Delete Transaction')).toBeInTheDocument();
    });

    // Click delete button
    fireEvent.click(screen.getByText('Delete Transaction'));

    // Cancel deletion
    await waitFor(() => {
      expect(screen.getByText('Confirm Deletion')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Cancel'));

    // Confirmation dialog should disappear
    await waitFor(() => {
      expect(screen.queryByText('Confirm Deletion')).not.toBeInTheDocument();
      expect(api.transactions.delete).not.toHaveBeenCalled();
    });
  });

  it('should close modal when cancel button is clicked', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Edit Transaction')).toBeInTheDocument();
    });

    // Click cancel button
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    expect(mockOnClose).toHaveBeenCalled();
    expect(mockOnSuccess).not.toHaveBeenCalled();
  });

  it('should close modal when backdrop is clicked', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Edit Transaction')).toBeInTheDocument();
    });

    // Click backdrop
    const backdrop = document.querySelector('.bg-gray-500');
    if (backdrop) {
      fireEvent.click(backdrop);
    }

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should handle API errors gracefully', async () => {
    vi.mocked(api.transactions.update).mockRejectedValue(new Error('Network error'));

    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    });

    // Change amount and submit
    fireEvent.change(screen.getByLabelText(/amount/i), { target: { value: '100' } });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument();
      expect(mockOnSuccess).not.toHaveBeenCalled();
      expect(mockOnClose).not.toHaveBeenCalled();
    });
  });

  it('should not make API call if no fields are changed', async () => {
    render(
      <TransactionEditModal
        transaction={mockTransaction}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    });

    // Submit without changes
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() => {
      expect(api.transactions.update).not.toHaveBeenCalled();
      expect(mockOnSuccess).toHaveBeenCalled();
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it('should handle transaction with null description', async () => {
    const transactionWithoutDescription: Transaction = {
      ...mockTransaction,
      description: null,
    };

    render(
      <TransactionEditModal
        transaction={transactionWithoutDescription}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      const descriptionTextarea = screen.getByLabelText(/description/i) as HTMLTextAreaElement;
      expect(descriptionTextarea.value).toBe('');
    });
  });
});

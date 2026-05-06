import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { api, Transaction, Category } from '../utils/api';
import { useDataRefresh } from '../contexts/DataRefreshContext';

interface TransactionEditModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function TransactionEditModal({
  transaction,
  isOpen,
  onClose,
  onSuccess,
}: TransactionEditModalProps) {
  // Get data refresh context
  const { refreshAll } = useDataRefresh();
  
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Load categories on mount
  useEffect(() => {
    loadCategories();
  }, []);

  // Populate form when transaction changes
  useEffect(() => {
    if (transaction) {
      setAmount(transaction.amount.toString());
      setCategoryId(transaction.categoryId);
      setDate(transaction.date.split('T')[0]); // Extract YYYY-MM-DD from ISO string
      setDescription(transaction.description || '');
      setError('');
      setShowDeleteConfirm(false);
    }
  }, [transaction]);

  const loadCategories = async () => {
    try {
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!transaction) return;

    // Validate required fields
    if (!amount || !categoryId || !date) {
      setError('Amount, category, and date are required');
      return;
    }

    // Validate amount is positive
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Amount must be a positive number');
      return;
    }

    try {
      setLoading(true);
      setError('');

      // Build update data (Requirement 9.1)
      const updateData: Partial<{
        amount: number;
        categoryId: string;
        date: string;
        description: string;
      }> = {};

      if (amountNum !== transaction.amount) {
        updateData.amount = amountNum;
      }
      if (categoryId !== transaction.categoryId) {
        updateData.categoryId = categoryId;
      }
      if (date !== transaction.date.split('T')[0]) {
        updateData.date = date;
      }
      if (description !== (transaction.description || '')) {
        updateData.description = description;
      }

      // Only make API call if there are changes
      if (Object.keys(updateData).length > 0) {
        await api.transactions.update(transaction.id, updateData);
        // Refresh all data after successful update (Requirement 9.2)
        refreshAll();
      }

      // Reset form and notify parent
      resetForm();
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to update transaction');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!transaction) return;

    try {
      setLoading(true);
      setError('');

      // Delete transaction (Requirement 9.3)
      await api.transactions.delete(transaction.id);

      // Refresh all data after successful deletion (Requirement 9.4)
      refreshAll();

      // Reset form and notify parent
      resetForm();
      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to delete transaction');
      }
    } finally {
      setLoading(false);
      setShowDeleteConfirm(false);
    }
  };

  const resetForm = () => {
    setAmount('');
    setCategoryId('');
    setDate('');
    setDescription('');
    setError('');
    setShowDeleteConfirm(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAmount(e.target.value);
  };

  const handleCategoryChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setCategoryId(e.target.value);
  };

  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setDate(e.target.value);
  };

  const handleDescriptionChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setDescription(e.target.value);
  };

  const handleDeleteClick = () => {
    // Show confirmation dialog (Requirement 9.5)
    setShowDeleteConfirm(true);
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  if (!isOpen || !transaction) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={handleClose}></div>

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
          {/* Header */}
          <div className="mb-4">
            <h2 id="modal-title" className="text-xl font-semibold text-gray-900">
              Edit Transaction
            </h2>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 rounded-md bg-red-50 p-3" role="alert">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Delete Confirmation Dialog */}
          {showDeleteConfirm && (
            <div className="mb-4 rounded-md bg-yellow-50 p-4 border border-yellow-200">
              <h3 className="text-sm font-medium text-yellow-800 mb-2">
                Confirm Deletion
              </h3>
              <p className="text-sm text-yellow-700 mb-3">
                Are you sure you want to delete this transaction? This action cannot be undone.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleDelete}
                  disabled={loading}
                  className="btn-danger text-sm"
                >
                  {loading ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  onClick={handleCancelDelete}
                  disabled={loading}
                  className="btn-secondary text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Edit Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Amount Field */}
            <div>
              <label htmlFor="edit-amount" className="label">
                Amount *
              </label>
              <input
                id="edit-amount"
                type="number"
                step="1"
                min="0.01"
                value={amount}
                onChange={handleAmountChange}
                required
                disabled={loading}
                className="input-field"
                placeholder="0.00"
              />
            </div>

            {/* Category Field */}
            <div>
              <label htmlFor="edit-category" className="label">
                Category *
              </label>
              <select
                id="edit-category"
                value={categoryId}
                onChange={handleCategoryChange}
                required
                disabled={loading}
                className="input-field"
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Field */}
            <div>
              <label htmlFor="edit-date" className="label">
                Date *
              </label>
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={handleDateChange}
                required
                disabled={loading}
                className="input-field"
              />
            </div>

            {/* Description Field */}
            <div>
              <label htmlFor="edit-description" className="label">
                Description
              </label>
              <textarea
                id="edit-description"
                value={description}
                onChange={handleDescriptionChange}
                disabled={loading}
                className="input-field"
                rows={3}
                placeholder="Optional description..."
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="btn-primary flex-1"
              >
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
            </div>

            {/* Delete Button */}
            {!showDeleteConfirm && (
              <div className="pt-2 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  disabled={loading}
                  className="btn-danger w-full"
                >
                  Delete Transaction
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

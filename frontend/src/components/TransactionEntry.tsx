import { useState, FormEvent, ChangeEvent, useEffect } from 'react';
import { api, Category } from '../utils/api';
import { useDataRefresh } from '../contexts/DataRefreshContext';

interface TransactionEntryProps {
  onSuccess?: () => void;
  loading?: boolean;
}

interface ValidationErrors {
  amount?: string;
  categoryId?: string;
  date?: string;
}

export default function TransactionEntry({ onSuccess, loading = false }: TransactionEntryProps) {
  // Get data refresh context
  const { refreshAll } = useDataRefresh();
  
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(() => {
    // Default to today's date
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [touched, setTouched] = useState({
    amount: false,
    categoryId: false,
    date: false,
  });

  // Load categories on mount
  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoadingCategories(true);
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      setApiError('Failed to load categories');
    } finally {
      setLoadingCategories(false);
    }
  };

  // Amount validation - must be positive number (Requirements 1.2, 1.4)
  const validateAmount = (value: string): string | null => {
    if (!value) {
      return 'Amount is required';
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      return 'Amount must be a valid number';
    }
    if (numValue <= 0) {
      return 'Amount must be a positive number';
    }
    return null;
  };

  // Category validation - required (Requirement 1.2)
  const validateCategory = (value: string): string | null => {
    if (!value) {
      return 'Category is required';
    }
    return null;
  };

  // Date validation - required (Requirement 1.1)
  const validateDate = (value: string): string | null => {
    if (!value) {
      return 'Date is required';
    }
    return null;
  };

  // Validate all fields
  const validateForm = (): boolean => {
    const errors: ValidationErrors = {};

    const amountError = validateAmount(amount);
    if (amountError) {
      errors.amount = amountError;
    }

    const categoryError = validateCategory(categoryId);
    if (categoryError) {
      errors.categoryId = categoryError;
    }

    const dateError = validateDate(date);
    if (dateError) {
      errors.date = dateError;
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle field blur to show validation
  const handleBlur = (field: keyof typeof touched) => {
    setTouched({ ...touched, [field]: true });

    // Validate specific field on blur
    const errors: ValidationErrors = { ...validationErrors };

    if (field === 'amount') {
      const amountError = validateAmount(amount);
      if (amountError) {
        errors.amount = amountError;
      } else {
        delete errors.amount;
      }
    }

    if (field === 'categoryId') {
      const categoryError = validateCategory(categoryId);
      if (categoryError) {
        errors.categoryId = categoryError;
      } else {
        delete errors.categoryId;
      }
    }

    if (field === 'date') {
      const dateError = validateDate(date);
      if (dateError) {
        errors.date = dateError;
      } else {
        delete errors.date;
      }
    }

    setValidationErrors(errors);
  };

  // Handle amount change
  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setAmount(e.target.value);
    if (touched.amount) {
      const amountError = validateAmount(e.target.value);
      setValidationErrors({
        ...validationErrors,
        amount: amountError || undefined,
      });
    }
  };

  // Handle category change
  const handleCategoryChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setCategoryId(e.target.value);
    if (touched.categoryId) {
      const categoryError = validateCategory(e.target.value);
      setValidationErrors({
        ...validationErrors,
        categoryId: categoryError || undefined,
      });
    }
  };

  // Handle date change
  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setDate(e.target.value);
    if (touched.date) {
      const dateError = validateDate(e.target.value);
      setValidationErrors({
        ...validationErrors,
        date: dateError || undefined,
      });
    }
  };

  // Handle description change (optional field - Requirement 1.3)
  const handleDescriptionChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setDescription(e.target.value);
  };

  // Handle form submission
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError('');

    // Mark all fields as touched
    setTouched({
      amount: true,
      categoryId: true,
      date: true,
    });

    // Validate form
    if (!validateForm()) {
      return;
    }

    try {
      setIsSubmitting(true);
      
      // Create transaction (Requirement 1.1)
      await api.transactions.create({
        amount: parseFloat(amount),
        categoryId,
        date,
        description: description.trim() || undefined, // Optional description (Requirement 1.3)
      });

      // Reset form on success
      setAmount('');
      setCategoryId('');
      setDate(new Date().toISOString().split('T')[0]);
      setDescription('');
      setTouched({
        amount: false,
        categoryId: false,
        date: false,
      });
      setValidationErrors({});

      // Refresh all data (transactions, analytics, insights) after successful creation (Requirement 9.2)
      refreshAll();

      // Call success callback
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      // Display error message (Requirement 1.4)
      if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError('Failed to create transaction');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormDisabled = loading || isSubmitting || loadingCategories;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* API Error Message */}
      {apiError && (
        <div className="rounded-md bg-red-50 p-4" role="alert">
          <p className="text-sm text-red-800">{apiError}</p>
        </div>
      )}

      {/* Amount Field - Required, positive number (Requirements 1.2, 1.4) */}
      <div>
        <label htmlFor="amount" className="label">
          Amount
        </label>
        <input
          id="amount"
          name="amount"
          type="number"
          step="1"
          min="0.01"
          required
          value={amount}
          onChange={handleAmountChange}
          onBlur={() => handleBlur('amount')}
          disabled={isFormDisabled}
          className={`input-field ${
            touched.amount && validationErrors.amount
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          placeholder="0.00"
          aria-invalid={touched.amount && !!validationErrors.amount}
          aria-describedby={touched.amount && validationErrors.amount ? 'amount-error' : undefined}
        />
        {touched.amount && validationErrors.amount && (
          <p id="amount-error" className="error-message" role="alert">
            {validationErrors.amount}
          </p>
        )}
      </div>

      {/* Category Field - Required (Requirement 1.2) */}
      <div>
        <label htmlFor="categoryId" className="label">
          Category
        </label>
        <select
          id="categoryId"
          name="categoryId"
          required
          value={categoryId}
          onChange={handleCategoryChange}
          onBlur={() => handleBlur('categoryId')}
          disabled={isFormDisabled}
          className={`input-field ${
            touched.categoryId && validationErrors.categoryId
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          aria-invalid={touched.categoryId && !!validationErrors.categoryId}
          aria-describedby={
            touched.categoryId && validationErrors.categoryId ? 'category-error' : undefined
          }
        >
          <option value="">Select a category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        {touched.categoryId && validationErrors.categoryId && (
          <p id="category-error" className="error-message" role="alert">
            {validationErrors.categoryId}
          </p>
        )}
      </div>

      {/* Date Field - Required (Requirement 1.1) */}
      <div>
        <label htmlFor="date" className="label">
          Date
        </label>
        <input
          id="date"
          name="date"
          type="date"
          required
          value={date}
          onChange={handleDateChange}
          onBlur={() => handleBlur('date')}
          disabled={isFormDisabled}
          className={`input-field ${
            touched.date && validationErrors.date
              ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
              : ''
          }`}
          aria-invalid={touched.date && !!validationErrors.date}
          aria-describedby={touched.date && validationErrors.date ? 'date-error' : undefined}
        />
        {touched.date && validationErrors.date && (
          <p id="date-error" className="error-message" role="alert">
            {validationErrors.date}
          </p>
        )}
      </div>

      {/* Description Field - Optional (Requirement 1.3) */}
      <div>
        <label htmlFor="description" className="label">
          Description (optional)
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          value={description}
          onChange={handleDescriptionChange}
          disabled={isFormDisabled}
          className="input-field resize-none"
          placeholder="Add notes about this transaction..."
        />
      </div>

      {/* Submit Button */}
      <div>
        <button
          type="submit"
          disabled={isFormDisabled}
          className="btn-primary w-full"
        >
          {isSubmitting ? 'Adding Transaction...' : 'Add Transaction'}
        </button>
      </div>
    </form>
  );
}

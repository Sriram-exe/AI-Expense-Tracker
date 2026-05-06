import { useState, useEffect, ChangeEvent } from 'react';
import { api, Transaction, Category } from '../utils/api';
import { useDataRefresh } from '../contexts/DataRefreshContext';
import ExportButton from './ExportButton';

interface TransactionListProps {
  onEdit?: (transaction: Transaction) => void;
}

export default function TransactionList({ onEdit }: TransactionListProps) {
  // Get data refresh context
  const { transactionVersion } = useDataRefresh();
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter states
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Load categories on mount
  useEffect(() => {
    loadCategories();
  }, []);

  // Load transactions when filters change or transaction version changes
  useEffect(() => {
    loadTransactions();
  }, [categoryFilter, startDateFilter, endDateFilter, searchQuery, transactionVersion]);

  const loadCategories = async () => {
    try {
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };

  const loadTransactions = async () => {
    try {
      setLoading(true);
      setError('');

      // Build filters object (Requirements 8.2, 8.3, 8.4)
      const filters: {
        categoryId?: string;
        startDate?: string;
        endDate?: string;
        search?: string;
      } = {};

      if (categoryFilter) {
        filters.categoryId = categoryFilter;
      }
      if (startDateFilter) {
        filters.startDate = startDateFilter;
      }
      if (endDateFilter) {
        filters.endDate = endDateFilter;
      }
      if (searchQuery.trim()) {
        filters.search = searchQuery.trim();
      }

      const response = await api.transactions.list(filters);
      // Transactions are returned in reverse chronological order from API (Requirement 8.1)
      setTransactions(response.transactions);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to load transactions');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryFilterChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setCategoryFilter(e.target.value);
  };

  const handleStartDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setStartDateFilter(e.target.value);
  };

  const handleEndDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    setEndDateFilter(e.target.value);
  };

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const handleClearFilters = () => {
    setCategoryFilter('');
    setStartDateFilter('');
    setEndDateFilter('');
    setSearchQuery('');
  };

  const getCategoryName = (categoryId: string): string => {
    const category = categories.find((c) => c.id === categoryId);
    return category?.name || 'Unknown';
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatAmount = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  const hasActiveFilters = categoryFilter || startDateFilter || endDateFilter || searchQuery;

  return (
    <div className="space-y-6">
      {/* Filters Section */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Filter Transactions</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Category Filter (Requirement 8.2) */}
          <div>
            <label htmlFor="category-filter" className="label">
              Category
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={handleCategoryFilterChange}
              className="input-field"
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date Filter (Requirement 8.3) */}
          <div>
            <label htmlFor="start-date-filter" className="label">
              Start Date
            </label>
            <input
              id="start-date-filter"
              type="date"
              value={startDateFilter}
              onChange={handleStartDateChange}
              className="input-field"
            />
          </div>

          {/* End Date Filter (Requirement 8.3) */}
          <div>
            <label htmlFor="end-date-filter" className="label">
              End Date
            </label>
            <input
              id="end-date-filter"
              type="date"
              value={endDateFilter}
              onChange={handleEndDateChange}
              className="input-field"
            />
          </div>

          {/* Description Search (Requirement 8.4) */}
          <div>
            <label htmlFor="search-filter" className="label">
              Search Description
            </label>
            <input
              id="search-filter"
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search..."
              className="input-field"
            />
          </div>
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <div className="mt-4">
            <button
              onClick={handleClearFilters}
              className="btn-secondary text-sm"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-md bg-red-50 p-4" role="alert">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="card text-center py-8">
          <p className="text-gray-600">Loading transactions...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && transactions.length === 0 && (
        <div className="card text-center py-8">
          <p className="text-gray-600">
            {hasActiveFilters
              ? 'No transactions found matching your filters.'
              : 'No transactions yet. Start by adding your first transaction!'}
          </p>
        </div>
      )}

      {/* Transactions List (Requirements 8.1, 8.5) */}
      {!loading && transactions.length > 0 && (
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">
              Transactions ({transactions.length})
            </h3>
            <ExportButton />
          </div>
          
          <div className="space-y-3">
            {transactions.map((transaction) => (
              <div
                key={transaction.id}
                className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  {/* Left side: Amount and Category */}
                  <div className="flex-1">
                    <div className="flex items-baseline gap-3">
                      <span className="text-xl font-semibold text-gray-900">
                        {formatAmount(transaction.amount)}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                        {getCategoryName(transaction.categoryId)}
                      </span>
                    </div>
                    
                    {/* Date (Requirement 8.5) */}
                    <div className="mt-1 text-sm text-gray-600">
                      {formatDate(transaction.date)}
                    </div>

                    {/* Description (Requirement 8.5) */}
                    {transaction.description && (
                      <div className="mt-2 text-sm text-gray-700">
                        {transaction.description}
                      </div>
                    )}
                  </div>

                  {/* Right side: Edit button */}
                  {onEdit && (
                    <button
                      onClick={() => onEdit(transaction)}
                      className="ml-4 text-primary-600 hover:text-primary-700 text-sm font-medium"
                      aria-label={`Edit transaction of ${formatAmount(transaction.amount)}`}
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

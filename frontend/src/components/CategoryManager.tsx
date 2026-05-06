import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { api, Category } from '../utils/api';

/**
 * CategoryManager Component
 * 
 * Provides a dedicated interface for managing custom categories.
 * Displays the user's custom categories and allows adding new ones.
 * 
 * Requirements: 2.3 - Allow users to create custom categories with unique names
 */
export default function CategoryManager() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      setError('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const validateCategoryName = (name: string): string | null => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      return 'Category name is required';
    }

    // Check for duplicate category names (Requirement 2.3)
    const isDuplicate = categories.some(
      (cat) => cat.name.toLowerCase() === trimmedName.toLowerCase()
    );
    
    if (isDuplicate) {
      return 'A category with this name already exists';
    }

    return null;
  };

  const handleNameChange = (e: ChangeEvent<HTMLInputElement>) => {
    setNewCategoryName(e.target.value);
    if (touched) {
      const validationError = validateCategoryName(e.target.value);
      setError(validationError || '');
    }
  };

  const handleBlur = () => {
    setTouched(true);
    const validationError = validateCategoryName(newCategoryName);
    setError(validationError || '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);

    const validationError = validateCategoryName(newCategoryName);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setIsCreating(true);
      setError('');
      
      const response = await api.categories.create(newCategoryName.trim());
      
      // Add new category to list
      setCategories([...categories, response.category]);
      
      // Reset form
      setNewCategoryName('');
      setTouched(false);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to create category');
      }
    } finally {
      setIsCreating(false);
    }
  };

  // Separate default and custom categories
  const defaultCategories = categories.filter((cat) => cat.isDefault);
  const customCategories = categories.filter((cat) => !cat.isDefault);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <div className="text-gray-600">Loading categories...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Add New Category Form */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Add New Category
        </h2>
        
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="categoryName" className="label">
              Category Name
            </label>
            <input
              id="categoryName"
              name="categoryName"
              type="text"
              required
              value={newCategoryName}
              onChange={handleNameChange}
              onBlur={handleBlur}
              disabled={isCreating}
              className={`input-field ${
                touched && error
                  ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                  : ''
              }`}
              placeholder="Enter category name"
              aria-invalid={touched && !!error}
              aria-describedby={touched && error ? 'category-name-error' : undefined}
            />
            {touched && error && (
              <p id="category-name-error" className="error-message" role="alert">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isCreating || !newCategoryName.trim()}
            className="btn-primary w-full"
          >
            {isCreating ? 'Creating...' : 'Create Category'}
          </button>
        </form>
      </div>

      {/* Categories List */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Your Categories
        </h2>

        {/* Default Categories */}
        {defaultCategories.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              Default Categories
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {defaultCategories.map((category) => (
                <div
                  key={category.id}
                  className="px-3 py-2 bg-gray-100 rounded-lg text-sm text-gray-700"
                >
                  {category.name}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Custom Categories */}
        <div>
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            Custom Categories
          </h3>
          {customCategories.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {customCategories.map((category) => (
                <div
                  key={category.id}
                  className="px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900"
                >
                  {category.name}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500 italic">
              No custom categories yet. Create one using the form above.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, ChangeEvent } from 'react';
import { api, Category } from '../utils/api';

interface CategorySelectorProps {
  value: string;
  onChange: (categoryId: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: string;
  touched?: boolean;
  required?: boolean;
}

export default function CategorySelector({
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
  touched = false,
  required = false,
}: CategorySelectorProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState('');

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      setLoading(true);
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      setCategoryError('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const selectedValue = e.target.value;
    
    if (selectedValue === '__create_new__') {
      setShowNewCategoryInput(true);
      setNewCategoryName('');
    } else {
      onChange(selectedValue);
    }
  };

  const handleCreateCategory = async () => {
    const trimmedName = newCategoryName.trim();
    
    if (!trimmedName) {
      setCategoryError('Category name is required');
      return;
    }

    // Check for duplicate category names (Requirement 2.3)
    const isDuplicate = categories.some(
      (cat) => cat.name.toLowerCase() === trimmedName.toLowerCase()
    );
    
    if (isDuplicate) {
      setCategoryError('A category with this name already exists');
      return;
    }

    try {
      setCreatingCategory(true);
      setCategoryError('');
      
      const response = await api.categories.create(trimmedName);
      
      // Add new category to list
      const newCategory = response.category;
      setCategories([...categories, newCategory]);
      
      // Select the newly created category
      onChange(newCategory.id);
      
      // Reset form
      setShowNewCategoryInput(false);
      setNewCategoryName('');
    } catch (err) {
      if (err instanceof Error) {
        setCategoryError(err.message);
      } else {
        setCategoryError('Failed to create category');
      }
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleCancelCreate = () => {
    setShowNewCategoryInput(false);
    setNewCategoryName('');
    setCategoryError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCreateCategory();
    } else if (e.key === 'Escape') {
      handleCancelCreate();
    }
  };

  // Separate default and custom categories (Requirements 2.1, 2.3)
  const defaultCategories = categories.filter((cat) => cat.isDefault);
  const customCategories = categories.filter((cat) => !cat.isDefault);

  return (
    <div>
      {!showNewCategoryInput ? (
        <>
          <select
            value={value}
            onChange={handleSelectChange}
            onBlur={onBlur}
            disabled={disabled || loading}
            required={required}
            className={`input-field ${
              touched && error
                ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                : ''
            }`}
            aria-invalid={touched && !!error}
            aria-describedby={touched && error ? 'category-error' : undefined}
          >
            <option value="">Select a category</option>
            
            {/* Default Categories (Requirement 2.1) */}
            {defaultCategories.length > 0 && (
              <optgroup label="Default Categories">
                {defaultCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </optgroup>
            )}
            
            {/* Custom Categories (Requirement 2.3) */}
            {customCategories.length > 0 && (
              <optgroup label="Custom Categories">
                {customCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </optgroup>
            )}
            
            {/* Create New Category Option (Requirement 2.3) */}
            <option value="__create_new__">+ Create New Category</option>
          </select>
          
          {touched && error && (
            <p id="category-error" className="error-message" role="alert">
              {error}
            </p>
          )}
        </>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter category name"
              disabled={creatingCategory}
              className="input-field flex-1"
              autoFocus
              aria-label="New category name"
            />
            <button
              type="button"
              onClick={handleCreateCategory}
              disabled={creatingCategory || !newCategoryName.trim()}
              className="btn-primary px-3 py-2"
              aria-label="Create category"
            >
              {creatingCategory ? 'Creating...' : 'Create'}
            </button>
            <button
              type="button"
              onClick={handleCancelCreate}
              disabled={creatingCategory}
              className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              aria-label="Cancel"
            >
              Cancel
            </button>
          </div>
          
          {categoryError && (
            <p className="error-message" role="alert">
              {categoryError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

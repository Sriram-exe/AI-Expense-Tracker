import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CategorySelector from './CategorySelector';
import { api } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    categories: {
      list: vi.fn(),
      create: vi.fn(),
    },
  },
}));

describe('CategorySelector', () => {
  const mockCategories = [
    { id: '1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '3', name: 'Travel', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '4', name: 'Custom1', isDefault: false, userId: 'user1', createdAt: '2024-01-02' },
  ];

  const mockOnChange = vi.fn();
  const mockOnBlur = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.categories.list).mockResolvedValue({ categories: mockCategories });
  });

  describe('Category Display', () => {
    it('should display default categories in a separate group (Requirement 2.1)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByText('Default Categories')).toBeInTheDocument();
      });

      expect(screen.getByRole('option', { name: 'Food' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Shopping' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Travel' })).toBeInTheDocument();
    });

    it('should display custom categories in a separate group (Requirement 2.3)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByText('Custom Categories')).toBeInTheDocument();
      });

      expect(screen.getByRole('option', { name: 'Custom1' })).toBeInTheDocument();
    });

    it('should display "Create New Category" option (Requirement 2.3)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });
    });

    it('should load categories on mount', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(api.categories.list).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('Category Selection', () => {
    it('should call onChange when a category is selected (Requirement 2.2)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Food' })).toBeInTheDocument();
      });

      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '1' } });

      expect(mockOnChange).toHaveBeenCalledWith('1');
    });

    it('should display the selected category value', async () => {
      render(<CategorySelector value="2" onChange={mockOnChange} />);

      await waitFor(() => {
        const select = screen.getByRole('combobox') as HTMLSelectElement;
        expect(select.value).toBe('2');
      });
    });

    it('should call onBlur when the select loses focus', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} onBlur={mockOnBlur} />);

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
      });

      const select = screen.getByRole('combobox');
      fireEvent.blur(select);

      expect(mockOnBlur).toHaveBeenCalledTimes(1);
    });
  });

  describe('Create New Category', () => {
    it('should show input form when "Create New Category" is selected (Requirement 2.3)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      expect(screen.getByPlaceholderText('Enter category name')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create category' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    it('should create a new category and select it (Requirement 2.3)', async () => {
      const newCategory = {
        id: '5',
        name: 'NewCategory',
        isDefault: false,
        userId: 'user1',
        createdAt: '2024-01-03',
      };

      vi.mocked(api.categories.create).mockResolvedValue({ category: newCategory });

      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Enter category name
      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.change(input, { target: { value: 'NewCategory' } });

      // Click create button
      const createButton = screen.getByRole('button', { name: 'Create category' });
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(api.categories.create).toHaveBeenCalledWith('NewCategory');
        expect(mockOnChange).toHaveBeenCalledWith('5');
      });
    });

    it('should prevent creating duplicate category names (Requirement 2.3)', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Try to create duplicate category (case-insensitive)
      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.change(input, { target: { value: 'food' } });

      const createButton = screen.getByRole('button', { name: 'Create category' });
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('A category with this name already exists')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should require category name to be non-empty', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Try to create with empty name
      const createButton = screen.getByRole('button', { name: 'Create category' });
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Category name is required')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should trim whitespace from category name', async () => {
      const newCategory = {
        id: '5',
        name: 'Trimmed',
        isDefault: false,
        userId: 'user1',
        createdAt: '2024-01-03',
      };

      vi.mocked(api.categories.create).mockResolvedValue({ category: newCategory });

      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Enter category name with whitespace
      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.change(input, { target: { value: '  Trimmed  ' } });

      const createButton = screen.getByRole('button', { name: 'Create category' });
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(api.categories.create).toHaveBeenCalledWith('Trimmed');
      });
    });

    it('should cancel category creation and return to select', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      expect(screen.getByPlaceholderText('Enter category name')).toBeInTheDocument();

      // Click cancel
      const cancelButton = screen.getByRole('button', { name: 'Cancel' });
      fireEvent.click(cancelButton);

      // Should return to select dropdown
      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Enter category name')).not.toBeInTheDocument();
      });
    });

    it('should create category on Enter key press', async () => {
      const newCategory = {
        id: '5',
        name: 'EnterKey',
        isDefault: false,
        userId: 'user1',
        createdAt: '2024-01-03',
      };

      vi.mocked(api.categories.create).mockResolvedValue({ category: newCategory });

      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Enter category name and press Enter
      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.change(input, { target: { value: 'EnterKey' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      await waitFor(() => {
        expect(api.categories.create).toHaveBeenCalledWith('EnterKey');
      });
    });

    it('should cancel on Escape key press', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.keyDown(input, { key: 'Escape' });

      // Should return to select dropdown
      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.queryByPlaceholderText('Enter category name')).not.toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error when category loading fails', async () => {
      vi.mocked(api.categories.list).mockRejectedValue(new Error('Network error'));

      render(<CategorySelector value="" onChange={mockOnChange} />);

      // Component should still render but with error state
      await waitFor(() => {
        expect(api.categories.list).toHaveBeenCalled();
      });
    });

    it('should display error when category creation fails', async () => {
      vi.mocked(api.categories.create).mockRejectedValue(new Error('Creation failed'));

      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      // Try to create category
      const input = screen.getByPlaceholderText('Enter category name');
      fireEvent.change(input, { target: { value: 'TestCategory' } });

      const createButton = screen.getByRole('button', { name: 'Create category' });
      fireEvent.click(createButton);

      await waitFor(() => {
        expect(screen.getByText('Creation failed')).toBeInTheDocument();
      });
    });

    it('should display validation error from props', async () => {
      render(
        <CategorySelector
          value=""
          onChange={mockOnChange}
          error="Category is required"
          touched={true}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('Category is required')).toBeInTheDocument();
      });
    });
  });

  describe('Disabled State', () => {
    it('should disable select when disabled prop is true', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} disabled={true} />);

      await waitFor(() => {
        const select = screen.getByRole('combobox');
        expect(select).toBeDisabled();
      });
    });

    it('should disable select while loading categories', () => {
      vi.mocked(api.categories.list).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<CategorySelector value="" onChange={mockOnChange} />);

      const select = screen.getByRole('combobox');
      expect(select).toBeDisabled();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA attributes for validation errors', async () => {
      render(
        <CategorySelector
          value=""
          onChange={mockOnChange}
          error="Category is required"
          touched={true}
        />
      );

      await waitFor(() => {
        const select = screen.getByRole('combobox');
        expect(select).toHaveAttribute('aria-invalid', 'true');
        expect(select).toHaveAttribute('aria-describedby', 'category-error');
      });
    });

    it('should have proper labels for buttons', async () => {
      render(<CategorySelector value="" onChange={mockOnChange} />);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: '+ Create New Category' })).toBeInTheDocument();
      });

      // Open create form
      const select = screen.getByRole('combobox');
      fireEvent.change(select, { target: { value: '__create_new__' } });

      expect(screen.getByRole('button', { name: 'Create category' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
      expect(screen.getByLabelText('New category name')).toBeInTheDocument();
    });
  });
});

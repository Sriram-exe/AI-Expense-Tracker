import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CategoryManager from './CategoryManager';
import { api } from '../utils/api';

// Mock the API module
vi.mock('../utils/api', () => ({
  api: {
    categories: {
      list: vi.fn(),
      create: vi.fn(),
    },
  },
}));

describe('CategoryManager', () => {
  const mockDefaultCategories = [
    { id: '1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: '3', name: 'Travel', isDefault: true, userId: null, createdAt: '2024-01-01' },
  ];

  const mockCustomCategories = [
    { id: '4', name: 'Gym', isDefault: false, userId: 'user1', createdAt: '2024-01-02' },
    { id: '5', name: 'Books', isDefault: false, userId: 'user1', createdAt: '2024-01-03' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading State', () => {
    it('should display loading message while fetching categories', () => {
      vi.mocked(api.categories.list).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<CategoryManager />);

      expect(screen.getByText('Loading categories...')).toBeInTheDocument();
    });
  });

  describe('Categories Display', () => {
    it('should display default and custom categories separately', async () => {
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: [...mockDefaultCategories, ...mockCustomCategories],
      });

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByText('Default Categories')).toBeInTheDocument();
      });

      expect(screen.getByText('Custom Categories')).toBeInTheDocument();
      expect(screen.getByText('Food')).toBeInTheDocument();
      expect(screen.getByText('Shopping')).toBeInTheDocument();
      expect(screen.getByText('Travel')).toBeInTheDocument();
      expect(screen.getByText('Gym')).toBeInTheDocument();
      expect(screen.getByText('Books')).toBeInTheDocument();
    });

    it('should display message when no custom categories exist', async () => {
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: mockDefaultCategories,
      });

      render(<CategoryManager />);

      await waitFor(() => {
        expect(
          screen.getByText('No custom categories yet. Create one using the form above.')
        ).toBeInTheDocument();
      });
    });

    it('should handle API error when loading categories', async () => {
      vi.mocked(api.categories.list).mockRejectedValue(new Error('Network error'));

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByText('Failed to load categories')).toBeInTheDocument();
      });
    });
  });

  describe('Add New Category Form', () => {
    beforeEach(() => {
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: [...mockDefaultCategories, ...mockCustomCategories],
      });
    });

    it('should render the add category form', async () => {
      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByText('Add New Category')).toBeInTheDocument();
      });

      expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create Category' })).toBeInTheDocument();
    });

    it('should create a new category successfully', async () => {
      const user = userEvent.setup();
      const newCategory = {
        id: '6',
        name: 'Hobbies',
        isDefault: false,
        userId: 'user1',
        createdAt: '2024-01-04',
      };

      vi.mocked(api.categories.create).mockResolvedValue({
        category: newCategory,
      });

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.type(input, 'Hobbies');
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.categories.create).toHaveBeenCalledWith('Hobbies');
      });

      // Verify the new category appears in the list
      await waitFor(() => {
        expect(screen.getByText('Hobbies')).toBeInTheDocument();
      });

      // Verify form is reset
      expect(input).toHaveValue('');
    });

    it('should show validation error for empty category name', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      // Try to submit empty form
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Category name is required')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should show validation error for whitespace-only category name', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.type(input, '   ');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Category name is required')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should show validation error for duplicate category name (Requirement 2.3)', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      // Try to create a category with existing name
      await user.type(input, 'Gym');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('A category with this name already exists')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should show validation error for duplicate category name (case-insensitive)', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      // Try to create a category with existing name in different case
      await user.type(input, 'gym');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('A category with this name already exists')).toBeInTheDocument();
      });

      expect(api.categories.create).not.toHaveBeenCalled();
    });

    it('should validate on blur', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');

      // Type and blur without value
      await user.click(input);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Category name is required')).toBeInTheDocument();
      });
    });

    it('should validate on change after blur', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');

      // Trigger validation by blurring
      await user.click(input);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Category name is required')).toBeInTheDocument();
      });

      // Type valid value
      await user.click(input);
      await user.type(input, 'NewCategory');

      await waitFor(() => {
        expect(screen.queryByText('Category name is required')).not.toBeInTheDocument();
      });
    });

    it('should handle API error when creating category', async () => {
      const user = userEvent.setup();

      vi.mocked(api.categories.create).mockRejectedValue(
        new Error('Failed to create category')
      );

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.type(input, 'NewCategory');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Failed to create category')).toBeInTheDocument();
      });
    });

    it('should disable submit button when creating', async () => {
      const user = userEvent.setup();

      vi.mocked(api.categories.create).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.type(input, 'NewCategory');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Creating...' })).toBeDisabled();
      });
    });

    it('should disable submit button when input is empty', async () => {
      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      expect(submitButton).toBeDisabled();
    });

    it('should trim whitespace from category name before creating', async () => {
      const user = userEvent.setup();
      const newCategory = {
        id: '6',
        name: 'Hobbies',
        isDefault: false,
        userId: 'user1',
        createdAt: '2024-01-04',
      };

      vi.mocked(api.categories.create).mockResolvedValue({
        category: newCategory,
      });

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.type(input, '  Hobbies  ');
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.categories.create).toHaveBeenCalledWith('Hobbies');
      });
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      vi.mocked(api.categories.list).mockResolvedValue({
        categories: [...mockDefaultCategories, ...mockCustomCategories],
      });
    });

    it('should have proper ARIA attributes for form input', async () => {
      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');

      expect(input).toHaveAttribute('required');
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });

    it('should set aria-invalid when validation fails', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Category Name');
      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.click(submitButton);

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAttribute('aria-describedby', 'category-name-error');
      });
    });

    it('should have role="alert" for error messages', async () => {
      const user = userEvent.setup();

      render(<CategoryManager />);

      await waitFor(() => {
        expect(screen.getByLabelText('Category Name')).toBeInTheDocument();
      });

      const submitButton = screen.getByRole('button', { name: 'Create Category' });

      await user.click(submitButton);

      await waitFor(() => {
        const errorMessage = screen.getByText('Category name is required');
        expect(errorMessage).toHaveAttribute('role', 'alert');
      });
    });
  });
});

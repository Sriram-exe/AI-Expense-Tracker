import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import IncomeSettings from './IncomeSettings';
import { api } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    user: {
      getProfile: vi.fn(),
      updateIncome: vi.fn(),
    },
  },
}));

describe('IncomeSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading and Display', () => {
    it('should display loading state initially', () => {
      vi.mocked(api.user.getProfile).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<IncomeSettings />);
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    it('should display current income after loading', async () => {
      vi.mocked(api.user.getProfile).mockResolvedValue({
        user: {
          id: 'user-1',
          email: 'test@example.com',
          monthlyIncome: 5000,
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      });

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });
    });

    it('should display error when profile loading fails', async () => {
      vi.mocked(api.user.getProfile).mockRejectedValue(new Error('Network error'));

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('Failed to load user profile')).toBeInTheDocument();
      });
    });
  });

  describe('Form Validation', () => {
    beforeEach(async () => {
      vi.mocked(api.user.getProfile).mockResolvedValue({
        user: {
          id: 'user-1',
          email: 'test@example.com',
          monthlyIncome: 5000,
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      });
    });

    it('should show validation error for empty income', async () => {
      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '' } });
      fireEvent.blur(input);

      await waitFor(() => {
        expect(screen.getByText('Monthly income is required')).toBeInTheDocument();
      });
    });

    it('should show validation error for negative income', async () => {
      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '-100' } });
      fireEvent.blur(input);

      await waitFor(() => {
        expect(screen.getByText('Monthly income cannot be negative')).toBeInTheDocument();
      });
    });

    it('should show validation error for non-numeric income', async () => {
      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: 'abc' } });
      fireEvent.blur(input);

      await waitFor(() => {
        expect(screen.getByText('Monthly income must be a valid number')).toBeInTheDocument();
      });
    });

    it('should accept zero as valid income', async () => {
      vi.mocked(api.user.updateIncome).mockResolvedValue({ success: true });

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '0' } });

      const submitButton = screen.getByRole('button', { name: /update income/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(api.user.updateIncome).toHaveBeenCalledWith(0);
      });
    });
  });

  describe('Form Submission', () => {
    beforeEach(async () => {
      vi.mocked(api.user.getProfile).mockResolvedValue({
        user: {
          id: 'user-1',
          email: 'test@example.com',
          monthlyIncome: 5000,
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      });
    });

    it('should successfully update income', async () => {
      vi.mocked(api.user.updateIncome).mockResolvedValue({ success: true });

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '6000' } });

      const submitButton = screen.getByRole('button', { name: /update income/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(api.user.updateIncome).toHaveBeenCalledWith(6000);
        expect(screen.getByText('Monthly income updated successfully!')).toBeInTheDocument();
        expect(screen.getByText('$6000.00')).toBeInTheDocument();
      });
    });

    it('should display error when update fails', async () => {
      vi.mocked(api.user.updateIncome).mockRejectedValue(new Error('Update failed'));

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '6000' } });

      const submitButton = screen.getByRole('button', { name: /update income/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Update failed')).toBeInTheDocument();
      });
    });

    it('should disable form during submission', async () => {
      vi.mocked(api.user.updateIncome).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ success: true }), 100))
      );

      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '6000' } });

      const submitButton = screen.getByRole('button', { name: /update income/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /updating/i })).toBeDisabled();
      });
    });

    it('should call onSuccess callback after successful update', async () => {
      vi.mocked(api.user.updateIncome).mockResolvedValue({ success: true });
      const onSuccess = vi.fn();

      render(<IncomeSettings onSuccess={onSuccess} />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '6000' } });

      const submitButton = screen.getByRole('button', { name: /update income/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled();
      });
    });
  });

  describe('Accessibility', () => {
    beforeEach(async () => {
      vi.mocked(api.user.getProfile).mockResolvedValue({
        user: {
          id: 'user-1',
          email: 'test@example.com',
          monthlyIncome: 5000,
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z',
        },
      });
    });

    it('should have proper ARIA attributes for invalid input', async () => {
      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '-100' } });
      fireEvent.blur(input);

      await waitFor(() => {
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAttribute('aria-describedby', 'monthlyIncome-error');
      });
    });

    it('should have proper role for error messages', async () => {
      render(<IncomeSettings />);

      await waitFor(() => {
        expect(screen.getByText('$5000.00')).toBeInTheDocument();
      });

      const input = screen.getByLabelText('Update Monthly Income');
      fireEvent.change(input, { target: { value: '' } });
      fireEvent.blur(input);

      await waitFor(() => {
        const errorMessage = screen.getByText('Monthly income is required');
        expect(errorMessage).toHaveAttribute('role', 'alert');
      });
    });
  });
});

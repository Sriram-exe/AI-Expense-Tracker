import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SavingsGoalTracker from './SavingsGoalTracker';
import { api } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    savingsGoals: {
      create: vi.fn(),
      list: vi.fn(),
    },
  },
}));

describe('SavingsGoalTracker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default mock implementation
    (api.savingsGoals.list as any).mockResolvedValue({
      goals: [],
      progress: [],
    });
  });

  describe('Form Rendering', () => {
    it('should render the create goal form', () => {
      render(<SavingsGoalTracker />);
      
      expect(screen.getByLabelText(/goal name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/target amount/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/deadline/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create goal/i })).toBeInTheDocument();
    });

    it('should load and display existing goals', async () => {
      const mockGoals = [
        {
          id: '1',
          userId: 'user1',
          name: 'Emergency Fund',
          targetAmount: 10000,
          deadline: '2024-12-31',
          createdAt: '2024-01-01',
          updatedAt: '2024-01-01',
        },
      ];
      
      const mockProgress = [
        {
          goalId: '1',
          currentSavings: 5000,
          requiredMonthlySavings: 500,
          progressPercentage: 50,
        },
      ];

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: mockGoals,
        progress: mockProgress,
      });

      render(<SavingsGoalTracker />);

      await waitFor(() => {
        expect(screen.getByText('Emergency Fund')).toBeInTheDocument();
      });

      expect(screen.getByText(/\$10000\.00/)).toBeInTheDocument();
      expect(screen.getByText(/50\.0%/)).toBeInTheDocument();
      expect(screen.getByText(/\$5000\.00/)).toBeInTheDocument();
      expect(screen.getByText(/\$500\.00/)).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('should show error when name is empty', async () => {
      render(<SavingsGoalTracker />);
      
      const nameInput = screen.getByLabelText(/goal name/i);
      fireEvent.blur(nameInput);

      await waitFor(() => {
        expect(screen.getByText(/goal name is required/i)).toBeInTheDocument();
      });
    });

    it('should show error when target amount is invalid', async () => {
      render(<SavingsGoalTracker />);
      
      const amountInput = screen.getByLabelText(/target amount/i);
      fireEvent.change(amountInput, { target: { value: '-100' } });
      fireEvent.blur(amountInput);

      await waitFor(() => {
        expect(screen.getByText(/target amount must be positive/i)).toBeInTheDocument();
      });
    });

    it('should show error when deadline is in the past', async () => {
      render(<SavingsGoalTracker />);
      
      const deadlineInput = screen.getByLabelText(/deadline/i);
      const pastDate = '2020-01-01';
      fireEvent.change(deadlineInput, { target: { value: pastDate } });
      fireEvent.blur(deadlineInput);

      await waitFor(() => {
        expect(screen.getByText(/deadline must be in the future/i)).toBeInTheDocument();
      });
    });

    it('should not submit form with validation errors', async () => {
      render(<SavingsGoalTracker />);
      
      const submitButton = screen.getByRole('button', { name: /create goal/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(api.savingsGoals.create).not.toHaveBeenCalled();
      });
    });
  });

  describe('Form Submission', () => {
    it('should create a savings goal with valid data', async () => {
      (api.savingsGoals.create as any).mockResolvedValue({
        goal: {
          id: '1',
          name: 'Vacation',
          targetAmount: 5000,
          deadline: '2024-12-31',
        },
      });

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: [],
        progress: [],
      });

      render(<SavingsGoalTracker />);

      const nameInput = screen.getByLabelText(/goal name/i);
      const amountInput = screen.getByLabelText(/target amount/i);
      const deadlineInput = screen.getByLabelText(/deadline/i);
      const submitButton = screen.getByRole('button', { name: /create goal/i });

      fireEvent.change(nameInput, { target: { value: 'Vacation' } });
      fireEvent.change(amountInput, { target: { value: '5000' } });
      fireEvent.change(deadlineInput, { target: { value: '2024-12-31' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(api.savingsGoals.create).toHaveBeenCalledWith({
          name: 'Vacation',
          targetAmount: 5000,
          deadline: '2024-12-31',
        });
      });
    });

    it('should reset form after successful submission', async () => {
      (api.savingsGoals.create as any).mockResolvedValue({
        goal: { id: '1', name: 'Test', targetAmount: 1000, deadline: '2024-12-31' },
      });

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: [],
        progress: [],
      });

      render(<SavingsGoalTracker />);

      const nameInput = screen.getByLabelText(/goal name/i) as HTMLInputElement;
      const amountInput = screen.getByLabelText(/target amount/i) as HTMLInputElement;
      const deadlineInput = screen.getByLabelText(/deadline/i) as HTMLInputElement;
      const submitButton = screen.getByRole('button', { name: /create goal/i });

      fireEvent.change(nameInput, { target: { value: 'Test Goal' } });
      fireEvent.change(amountInput, { target: { value: '1000' } });
      fireEvent.change(deadlineInput, { target: { value: '2024-12-31' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(nameInput.value).toBe('');
        expect(amountInput.value).toBe('');
        expect(deadlineInput.value).toBe('');
      });
    });

    it('should display error message on API failure', async () => {
      (api.savingsGoals.create as any).mockRejectedValue(new Error('Failed to create goal'));

      render(<SavingsGoalTracker />);

      const nameInput = screen.getByLabelText(/goal name/i);
      const amountInput = screen.getByLabelText(/target amount/i);
      const deadlineInput = screen.getByLabelText(/deadline/i);
      const submitButton = screen.getByRole('button', { name: /create goal/i });

      fireEvent.change(nameInput, { target: { value: 'Test' } });
      fireEvent.change(amountInput, { target: { value: '1000' } });
      fireEvent.change(deadlineInput, { target: { value: '2024-12-31' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/failed to create goal/i)).toBeInTheDocument();
      });
    });

    it('should call onSuccess callback after successful submission', async () => {
      const onSuccess = vi.fn();
      
      (api.savingsGoals.create as any).mockResolvedValue({
        goal: { id: '1', name: 'Test', targetAmount: 1000, deadline: '2024-12-31' },
      });

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: [],
        progress: [],
      });

      render(<SavingsGoalTracker onSuccess={onSuccess} />);

      const nameInput = screen.getByLabelText(/goal name/i);
      const amountInput = screen.getByLabelText(/target amount/i);
      const deadlineInput = screen.getByLabelText(/deadline/i);
      const submitButton = screen.getByRole('button', { name: /create goal/i });

      fireEvent.change(nameInput, { target: { value: 'Test' } });
      fireEvent.change(amountInput, { target: { value: '1000' } });
      fireEvent.change(deadlineInput, { target: { value: '2024-12-31' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled();
      });
    });
  });

  describe('Progress Display', () => {
    it('should display progress bar with correct percentage', async () => {
      const mockGoals = [
        {
          id: '1',
          userId: 'user1',
          name: 'Test Goal',
          targetAmount: 1000,
          deadline: '2024-12-31',
          createdAt: '2024-01-01',
          updatedAt: '2024-01-01',
        },
      ];
      
      const mockProgress = [
        {
          goalId: '1',
          currentSavings: 750,
          requiredMonthlySavings: 100,
          progressPercentage: 75,
        },
      ];

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: mockGoals,
        progress: mockProgress,
      });

      render(<SavingsGoalTracker />);

      await waitFor(() => {
        const progressBar = screen.getByRole('progressbar');
        expect(progressBar).toHaveAttribute('aria-valuenow', '75');
      });
    });

    it('should show success message when goal is reached', async () => {
      const mockGoals = [
        {
          id: '1',
          userId: 'user1',
          name: 'Completed Goal',
          targetAmount: 1000,
          deadline: '2024-12-31',
          createdAt: '2024-01-01',
          updatedAt: '2024-01-01',
        },
      ];
      
      const mockProgress = [
        {
          goalId: '1',
          currentSavings: 1000,
          requiredMonthlySavings: 0,
          progressPercentage: 100,
        },
      ];

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: mockGoals,
        progress: mockProgress,
      });

      render(<SavingsGoalTracker />);

      await waitFor(() => {
        expect(screen.getByText(/congratulations! you've reached your goal!/i)).toBeInTheDocument();
      });
    });

    it('should show warning when behind on savings', async () => {
      const mockGoals = [
        {
          id: '1',
          userId: 'user1',
          name: 'Behind Goal',
          targetAmount: 1000,
          deadline: '2024-12-31',
          createdAt: '2024-01-01',
          updatedAt: '2024-01-01',
        },
      ];
      
      const mockProgress = [
        {
          goalId: '1',
          currentSavings: 100,
          requiredMonthlySavings: 500,
          progressPercentage: 10,
        },
      ];

      (api.savingsGoals.list as any).mockResolvedValue({
        goals: mockGoals,
        progress: mockProgress,
      });

      render(<SavingsGoalTracker />);

      await waitFor(() => {
        expect(screen.getByText(/you need to save more to reach your goal on time/i)).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('should show empty state when no goals exist', async () => {
      (api.savingsGoals.list as any).mockResolvedValue({
        goals: [],
        progress: [],
      });

      render(<SavingsGoalTracker />);

      await waitFor(() => {
        expect(screen.getByText(/no savings goals yet/i)).toBeInTheDocument();
      });
    });
  });
});

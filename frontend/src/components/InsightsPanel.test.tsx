import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InsightsPanel from './InsightsPanel';
import { api } from '../utils/api';

// Mock the API
vi.mock('../utils/api', () => ({
  api: {
    insights: {
      list: vi.fn(),
    },
    categories: {
      list: vi.fn(),
    },
  },
}));

describe('InsightsPanel', () => {
  const mockCategories = [
    { id: 'cat-1', name: 'Food', userId: null, isDefault: true, createdAt: '2024-01-01' },
    { id: 'cat-2', name: 'Shopping', userId: null, isDefault: true, createdAt: '2024-01-01' },
    { id: 'cat-3', name: 'Travel', userId: null, isDefault: true, createdAt: '2024-01-01' },
  ];

  const mockInsights = [
    {
      id: 'insight-1',
      type: 'alert' as const,
      priority: 'high' as const,
      title: 'Budget Exceeded',
      message: 'You have exceeded your budget for category',
      categoryId: 'cat-1',
      generatedAt: '2024-01-15T10:00:00Z',
    },
    {
      id: 'insight-2',
      type: 'alert' as const,
      priority: 'medium' as const,
      title: 'Budget Warning',
      message: 'You are approaching your budget limit for category',
      categoryId: 'cat-2',
      generatedAt: '2024-01-15T11:00:00Z',
    },
    {
      id: 'insight-3',
      type: 'suggestion' as const,
      priority: 'medium' as const,
      title: 'Savings Recommendation',
      message: 'Consider reducing spending to meet your savings goal',
      generatedAt: '2024-01-15T12:00:00Z',
    },
    {
      id: 'insight-4',
      type: 'pattern' as const,
      priority: 'low' as const,
      title: 'Spending Pattern',
      message: 'Your spending has been consistent this month',
      generatedAt: '2024-01-15T13:00:00Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.categories.list).mockResolvedValue({ categories: mockCategories });
  });

  describe('Loading State', () => {
    it('should display loading indicator while fetching data', () => {
      vi.mocked(api.insights.list).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      render(<InsightsPanel />);

      expect(screen.getByText('Loading insights...')).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should display error message when API call fails', async () => {
      const errorMessage = 'Failed to load insights';
      vi.mocked(api.insights.list).mockRejectedValue(new Error(errorMessage));

      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });
    });

    it('should call onError callback when API call fails', async () => {
      const onError = vi.fn();
      const errorMessage = 'Failed to load insights';
      vi.mocked(api.insights.list).mockRejectedValue(new Error(errorMessage));

      render(<InsightsPanel onError={onError} />);

      await waitFor(() => {
        expect(onError).toHaveBeenCalledWith(errorMessage);
      });
    });

    it('should allow retry after error', async () => {
      const user = userEvent.setup();
      vi.mocked(api.insights.list).mockRejectedValueOnce(new Error('Network error'));

      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });

      // Mock successful response for retry
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      const retryButton = screen.getByText('Try again');
      await user.click(retryButton);

      await waitFor(() => {
        expect(screen.getByText('Budget Exceeded')).toBeInTheDocument();
      });
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no insights are available', async () => {
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: [],
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('No Insights Available')).toBeInTheDocument();
        expect(screen.getByText(/Keep tracking your expenses/)).toBeInTheDocument();
      });
    });
  });

  describe('Insights Display', () => {
    beforeEach(() => {
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });
    });

    it('should display all insights', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Budget Exceeded')).toBeInTheDocument();
        expect(screen.getByText('Budget Warning')).toBeInTheDocument();
        expect(screen.getByText('Savings Recommendation')).toBeInTheDocument();
        expect(screen.getByText('Spending Pattern')).toBeInTheDocument();
      });
    });

    it('should display insight types and priorities as badges', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getAllByText('alert')).toHaveLength(2);
        expect(screen.getByText('suggestion')).toBeInTheDocument();
        expect(screen.getByText('pattern')).toBeInTheDocument();
        expect(screen.getAllByText('high')).toHaveLength(1);
        expect(screen.getAllByText('medium')).toHaveLength(2);
        expect(screen.getAllByText('low')).toHaveLength(1);
      });
    });

    it('should display category names for insights with categoryId', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Food')).toBeInTheDocument();
        expect(screen.getByText('Shopping')).toBeInTheDocument();
      });
    });

    it('should format insight messages with category names', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText(/Food category/)).toBeInTheDocument();
        expect(screen.getByText(/Shopping category/)).toBeInTheDocument();
      });
    });

    it('should display timestamps for each insight', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        const timestamps = screen.getAllByText(/\d{1,2}\/\d{1,2}\/\d{4}/);
        expect(timestamps.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Priority-Based Ordering', () => {
    it('should order insights by priority (high, medium, low)', async () => {
      const unorderedInsights = [
        {
          id: 'insight-1',
          type: 'suggestion' as const,
          priority: 'low' as const,
          title: 'Low Priority Suggestion',
          message: 'Low priority message',
          generatedAt: '2024-01-15T10:00:00Z',
        },
        {
          id: 'insight-2',
          type: 'alert' as const,
          priority: 'high' as const,
          title: 'High Priority Alert',
          message: 'High priority message',
          generatedAt: '2024-01-15T11:00:00Z',
        },
        {
          id: 'insight-3',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Medium Priority Suggestion',
          message: 'Medium priority message',
          generatedAt: '2024-01-15T12:00:00Z',
        },
      ];

      vi.mocked(api.insights.list).mockResolvedValue({
        insights: unorderedInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      render(<InsightsPanel />);

      await waitFor(() => {
        const titles = screen.getAllByRole('heading', { level: 3 });
        expect(titles[0]).toHaveTextContent('High Priority Alert');
        expect(titles[1]).toHaveTextContent('Medium Priority Suggestion');
        expect(titles[2]).toHaveTextContent('Low Priority Suggestion');
      });
    });

    it('should order insights by type within same priority (alerts first, then suggestions, then patterns)', async () => {
      const samePriorityInsights = [
        {
          id: 'insight-1',
          type: 'pattern' as const,
          priority: 'medium' as const,
          title: 'Pattern Insight',
          message: 'Pattern message',
          generatedAt: '2024-01-15T10:00:00Z',
        },
        {
          id: 'insight-2',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Suggestion Insight',
          message: 'Suggestion message',
          generatedAt: '2024-01-15T11:00:00Z',
        },
        {
          id: 'insight-3',
          type: 'alert' as const,
          priority: 'medium' as const,
          title: 'Alert Insight',
          message: 'Alert message',
          generatedAt: '2024-01-15T12:00:00Z',
        },
      ];

      vi.mocked(api.insights.list).mockResolvedValue({
        insights: samePriorityInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      render(<InsightsPanel />);

      await waitFor(() => {
        const titles = screen.getAllByRole('heading', { level: 3 });
        expect(titles[0]).toHaveTextContent('Alert Insight');
        expect(titles[1]).toHaveTextContent('Suggestion Insight');
        expect(titles[2]).toHaveTextContent('Pattern Insight');
      });
    });
  });

  describe('Visual Distinction', () => {
    beforeEach(() => {
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });
    });

    it('should apply different styles for alert type insights', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        const alertCard = screen.getByText('Budget Exceeded').closest('div')?.parentElement?.parentElement;
        expect(alertCard).toHaveClass('bg-red-50');
      });
    });

    it('should apply different styles for suggestion type insights', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        const suggestionCard = screen.getByText('Savings Recommendation').closest('div')?.parentElement?.parentElement;
        expect(suggestionCard).toHaveClass('bg-blue-50');
      });
    });

    it('should apply different styles for pattern type insights', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        const patternCard = screen.getByText('Spending Pattern').closest('div')?.parentElement?.parentElement;
        expect(patternCard).toHaveClass('bg-green-50');
      });
    });
  });

  describe('Refresh Functionality', () => {
    it('should reload insights when refresh button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Budget Exceeded')).toBeInTheDocument();
      });

      expect(api.insights.list).toHaveBeenCalledTimes(1);

      const refreshButton = screen.getByLabelText('Refresh insights');
      await user.click(refreshButton);

      await waitFor(() => {
        expect(api.insights.list).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });
    });

    it('should have proper ARIA labels for refresh button', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        const refreshButton = screen.getByLabelText('Refresh insights');
        expect(refreshButton).toBeInTheDocument();
      });
    });

    it('should have role="alert" for error messages', async () => {
      vi.mocked(api.insights.list).mockRejectedValue(new Error('Test error'));

      render(<InsightsPanel />);

      await waitFor(() => {
        const errorAlert = screen.getByRole('alert');
        expect(errorAlert).toBeInTheDocument();
      });
    });
  });

  describe('Requirements Validation', () => {
    beforeEach(() => {
      vi.mocked(api.insights.list).mockResolvedValue({
        insights: mockInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });
    });

    // Requirement 6.1, 6.2, 6.3, 6.4, 6.5: Display insights, alerts, and suggestions
    it('should display overspending alerts with category details (Req 6.2)', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Budget Exceeded')).toBeInTheDocument();
        expect(screen.getByText(/Food category/)).toBeInTheDocument();
      });
    });

    // Requirement 7.1, 7.2, 7.3, 7.4, 7.5: Display suggestions
    it('should display savings recommendations (Req 7.1)', async () => {
      render(<InsightsPanel />);

      await waitFor(() => {
        expect(screen.getByText('Savings Recommendation')).toBeInTheDocument();
      });
    });

    // Requirement 7.5: Priority-based ordering
    it('should order insights with alerts first, then savings, then tips (Req 7.5)', async () => {
      const orderedInsights = [
        {
          id: 'insight-1',
          type: 'pattern' as const,
          priority: 'low' as const,
          title: 'Optimization Tip',
          message: 'Tip message',
          generatedAt: '2024-01-15T10:00:00Z',
        },
        {
          id: 'insight-2',
          type: 'suggestion' as const,
          priority: 'medium' as const,
          title: 'Savings Recommendation',
          message: 'Savings message',
          generatedAt: '2024-01-15T11:00:00Z',
        },
        {
          id: 'insight-3',
          type: 'alert' as const,
          priority: 'high' as const,
          title: 'Budget Alert',
          message: 'Alert message',
          generatedAt: '2024-01-15T12:00:00Z',
        },
      ];

      vi.mocked(api.insights.list).mockResolvedValue({
        insights: orderedInsights,
        alerts: [],
        suggestions: [],
        patterns: [],
      });

      render(<InsightsPanel />);

      await waitFor(() => {
        const titles = screen.getAllByRole('heading', { level: 3 });
        // Alerts should come first (high priority)
        expect(titles[0]).toHaveTextContent('Budget Alert');
        // Then suggestions (medium priority)
        expect(titles[1]).toHaveTextContent('Savings Recommendation');
        // Then tips/patterns (low priority)
        expect(titles[2]).toHaveTextContent('Optimization Tip');
      });
    });
  });
});

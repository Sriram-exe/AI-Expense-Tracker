import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AnalyticsDashboard from './AnalyticsDashboard';
import { api } from '../utils/api';
import { DataRefreshProvider } from '../contexts/DataRefreshContext';

// Mock the api module
vi.mock('../utils/api', () => ({
  api: {
    analytics: {
      summary: vi.fn(),
    },
    categories: {
      list: vi.fn(),
    },
  },
}));

// Mock Chart.js components
vi.mock('react-chartjs-2', () => ({
  Pie: () => <div data-testid="pie-chart">Pie Chart</div>,
  Bar: () => <div data-testid="bar-chart">Bar Chart</div>,
}));

// Helper to render with DataRefreshProvider
const renderWithProvider = (component: React.ReactElement) => {
  return render(<DataRefreshProvider>{component}</DataRefreshProvider>);
};

describe('AnalyticsDashboard', () => {
  const mockCategories = [
    { id: 'cat1', name: 'Food', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: 'cat2', name: 'Shopping', isDefault: true, userId: null, createdAt: '2024-01-01' },
    { id: 'cat3', name: 'Travel', isDefault: true, userId: null, createdAt: '2024-01-01' },
  ];

  const mockSummary = {
    totalSpending: 1500.50,
    categoryBreakdown: [
      { categoryId: 'cat1', amount: 600.25, percentage: 40 },
      { categoryId: 'cat2', amount: 450.15, percentage: 30 },
      { categoryId: 'cat3', amount: 450.10, percentage: 30 },
    ],
    topCategories: [
      { categoryId: 'cat1', amount: 600.25 },
      { categoryId: 'cat2', amount: 450.15 },
      { categoryId: 'cat3', amount: 450.10 },
    ],
    monthComparison: {
      current: 1500.50,
      previous: 1200.00,
      percentageChange: 25.0,
    },
  };

  beforeEach(() => {
    vi.mocked(api.categories.list).mockResolvedValue({ categories: mockCategories });
    vi.mocked(api.analytics.summary).mockResolvedValue(mockSummary);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should display loading state initially', () => {
    render(<AnalyticsDashboard />);
    expect(screen.getByText('Loading analytics...')).toBeInTheDocument();
  });

  it('should display total spending for current month', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Total Spending')).toBeInTheDocument();
    });

    expect(screen.getByText('$1500.50')).toBeInTheDocument();
    expect(screen.getByText('Current Month')).toBeInTheDocument();
  });

  it('should display month-over-month comparison with percentage change', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Month-over-Month Comparison')).toBeInTheDocument();
    });

    expect(screen.getByText('$1500.50')).toBeInTheDocument(); // Current month
    expect(screen.getByText('$1200.00')).toBeInTheDocument(); // Previous month
    expect(screen.getByText('+25.0%')).toBeInTheDocument(); // Percentage change
  });

  it('should display top 3 categories', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Top 3 Spending Categories')).toBeInTheDocument();
    });

    expect(screen.getByText('Food')).toBeInTheDocument();
    expect(screen.getByText('Shopping')).toBeInTheDocument();
    expect(screen.getByText('Travel')).toBeInTheDocument();
    expect(screen.getByText('$600.25')).toBeInTheDocument();
    expect(screen.getByText('$450.15')).toBeInTheDocument();
    expect(screen.getByText('$450.10')).toBeInTheDocument();
  });

  it('should render category breakdown charts', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    });

    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });

  it('should display category breakdown table', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Detailed Category Breakdown')).toBeInTheDocument();
    });

    // Check table headers
    expect(screen.getByText('Category')).toBeInTheDocument();
    expect(screen.getByText('Amount')).toBeInTheDocument();
    expect(screen.getByText('Percentage')).toBeInTheDocument();

    // Check table data
    expect(screen.getByText('40.0%')).toBeInTheDocument();
    expect(screen.getByText('30.0%')).toBeInTheDocument();
  });

  it('should have date range selector', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    });

    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
    expect(screen.getByText('Reset to Current Month')).toBeInTheDocument();
  });

  it('should update data when date range changes', async () => {
    const user = userEvent.setup();
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    });

    const startDateInput = screen.getByLabelText('Start Date');
    const endDateInput = screen.getByLabelText('End Date');

    await user.type(startDateInput, '2024-01-01');
    await user.type(endDateInput, '2024-01-31');

    await waitFor(() => {
      expect(api.analytics.summary).toHaveBeenCalledWith({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });
    });
  });

  it('should reset date range when reset button is clicked', async () => {
    const user = userEvent.setup();
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    });

    const startDateInput = screen.getByLabelText('Start Date') as HTMLInputElement;
    const endDateInput = screen.getByLabelText('End Date') as HTMLInputElement;

    await user.type(startDateInput, '2024-01-01');
    await user.type(endDateInput, '2024-01-31');

    const resetButton = screen.getByText('Reset to Current Month');
    await user.click(resetButton);

    expect(startDateInput.value).toBe('');
    expect(endDateInput.value).toBe('');
  });

  it('should display error message when API call fails', async () => {
    const errorMessage = 'Failed to load analytics';
    vi.mocked(api.analytics.summary).mockRejectedValue(new Error(errorMessage));

    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });

    expect(screen.getByText('Try again')).toBeInTheDocument();
  });

  it('should call onError callback when API call fails', async () => {
    const onError = vi.fn();
    const errorMessage = 'Failed to load analytics';
    vi.mocked(api.analytics.summary).mockRejectedValue(new Error(errorMessage));

    render(<AnalyticsDashboard onError={onError} />);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(errorMessage);
    });
  });

  it('should retry loading data when try again button is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(api.analytics.summary).mockRejectedValueOnce(new Error('Failed to load analytics'));

    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load analytics')).toBeInTheDocument();
    });

    // Reset mock to succeed on retry
    vi.mocked(api.analytics.summary).mockResolvedValue(mockSummary);

    const tryAgainButton = screen.getByText('Try again');
    await user.click(tryAgainButton);

    await waitFor(() => {
      expect(screen.getByText('Total Spending')).toBeInTheDocument();
    });
  });

  it('should display no data message when summary is empty', async () => {
    vi.mocked(api.analytics.summary).mockResolvedValue({
      totalSpending: 0,
      categoryBreakdown: [],
      topCategories: [],
      monthComparison: {
        current: 0,
        previous: 0,
        percentageChange: 0,
      },
    });

    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByText('No spending data available')).toBeInTheDocument();
    });
  });

  it('should show positive change in red', async () => {
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      const changeElement = screen.getByText('+25.0%');
      expect(changeElement).toHaveClass('text-red-600');
    });
  });

  it('should show negative change in green', async () => {
    vi.mocked(api.analytics.summary).mockResolvedValue({
      ...mockSummary,
      monthComparison: {
        current: 1000.00,
        previous: 1200.00,
        percentageChange: -16.7,
      },
    });

    render(<AnalyticsDashboard />);

    await waitFor(() => {
      const changeElement = screen.getByText('-16.7%');
      expect(changeElement).toHaveClass('text-green-600');
    });
  });

  it('should display date range in total spending card when dates are selected', async () => {
    const user = userEvent.setup();
    render(<AnalyticsDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    });

    const startDateInput = screen.getByLabelText('Start Date');
    const endDateInput = screen.getByLabelText('End Date');

    await user.type(startDateInput, '2024-01-01');
    await user.type(endDateInput, '2024-01-31');

    await waitFor(() => {
      expect(screen.getByText(/1\/1\/2024 - 1\/31\/2024/)).toBeInTheDocument();
    });
  });
});

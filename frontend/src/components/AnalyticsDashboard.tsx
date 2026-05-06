import { useState, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import { api, AnalyticsSummary, Category } from '../utils/api';
import { useDataRefresh } from '../contexts/DataRefreshContext';

// Register Chart.js components
ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface AnalyticsDashboardProps {
  onError?: (error: string) => void;
}

export default function AnalyticsDashboard({ onError }: AnalyticsDashboardProps) {
  // Get data refresh context
  const { analyticsVersion } = useDataRefresh();
  
  // State
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Date range state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Load data on mount, when date range changes, or when analytics version changes (Requirement 9.2)
  useEffect(() => {
    loadData();
  }, [startDate, endDate, analyticsVersion]);

  // Load categories on mount
  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const response = await api.categories.list();
      setCategories(response.categories);
    } catch (err) {
      // Categories are needed for display, but not critical
      console.error('Failed to load categories:', err);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      
      const filters = startDate && endDate ? { startDate, endDate } : undefined;
      const data = await api.analytics.summary(filters);
      setSummary(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load analytics';
      setError(errorMessage);
      if (onError) {
        onError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const getCategoryName = (categoryId: string): string => {
    const category = categories.find(c => c.id === categoryId);
    return category?.name || 'Unknown';
  };

  const handleDateRangeReset = () => {
    setStartDate('');
    setEndDate('');
  };

  // Prepare chart data
  const categoryBreakdownData = summary ? {
    labels: summary.categoryBreakdown.map(item => getCategoryName(item.categoryId)),
    datasets: [
      {
        label: 'Spending by Category',
        data: summary.categoryBreakdown.map(item => item.amount),
        backgroundColor: [
          'rgba(255, 99, 132, 0.8)',
          'rgba(54, 162, 235, 0.8)',
          'rgba(255, 206, 86, 0.8)',
          'rgba(75, 192, 192, 0.8)',
          'rgba(153, 102, 255, 0.8)',
          'rgba(255, 159, 64, 0.8)',
          'rgba(199, 199, 199, 0.8)',
          'rgba(83, 102, 255, 0.8)',
        ],
        borderColor: [
          'rgba(255, 99, 132, 1)',
          'rgba(54, 162, 235, 1)',
          'rgba(255, 206, 86, 1)',
          'rgba(75, 192, 192, 1)',
          'rgba(153, 102, 255, 1)',
          'rgba(255, 159, 64, 1)',
          'rgba(199, 199, 199, 1)',
          'rgba(83, 102, 255, 1)',
        ],
        borderWidth: 1,
      },
    ],
  } : null;

  const topCategoriesData = summary ? {
    labels: summary.topCategories.map(item => getCategoryName(item.categoryId)),
    datasets: [
      {
        label: 'Amount ($)',
        data: summary.topCategories.map(item => item.amount),
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        borderColor: 'rgba(59, 130, 246, 1)',
        borderWidth: 1,
      },
    ],
  } : null;

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
    },
  };

  const barChartOptions = {
    ...chartOptions,
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: function(value: number | string) {
            return '₹' + value;
          }
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-md bg-red-50 p-4" role="alert">
        <p className="text-sm text-red-800">{error}</p>
        <button
          onClick={loadData}
          className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="bg-gray-50 p-6 rounded-lg text-center text-gray-500">
        No data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Date Range Selector */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Date Range</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="startDate" className="label">
              Start Date
            </label>
            <input
              id="startDate"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="endDate" className="label">
              End Date
            </label>
            <input
              id="endDate"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleDateRangeReset}
              className="btn-secondary w-full"
            >
              Reset to Current Month
            </button>
          </div>
        </div>
      </div>

      {/* Total Spending Card */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-medium text-gray-600 mb-2">Total Spending</h2>
        <p className="text-4xl font-bold text-primary-600">
          ₹{summary.totalSpending.toFixed(2)}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          {startDate && endDate 
            ? `${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`
            : 'Current Month'
          }
        </p>
      </div>

      {/* Month-over-Month Comparison */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Month-over-Month Comparison</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-sm text-gray-600 mb-1">Current Month</p>
            <p className="text-2xl font-bold">₹{(summary.monthComparison?.current ?? summary.monthComparison?.currentMonth ?? 0).toFixed(2)}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-sm text-gray-600 mb-1">Previous Month</p>
            <p className="text-2xl font-bold">₹{(summary.monthComparison?.previous ?? summary.monthComparison?.previousMonth ?? 0).toFixed(2)}</p>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <p className="text-sm text-gray-600 mb-1">Change</p>
            <p className={`text-2xl font-bold ${
              (summary.monthComparison?.percentageChange ?? 0) > 0 
                ? 'text-red-600' 
                : (summary.monthComparison?.percentageChange ?? 0) < 0 
                ? 'text-green-600' 
                : 'text-gray-600'
            }`}>
              {(summary.monthComparison?.percentageChange ?? 0) > 0 ? '+' : ''}
              {(summary.monthComparison?.percentageChange ?? 0).toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* Top 3 Categories */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Top 3 Spending Categories</h2>
        {summary.topCategories.length === 0 ? (
          <p className="text-gray-500 text-center py-4">No spending data available</p>
        ) : (
          <div className="space-y-3">
            {summary.topCategories.map((item, index) => (
              <div key={item.categoryId} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                <div className="flex items-center space-x-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary-100 text-primary-600 font-bold">
                    {index + 1}
                  </span>
                  <span className="font-medium">{getCategoryName(item.categoryId)}</span>
                </div>
                <span className="text-lg font-bold text-primary-600">
                  ₹{item.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Category Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Category Breakdown (Pie)</h2>
          {categoryBreakdownData && summary.categoryBreakdown.length > 0 ? (
            <div className="h-80">
              <Pie data={categoryBreakdownData} options={chartOptions} />
            </div>
          ) : (
            <p className="text-gray-500 text-center py-12">No spending data available</p>
          )}
        </div>

        {/* Bar Chart */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Top Categories (Bar)</h2>
          {topCategoriesData && summary.topCategories.length > 0 ? (
            <div className="h-80">
              <Bar data={topCategoriesData} options={barChartOptions} />
            </div>
          ) : (
            <p className="text-gray-500 text-center py-12">No spending data available</p>
          )}
        </div>
      </div>

      {/* Category Breakdown Table */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Detailed Category Breakdown</h2>
        {summary.categoryBreakdown.length === 0 ? (
          <p className="text-gray-500 text-center py-4">No spending data available</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Percentage
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {summary.categoryBreakdown.map((item) => (
                  <tr key={item.categoryId}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {getCategoryName(item.categoryId)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      ₹{item.amount.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      {item.percentage.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

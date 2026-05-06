/**
 * API Client for AI Expense Tracker
 * Handles all HTTP requests with authentication
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

class ApiError extends Error {
  constructor(
    public status: number,
    public message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Get authentication token from localStorage
 */
function getAuthToken(): string | null {
  return localStorage.getItem('authToken');
}

/**
 * Set authentication token in localStorage
 */
export function setAuthToken(token: string): void {
  localStorage.setItem('authToken', token);
}

/**
 * Remove authentication token from localStorage
 */
export function clearAuthToken(): void {
  localStorage.removeItem('authToken');
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return !!getAuthToken();
}

/**
 * Make an authenticated API request
 */
async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { requiresAuth = true, headers = {}, ...restOptions } = options;

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  // Add authentication header if required
  if (requiresAuth) {
    const token = getAuthToken();
    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint}`;

  try {
    const response = await fetch(url, {
      ...restOptions,
      headers: requestHeaders,
    });

    // Handle non-JSON responses (like file downloads)
    const contentType = response.headers.get('content-type');
    if (contentType && !contentType.includes('application/json')) {
      if (!response.ok) {
        throw new ApiError(response.status, 'Request failed');
      }
      return response as unknown as T;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(
        response.status,
        data.error?.message || 'Request failed',
        data.error?.details
      );
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(0, 'Network error occurred');
  }
}

/**
 * API methods
 */
export const api = {
  // Authentication
  auth: {
    register: (email: string, password: string) =>
      apiRequest<{ userId: string; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        requiresAuth: false,
      }),

    login: (email: string, password: string) =>
      apiRequest<{ userId: string; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        requiresAuth: false,
      }),

    logout: () =>
      apiRequest<{ success: boolean }>('/auth/logout', {
        method: 'POST',
      }),
  },

  // Transactions
  transactions: {
    create: (data: {
      amount: number;
      categoryId: string;
      date: string;
      description?: string;
    }) =>
      apiRequest<{ transaction: Transaction }>('/transactions', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    list: (filters?: {
      startDate?: string;
      endDate?: string;
      categoryId?: string;
      search?: string;
    }) => {
      const params = new URLSearchParams();
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);
      if (filters?.categoryId) params.append('categoryId', filters.categoryId);
      if (filters?.search) params.append('search', filters.search);

      const query = params.toString();
      return apiRequest<{ transactions: Transaction[] }>(
        `/transactions${query ? `?${query}` : ''}`
      );
    },

    update: (id: string, data: Partial<{
      amount: number;
      categoryId: string;
      date: string;
      description: string;
    }>) =>
      apiRequest<{ transaction: Transaction }>(`/transactions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),

    delete: (id: string) =>
      apiRequest<{ success: boolean }>(`/transactions/${id}`, {
        method: 'DELETE',
      }),

    export: (format: 'csv' | 'json', filters?: {
      startDate?: string;
      endDate?: string;
    }) => {
      const params = new URLSearchParams({ format });
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);

      return apiRequest<Response>(`/transactions/export?${params.toString()}`);
    },
  },

  // Categories
  categories: {
    list: () =>
      apiRequest<{ categories: Category[] }>('/categories'),

    create: (name: string) =>
      apiRequest<{ category: Category }>('/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
  },

  // Budgets
  budgets: {
    create: (data: {
      categoryId?: string;
      amount: number;
      period: 'monthly';
    }) =>
      apiRequest<{ budget: Budget }>('/budgets', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    list: () =>
      apiRequest<{ budgets: Budget[]; spending: BudgetSpending[] }>('/budgets'),

    update: (id: string, amount: number) =>
      apiRequest<{ budget: Budget }>(`/budgets/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ amount }),
      }),
  },

  // Savings Goals
  savingsGoals: {
    create: (data: {
      targetAmount: number;
      deadline: string;
      name: string;
    }) =>
      apiRequest<{ goal: SavingsGoal }>('/savings-goals', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    list: () =>
      apiRequest<{ goals: SavingsGoal[]; progress: SavingsProgress[] }>(
        '/savings-goals'
      ),

    delete: (id: string) =>
      apiRequest<{ message: string }>(`/savings-goals/${id}`, {
        method: 'DELETE',
      }),
  },

  // User
  user: {
    getProfile: () =>
      apiRequest<{
        user: {
          id: string;
          email: string;
          monthlyIncome: number;
          createdAt: string;
          updatedAt: string;
        };
      }>('/users/profile'),

    updateIncome: (monthlyIncome: number) =>
      apiRequest<{ success: boolean }>('/users/income', {
        method: 'PUT',
        body: JSON.stringify({ monthlyIncome }),
      }),
  },

  // Analytics
  analytics: {
    summary: (filters?: { startDate?: string; endDate?: string }) => {
      const params = new URLSearchParams();
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);

      const query = params.toString();
      return apiRequest<AnalyticsSummary>(
        `/analytics/summary${query ? `?${query}` : ''}`
      );
    },

    trends: (months: number = 6) =>
      apiRequest<AnalyticsTrends>(`/analytics/trends?months=${months}`),
  },

  // Insights
  insights: {
    list: () =>
      apiRequest<{
        insights: (Insight & { isAI?: boolean })[];
        alerts: Alert[];
        suggestions: Suggestion[];
        aiPowered: boolean;
      }>('/insights'),
  },
};

// Type definitions
export interface Transaction {
  id: string;
  userId: string;
  categoryId: string;
  amount: number;
  date: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  userId: string | null;
  name: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string | null;
  amount: number;
  period: 'monthly';
  createdAt: string;
  updatedAt: string;
}

export interface BudgetSpending {
  budgetId: string;
  categoryId: string | null;
  spent: number;
  percentage: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  deadline: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsProgress {
  goalId: string;
  currentSavings: number;
  requiredMonthlySavings: number;
  progressPercentage: number;
}

export interface AnalyticsSummary {
  totalSpending: number;
  categoryBreakdown: {
    categoryId: string;
    amount: number;
    percentage: number;
  }[];
  topCategories: {
    categoryId: string;
    amount: number;
  }[];
  monthComparison: {
    current?: number;
    previous?: number;
    currentMonth?: number;
    previousMonth?: number;
    percentageChange: number;
  };
}

export interface AnalyticsTrends {
  monthlyTotals: {
    month: string;
    amount: number;
  }[];
  categoryTrends: {
    categoryId: string;
    data: {
      month: string;
      amount: number;
    }[];
  }[];
}

export interface Insight {
  id: string;
  type: 'alert' | 'suggestion' | 'pattern';
  priority: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  categoryId?: string;
  generatedAt: string;
}

export interface Alert extends Insight {
  type: 'alert';
}

export interface Suggestion extends Insight {
  type: 'suggestion';
}

export { ApiError };

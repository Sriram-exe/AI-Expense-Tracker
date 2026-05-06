export interface User {
  id: string;
  email: string;
  passwordHash: string;
  monthlyIncome: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Category {
  id: string;
  userId: string | null;
  name: string;
  isDefault: boolean;
  createdAt: Date;
}

export interface Transaction {
  id: string;
  userId: string;
  categoryId: string;
  amount: number;
  date: Date;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string | null;
  amount: number;
  period: 'monthly';
  createdAt: Date;
  updatedAt: Date;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  deadline: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Insight {
  id: string;
  type: 'alert' | 'suggestion' | 'pattern';
  priority: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  categoryId?: string;
  generatedAt: Date;
}

// Input types for creating/updating records
export interface TransactionInput {
  amount: number;
  categoryId: string;
  date: string;
  description?: string;
}

export interface BudgetInput {
  categoryId?: string;
  amount: number;
  period: 'monthly' | 'weekly' | 'yearly';
}

export interface SavingsGoalInput {
  name: string;
  targetAmount: number;
  deadline: string;
}

export interface UserRegistration {
  email: string;
  password: string;
}

export interface UserLogin {
  email: string;
  password: string;
}

// Filter types
export interface TransactionFilters {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  search?: string;
}

// Analytics types
export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  amount: number;
  percentage: number;
}

export interface MonthComparison {
  currentMonth: number;
  previousMonth: number;
  percentageChange: number;
}

export interface TopCategory {
  categoryId: string;
  categoryName: string;
  amount: number;
}

export interface MonthlyTrend {
  month: string;
  amount: number;
}

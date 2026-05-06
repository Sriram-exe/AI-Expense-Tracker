import React, { useState, useEffect } from 'react';
import { useDataRefresh } from '../contexts/DataRefreshContext';
import CategorySelector from './CategorySelector';

export function BudgetManager() {
  const { transactionVersion } = useDataRefresh();
  const [budgets, setBudgets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState<any | null>(null);

  const [formData, setFormData] = useState({
    category_id: '',
    amount: '',
    period: 'monthly' as 'monthly' | 'weekly' | 'yearly',
  });

  useEffect(() => { fetchBudgets(); }, [transactionVersion]);

  const fetchBudgets = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('authToken');
      const response = await fetch('http://localhost:5000/api/budgets', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch budgets');
      const data = await response.json();
      setBudgets(Array.isArray(data.budgets) ? data.budgets : []);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('authToken');
      const url = editingBudget
        ? `http://localhost:5000/api/budgets/${editingBudget.id}`
        : 'http://localhost:5000/api/budgets';
      const method = editingBudget ? 'PUT' : 'POST';

      const body = editingBudget
        ? { amount: parseFloat(formData.amount) }
        : {
            categoryId: formData.category_id || undefined,
            amount: parseFloat(formData.amount),
            period: formData.period,
          };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error('A budget already exists for this category.');
        }
        throw new Error('Failed to save budget');
      }

      await fetchBudgets();
      resetForm();
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this budget?')) return;
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch(`http://localhost:5000/api/budgets/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to delete budget');
      await fetchBudgets();
      setError(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEdit = (budget: any) => {
    setEditingBudget(budget);
    setFormData({
      category_id: budget.category_id ? budget.category_id.toString() : '',
      amount: budget.amount.toString(),
      period: budget.period,
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({ category_id: '', amount: '', period: 'monthly' });
    setEditingBudget(null);
    setShowForm(false);
  };

  const getSpentPercentage = (spent: number, amount: number) =>
    Math.min((spent / amount) * 100, 100);

  const getStatusColor = (spent: number, amount: number) => {
    const pct = (spent / amount) * 100;
    if (pct >= 100) return 'text-red-600';
    if (pct >= 80) return 'text-yellow-600';
    return 'text-green-600';
  };

  if (loading) return <div className="text-center py-8">Loading budgets...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Budget Manager</h2>
        <button
          onClick={() => { resetForm(); setShowForm(!showForm); }}
          className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
        >
          {showForm ? 'Cancel' : 'Add Budget'}
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow space-y-4">
          <h3 className="text-xl font-semibold">
            {editingBudget ? 'Edit Budget' : 'Create Budget'}
          </h3>

          {!editingBudget && (
            <CategorySelector
              value={formData.category_id}
              onChange={(value) => setFormData({ ...formData, category_id: value })}
              required
            />
          )}

          {editingBudget && (
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <input
                type="text"
                value={editingBudget.category_name || 'Overall Budget'}
                disabled
                className="w-full border rounded px-3 py-2 bg-gray-100 text-gray-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">Amount (Rs.)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="w-full border rounded px-3 py-2"
              required
            />
          </div>

          {!editingBudget && (
            <div>
              <label className="block text-sm font-medium mb-1">Period</label>
              <select
                value={formData.period}
                onChange={(e) => setFormData({ ...formData, period: e.target.value as any })}
                className="w-full border rounded px-3 py-2"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <button type="submit" className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600">
              {editingBudget ? 'Update' : 'Create'}
            </button>
            <button type="button" onClick={resetForm} className="bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4">
        {budgets.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No budgets yet. Create one to start tracking your spending!</p>
        ) : (
          budgets.map((budget) => {
            const percentage = getSpentPercentage(budget.currentSpending, budget.amount);
            const statusColor = getStatusColor(budget.currentSpending, budget.amount);
            return (
              <div key={budget.id} className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">{budget.category_name || 'Overall Budget'}</h3>
                    <p className="text-sm text-gray-500 capitalize">{budget.period}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleEdit(budget)} className="text-blue-500 hover:text-blue-700">Edit</button>
                    <button onClick={() => handleDelete(budget.id)} className="text-red-500 hover:text-red-700">Delete</button>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className={statusColor}>Rs.{Number(budget.currentSpending).toFixed(2)} spent</span>
                    <span className="text-gray-600">of Rs.{Number(budget.amount).toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${percentage >= 100 ? 'bg-red-500' : percentage >= 80 ? 'bg-yellow-500' : 'bg-green-500'}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default BudgetManager;

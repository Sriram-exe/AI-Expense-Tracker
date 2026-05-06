import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { api } from '../utils/api';
import { useDataRefresh } from '../contexts/DataRefreshContext';

interface IncomeSettingsProps {
  onSuccess?: () => void;
}

interface ValidationErrors {
  monthlyIncome?: string;
}

interface IncomeAdjustment {
  id: string;
  amount: string;
  label: string;
  month: string;
  created_at: string;
}

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function fetchAdjustments(): Promise<{ adjustments: IncomeAdjustment[]; total: number }> {
  const token = localStorage.getItem('authToken');
  const res = await fetch(`${API_BASE}/income-adjustments`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function addAdjustment(amount: number, label: string): Promise<void> {
  const token = localStorage.getItem('authToken');
  await fetch(`${API_BASE}/income-adjustments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ amount, label }),
  });
}

async function deleteAdjustment(id: string): Promise<void> {
  const token = localStorage.getItem('authToken');
  await fetch(`${API_BASE}/income-adjustments/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export default function IncomeSettings({ onSuccess }: IncomeSettingsProps) {
  const { refreshInsights } = useDataRefresh();

  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [currentIncome, setCurrentIncome] = useState<number | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [touched, setTouched] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const [adjustments, setAdjustments] = useState<IncomeAdjustment[]>([]);
  const [adjustmentTotal, setAdjustmentTotal] = useState(0);
  const [bonusAmount, setBonusAmount] = useState('');
  const [bonusLabel, setBonusLabel] = useState('');
  const [bonusError, setBonusError] = useState('');
  const [addingBonus, setAddingBonus] = useState(false);

  useEffect(() => {
    loadUserProfile();
    loadAdjustments();
  }, []);

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      const response = await api.user.getProfile();
      setCurrentIncome(response.user.monthlyIncome);
      setMonthlyIncome(response.user.monthlyIncome.toString());
    } catch {
      setApiError('Failed to load user profile');
    } finally {
      setLoading(false);
    }
  };

  const loadAdjustments = async () => {
    try {
      const data = await fetchAdjustments();
      setAdjustments(data.adjustments || []);
      setAdjustmentTotal(data.total || 0);
    } catch {
      // non-critical
    }
  };

  const validateMonthlyIncome = (value: string): string | null => {
    if (!value) return 'Monthly income is required';
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return 'Monthly income must be a valid number';
    if (numValue < 0) return 'Monthly income cannot be negative';
    return null;
  };

  const validateForm = (): boolean => {
    const errors: ValidationErrors = {};
    const incomeError = validateMonthlyIncome(monthlyIncome);
    if (incomeError) errors.monthlyIncome = incomeError;
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleBlur = () => {
    setTouched(true);
    const errors: ValidationErrors = { ...validationErrors };
    const incomeError = validateMonthlyIncome(monthlyIncome);
    if (incomeError) errors.monthlyIncome = incomeError;
    else delete errors.monthlyIncome;
    setValidationErrors(errors);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError('');
    setSuccessMessage('');
    setTouched(true);
    if (!validateForm()) return;
    try {
      setIsSubmitting(true);
      await api.user.updateIncome(parseFloat(monthlyIncome));
      setCurrentIncome(parseFloat(monthlyIncome));
      setTouched(false);
      setValidationErrors({});
      setSuccessMessage('Monthly income updated successfully!');
      refreshInsights();
      setTimeout(() => setSuccessMessage(''), 3000);
      if (onSuccess) onSuccess();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to update monthly income');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddBonus = async (e: FormEvent) => {
    e.preventDefault();
    setBonusError('');
    const amt = parseFloat(bonusAmount);
    if (!bonusAmount || isNaN(amt) || amt <= 0) {
      setBonusError('Enter a valid positive amount');
      return;
    }
    try {
      setAddingBonus(true);
      await addAdjustment(amt, bonusLabel || 'Bonus');
      setBonusAmount('');
      setBonusLabel('');
      await loadAdjustments();
      refreshInsights();
    } catch {
      setBonusError('Failed to add extra income');
    } finally {
      setAddingBonus(false);
    }
  };

  const handleDeleteAdjustment = async (id: string) => {
    await deleteAdjustment(id);
    await loadAdjustments();
    refreshInsights();
  };

  const now = new Date();
  const currentMonthLabel = now.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-6">
      {/* Base Monthly Income */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Monthly Income</h2>
        {loading ? (
          <div className="text-center py-4 text-gray-500">Loading...</div>
        ) : (
          <div className="mb-6">
            <p className="text-sm text-gray-600 mb-2">Base Monthly Income</p>
            <p className="text-3xl font-bold text-primary-600">
              ₹{currentIncome !== null ? currentIncome.toFixed(2) : '0.00'}
            </p>
            {adjustmentTotal > 0 && (
              <p className="text-sm text-green-600 mt-1">
                + ₹{adjustmentTotal.toFixed(2)} extra this month = ₹{((currentIncome || 0) + adjustmentTotal).toFixed(2)} total
              </p>
            )}
            <p className="text-xs text-gray-500 mt-2">Used to calculate your savings progress</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {apiError && (
            <div className="rounded-md bg-red-50 p-4" role="alert">
              <p className="text-sm text-red-800">{apiError}</p>
            </div>
          )}
          {successMessage && (
            <div className="rounded-md bg-green-50 p-4" role="alert">
              <p className="text-sm text-green-800">{successMessage}</p>
            </div>
          )}
          <div>
            <label htmlFor="monthlyIncome" className="label">Update Base Monthly Income</label>
            <input
              id="monthlyIncome"
              name="monthlyIncome"
              type="number"
              step="1"
              min="0"
              required
              value={monthlyIncome}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setMonthlyIncome(e.target.value);
                if (touched) {
                  const err = validateMonthlyIncome(e.target.value);
                  setValidationErrors({ monthlyIncome: err || undefined });
                }
              }}
              onBlur={handleBlur}
              disabled={isSubmitting || loading}
              className={`input-field ${touched && validationErrors.monthlyIncome ? 'border-red-500' : ''}`}
              placeholder="0.00"
            />
            {touched && validationErrors.monthlyIncome && (
              <p className="error-message" role="alert">{validationErrors.monthlyIncome}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">Enter your total monthly income before expenses</p>
          </div>
          <button type="submit" disabled={isSubmitting || loading} className="btn-primary w-full">
            {isSubmitting ? 'Updating...' : 'Update Income'}
          </button>
        </form>
      </div>

      {/* Extra Income This Month */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-1">Extra Income — {currentMonthLabel}</h2>
        <p className="text-sm text-gray-500 mb-4">
          Add bonuses, freelance payments, or any one-time income for this month only.
        </p>

        <form onSubmit={handleAddBonus} className="flex flex-col sm:flex-row gap-3 mb-4">
          <input
            type="number"
            step="1"
            min="1"
            placeholder="Amount (₹)"
            value={bonusAmount}
            onChange={e => setBonusAmount(e.target.value)}
            className="input-field flex-1"
          />
          <input
            type="text"
            placeholder="Label (e.g. Bonus, Freelance)"
            value={bonusLabel}
            onChange={e => setBonusLabel(e.target.value)}
            className="input-field flex-1"
            maxLength={100}
          />
          <button type="submit" disabled={addingBonus} className="btn-primary whitespace-nowrap">
            {addingBonus ? 'Adding...' : '+ Add'}
          </button>
        </form>
        {bonusError && <p className="text-sm text-red-600 mb-3">{bonusError}</p>}

        {adjustments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-3">No extra income added this month.</p>
        ) : (
          <div className="space-y-2">
            {adjustments.map(adj => (
              <div key={adj.id} className="flex items-center justify-between bg-green-50 px-4 py-2 rounded">
                <div>
                  <span className="font-medium text-green-800">{adj.label}</span>
                  <span className="text-xs text-gray-500 ml-2">
                    {new Date(adj.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-green-700">+₹{parseFloat(adj.amount).toFixed(2)}</span>
                  <button
                    onClick={() => handleDeleteAdjustment(adj.id)}
                    className="text-red-400 hover:text-red-600 text-sm"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t font-semibold text-green-700">
              <span>Total extra this month</span>
              <span>+₹{adjustmentTotal.toFixed(2)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

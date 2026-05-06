import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { api, SavingsGoal, SavingsProgress } from '../utils/api';

interface SavingsGoalTrackerProps {
  onSuccess?: () => void;
}

interface ValidationErrors {
  name?: string;
  targetAmount?: string;
  deadline?: string;
}

export default function SavingsGoalTracker({ onSuccess }: SavingsGoalTrackerProps) {
  // Form state
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  
  // Goals state
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [progress, setProgress] = useState<SavingsProgress[]>([]);
  
  // UI state
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [touched, setTouched] = useState({
    name: false,
    targetAmount: false,
    deadline: false,
  });

  // Load goals on mount
  useEffect(() => {
    loadGoals();
  }, []);

  const loadGoals = async () => {
    try {
      setLoading(true);
      const response = await api.savingsGoals.list();
      setGoals(response.goals);
      setProgress(response.progress);
    } catch (err) {
      setApiError('Failed to load savings goals');
    } finally {
      setLoading(false);
    }
  };

  // Validation functions
  const validateName = (value: string): string | null => {
    if (!value.trim()) {
      return 'Goal name is required';
    }
    return null;
  };

  const validateTargetAmount = (value: string): string | null => {
    if (!value) {
      return 'Target amount is required';
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      return 'Target amount must be a valid number';
    }
    if (numValue <= 0) {
      return 'Target amount must be positive';
    }
    return null;
  };

  const validateDeadline = (value: string): string | null => {
    if (!value) {
      return 'Deadline is required';
    }
    const deadlineDate = new Date(value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (deadlineDate <= today) {
      return 'Deadline must be in the future';
    }
    return null;
  };

  const validateForm = (): boolean => {
    const errors: ValidationErrors = {};

    const nameError = validateName(name);
    if (nameError) errors.name = nameError;

    const amountError = validateTargetAmount(targetAmount);
    if (amountError) errors.targetAmount = amountError;

    const deadlineError = validateDeadline(deadline);
    if (deadlineError) errors.deadline = deadlineError;

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle field blur
  const handleBlur = (field: keyof typeof touched) => {
    setTouched({ ...touched, [field]: true });

    const errors: ValidationErrors = { ...validationErrors };

    if (field === 'name') {
      const nameError = validateName(name);
      if (nameError) {
        errors.name = nameError;
      } else {
        delete errors.name;
      }
    }

    if (field === 'targetAmount') {
      const amountError = validateTargetAmount(targetAmount);
      if (amountError) {
        errors.targetAmount = amountError;
      } else {
        delete errors.targetAmount;
      }
    }

    if (field === 'deadline') {
      const deadlineError = validateDeadline(deadline);
      if (deadlineError) {
        errors.deadline = deadlineError;
      } else {
        delete errors.deadline;
      }
    }

    setValidationErrors(errors);
  };

  // Handle form submission
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError('');

    setTouched({
      name: true,
      targetAmount: true,
      deadline: true,
    });

    if (!validateForm()) {
      return;
    }

    try {
      setIsSubmitting(true);
      
      await api.savingsGoals.create({
        name: name.trim(),
        targetAmount: parseFloat(targetAmount),
        deadline,
      });

      // Reset form
      setName('');
      setTargetAmount('');
      setDeadline('');
      setTouched({
        name: false,
        targetAmount: false,
        deadline: false,
      });
      setValidationErrors({});

      // Reload goals
      await loadGoals();

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      if (err instanceof Error) {
        setApiError(err.message);
      } else {
        setApiError('Failed to create savings goal');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get progress for a specific goal
  const getGoalProgress = (goalId: string): SavingsProgress | undefined => {
    return progress.find(p => p.goalId === goalId);
  };

  const handleDelete = async (goalId: string) => {
    if (!window.confirm('Delete this savings goal?')) return;
    try {
      await api.savingsGoals.delete(goalId);
      await loadGoals();
    } catch {
      setApiError('Failed to delete savings goal');
    }
  };

  return (
    <div className="space-y-8">
      {/* Create Goal Form */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-semibold mb-4">Create Savings Goal</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {apiError && (
            <div className="rounded-md bg-red-50 p-4" role="alert">
              <p className="text-sm text-red-800">{apiError}</p>
            </div>
          )}

          {/* Name Field */}
          <div>
            <label htmlFor="name" className="label">
              Goal Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              value={name}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setName(e.target.value);
                if (touched.name) {
                  const nameError = validateName(e.target.value);
                  setValidationErrors({
                    ...validationErrors,
                    name: nameError || undefined,
                  });
                }
              }}
              onBlur={() => handleBlur('name')}
              disabled={isSubmitting}
              className={`input-field ${
                touched.name && validationErrors.name
                  ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                  : ''
              }`}
              placeholder="e.g., Emergency Fund, Vacation"
              aria-invalid={touched.name && !!validationErrors.name}
              aria-describedby={touched.name && validationErrors.name ? 'name-error' : undefined}
            />
            {touched.name && validationErrors.name && (
              <p id="name-error" className="error-message" role="alert">
                {validationErrors.name}
              </p>
            )}
          </div>

          {/* Target Amount Field */}
          <div>
            <label htmlFor="targetAmount" className="label">
              Target Amount
            </label>
            <input
              id="targetAmount"
              name="targetAmount"
              type="number"
              step="1"
              min="0.01"
              required
              value={targetAmount}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setTargetAmount(e.target.value);
                if (touched.targetAmount) {
                  const amountError = validateTargetAmount(e.target.value);
                  setValidationErrors({
                    ...validationErrors,
                    targetAmount: amountError || undefined,
                  });
                }
              }}
              onBlur={() => handleBlur('targetAmount')}
              disabled={isSubmitting}
              className={`input-field ${
                touched.targetAmount && validationErrors.targetAmount
                  ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                  : ''
              }`}
              placeholder="0.00"
              aria-invalid={touched.targetAmount && !!validationErrors.targetAmount}
              aria-describedby={touched.targetAmount && validationErrors.targetAmount ? 'targetAmount-error' : undefined}
            />
            {touched.targetAmount && validationErrors.targetAmount && (
              <p id="targetAmount-error" className="error-message" role="alert">
                {validationErrors.targetAmount}
              </p>
            )}
          </div>

          {/* Deadline Field */}
          <div>
            <label htmlFor="deadline" className="label">
              Deadline
            </label>
            <input
              id="deadline"
              name="deadline"
              type="date"
              required
              value={deadline}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                setDeadline(e.target.value);
                if (touched.deadline) {
                  const deadlineError = validateDeadline(e.target.value);
                  setValidationErrors({
                    ...validationErrors,
                    deadline: deadlineError || undefined,
                  });
                }
              }}
              onBlur={() => handleBlur('deadline')}
              disabled={isSubmitting}
              className={`input-field ${
                touched.deadline && validationErrors.deadline
                  ? 'border-red-500 focus:ring-red-500 focus:border-red-500'
                  : ''
              }`}
              aria-invalid={touched.deadline && !!validationErrors.deadline}
              aria-describedby={touched.deadline && validationErrors.deadline ? 'deadline-error' : undefined}
            />
            {touched.deadline && validationErrors.deadline && (
              <p id="deadline-error" className="error-message" role="alert">
                {validationErrors.deadline}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary w-full"
          >
            {isSubmitting ? 'Creating Goal...' : 'Create Goal'}
          </button>
        </form>
      </div>

      {/* Goals List */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Your Savings Goals</h2>
        
        {loading ? (
          <div className="text-center py-8 text-gray-500">Loading goals...</div>
        ) : goals.length === 0 ? (
          <div className="bg-gray-50 p-6 rounded-lg text-center text-gray-500">
            No savings goals yet. Create one above to get started!
          </div>
        ) : (
          goals.map((goal) => {
            const goalProgress = getGoalProgress(goal.id);
            const progressPercentage = goalProgress?.progressPercentage || 0;
            const requiredMonthlySavings = goalProgress?.requiredMonthlySavings || 0;
            const currentSavings = goalProgress?.currentSavings || 0;

            return (
              <div key={goal.id} className="bg-white p-6 rounded-lg shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold">{goal.name}</h3>
                    <p className="text-sm text-gray-600">
                      Target: ₹{goal.targetAmount.toFixed(2)} by{' '}
                      {new Date(goal.deadline).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary-600">
                        {Math.min(progressPercentage, 100).toFixed(1)}%
                      </p>
                      <p className="text-xs text-gray-500">Complete</p>
                    </div>
                    <button
                      onClick={() => handleDelete(goal.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Delete goal"
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        progressPercentage >= 100
                          ? 'bg-green-500'
                          : progressPercentage >= 75
                          ? 'bg-primary-500'
                          : progressPercentage >= 50
                          ? 'bg-blue-500'
                          : 'bg-yellow-500'
                      }`}
                      style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                      role="progressbar"
                      aria-valuenow={Math.min(progressPercentage, 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    />
                  </div>
                </div>

                {/* Savings Details */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-gray-600 mb-1">Current Savings</p>
                    <p className="text-lg font-semibold">
                      ₹{currentSavings.toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-gray-600 mb-1">Required Monthly</p>
                    <p className="text-lg font-semibold">
                      ₹{requiredMonthlySavings.toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* Status Message */}
                {progressPercentage >= 100 ? (
                  <div className="mt-4 p-3 bg-green-50 text-green-800 rounded">
                    🎉 Congratulations! You've reached your goal!
                  </div>
                ) : currentSavings < requiredMonthlySavings ? (
                  <div className="mt-4 p-3 bg-yellow-50 text-yellow-800 rounded">
                    ⚠️ You need to save more to reach your goal on time
                  </div>
                ) : (
                  <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded">
                    ✓ You're on track to reach your goal!
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

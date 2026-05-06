import { BudgetManager } from '../components/BudgetManager';

export default function BudgetsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Budgets</h1>
      <BudgetManager />
    </div>
  );
}

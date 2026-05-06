import IncomeSettings from '../components/IncomeSettings';
import CategoryManager from '../components/CategoryManager';

export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Settings</h1>
      <div className="space-y-6">
        <IncomeSettings />
        <CategoryManager />
      </div>
    </div>
  );
}

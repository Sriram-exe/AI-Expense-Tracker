import AnalyticsDashboard from '../components/AnalyticsDashboard';
import InsightsPanel from '../components/InsightsPanel';

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>
      <div className="space-y-6">
        {/* Analytics Dashboard */}
        <div>
          <AnalyticsDashboard />
        </div>

        {/* AI Insights */}
        <div>
          <InsightsPanel />
        </div>
      </div>
    </div>
  );
}

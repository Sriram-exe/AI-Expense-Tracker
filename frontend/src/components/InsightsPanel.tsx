import { useState, useEffect } from 'react';
import { api } from '../utils/api';

interface Insight {
  id: string;
  type: 'alert' | 'suggestion' | 'pattern';
  priority: 'high' | 'medium' | 'low';
  title: string;
  message: string;
  generatedAt: string;
  isAI?: boolean;
}

const priorityBorder: Record<string, string> = {
  high: 'border-l-4 border-red-400 bg-red-50',
  medium: 'border-l-4 border-yellow-400 bg-yellow-50',
  low: 'border-l-4 border-green-400 bg-green-50',
};

const priorityBadge: Record<string, string> = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-green-100 text-green-700',
};

export default function InsightsPanel() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [aiPowered, setAiPowered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { fetchInsights(); }, []);

  async function fetchInsights() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.insights.list() as any;
      setInsights(data.insights || []);
      setAiPowered(data.aiPowered || false);
    } catch (err: any) {
      setError(err.message || 'Failed to load insights');
    } finally {
      setLoading(false);
    }
  }

  const aiInsights = insights.filter(i => i.isAI);
  const ruleInsights = insights.filter(i => !i.isAI);

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow p-6">
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl shadow p-6">
        <p className="text-red-500 text-sm">{error}</p>
        <button onClick={fetchInsights} className="mt-2 text-sm text-purple-600 hover:underline">Retry</button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow overflow-hidden">
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🤖</span>
            <div>
              <h2 className="text-white font-semibold text-lg">AI Financial Insights</h2>
              <p className="text-purple-200 text-xs">{aiPowered ? 'Powered by Google Gemini' : 'Smart rule-based analysis'}</p>
            </div>
          </div>
          <button onClick={fetchInsights} className="text-purple-200 hover:text-white text-xs border border-purple-400 rounded px-2 py-1 transition">
            Refresh
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {insights.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            <span className="text-4xl block mb-2">📊</span>
            <p className="text-sm">Add some transactions to get personalized insights.</p>
          </div>
        )}

        {aiInsights.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-purple-600 font-semibold text-sm uppercase tracking-wide">✨ AI-Powered Insights</span>
              <span className="bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded-full">Gemini</span>
            </div>
            <div className="space-y-3">
              {aiInsights.map((insight, idx) => (
                <div key={insight.id} className="flex gap-3 p-4 rounded-lg bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200">
                  <span className="text-purple-500 font-bold text-sm mt-0.5 shrink-0">{idx + 1}.</span>
                  <p className="text-gray-700 text-sm leading-relaxed">{insight.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {ruleInsights.length > 0 && (
          <div>
            <p className="text-gray-500 font-semibold text-sm uppercase tracking-wide mb-3">📋 Smart Alerts</p>
            <div className="space-y-3">
              {ruleInsights.map(insight => (
                <div key={insight.id} className={`p-4 rounded-lg ${priorityBorder[insight.priority] || 'border-l-4 border-gray-300 bg-gray-50'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-gray-800 text-sm">{insight.title}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${priorityBadge[insight.priority] || 'bg-gray-100 text-gray-600'}`}>{insight.priority}</span>
                  </div>
                  <p className="text-gray-600 text-sm mt-1">{insight.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

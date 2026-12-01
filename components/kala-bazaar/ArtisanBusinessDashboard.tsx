import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts';
import {
  TrendingUp,
  Package,
  Download,
  Sparkles,
  Send,
  AlertCircle
} from 'lucide-react';
import { apiFetch } from '../../lib/firebase';
import { getArtisanBusinessCoachAI } from '../../services/geminiService';

interface ArtisanBusinessDashboardProps {
  workshopName?: string;
  craftCategories?: string[];
  isAuthenticated: boolean;
  onRequireLogin: () => void;
}

const ArtisanBusinessDashboard: React.FC<ArtisanBusinessDashboardProps> = ({
  workshopName = 'Your Craft Studio',
  craftCategories = [],
  isAuthenticated,
  onRequireLogin
}) => {
  const [summary, setSummary] = useState<{
    totalProducts: number;
    activeListings: number;
    totalOrders: number;
    totalCustomOrders: number;
    grossRevenueInr: number;
    bazaarCommissionRate: number;
    lowStockProducts: number;
  } | null>(null);
  const [monthlySeries, setMonthlySeries] = useState<{ month: string; sales: number; orders: number }[]>([]);
  const [loading, setLoading] = useState(false);

  // Mentor state
  const [question, setQuestion] = useState('How can I price gift sets for festive buyers without losing margin?');
  const [mentorBusy, setMentorBusy] = useState(false);
  const [mentorReply, setMentorReply] = useState<{
    headline: string;
    suggestions: string[];
    packagingChecklist: string[];
    disclaimer: string;
  } | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    apiFetch('/api/bazaar/artisan/analytics')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success) {
          setSummary(data.summary);
          setMonthlySeries(data.monthlySeries || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const handleAskMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    setMentorBusy(true);
    try {
      const res = await getArtisanBusinessCoachAI({
        workshopName,
        craftCategories,
        totalOrders: summary?.totalOrders || 0,
        question
      });
      if (res?.mentor) setMentorReply(res.mentor);
    } finally {
      setMentorBusy(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Workshop Name', workshopName],
      ['Total Products', String(summary?.totalProducts ?? 0)],
      ['Active Listings', String(summary?.activeListings ?? 0)],
      ['Total Orders', String(summary?.totalOrders ?? 0)],
      ['Custom Orders', String(summary?.totalCustomOrders ?? 0)],
      ['Gross Revenue (INR)', String(summary?.grossRevenueInr ?? 0)],
      ['Platform Commission (%)', String(summary?.bazaarCommissionRate ?? 0)],
      ['Low Stock Items', String(summary?.lowStockProducts ?? 0)],
      [],
      ['Period', 'Sales (INR)', 'Orders'],
      ...monthlySeries.map((m) => [m.month, String(m.sales), String(m.orders)])
    ];
    const csvContent = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saarthi-artisan-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
        <Package className="w-8 h-8 text-slate-300 mx-auto" />
        <p className="text-sm font-semibold text-slate-800">
          Sign in to access your Artisan Sales Analytics, CSV exports & Business Mentor.
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Header + Export */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Artisan Business Insights</h2>
            <p className="text-xs text-slate-500">
              {workshopName} · Live order ledger · {summary?.bazaarCommissionRate ?? 0}% marketplace fee
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Ledger
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Gross Earnings</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              ₹{(summary?.grossRevenueInr ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Total Craft Orders</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {(summary?.totalOrders ?? 0) + (summary?.totalCustomOrders ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Active Listings</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {summary?.activeListings ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Low Stock Alerts</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
              {summary?.lowStockProducts ?? 0}
            </p>
          </div>
        </div>

        {/* Recharts Revenue Bar Chart */}
        <div className="h-64 pt-2">
          {loading ? (
            <div className="h-full rounded-xl bg-slate-50 animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="sales" name="Sales (₹)" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Interactive Artisan Business Mentor */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">AI Artisan Business Mentor</h3>
            <p className="text-xs text-slate-500">
              Practical tips on safe packaging, gifting bundles & fair craft pricing
            </p>
          </div>
        </div>

        <form onSubmit={handleAskMentor} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about packaging clayware, wholesale discounts, or custom lead times..."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={mentorBusy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {mentorBusy ? 'Thinking...' : 'Ask Mentor'}
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {mentorReply && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs text-slate-700">
            <p className="text-sm font-bold text-slate-900">{mentorReply.headline}</p>
            <ul className="list-disc pl-5 space-y-1">
              {mentorReply.suggestions.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
            {mentorReply.packagingChecklist?.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <p className="font-semibold text-slate-800 mb-1">Packaging Checklist:</p>
                <p>{mentorReply.packagingChecklist.join(' · ')}</p>
              </div>
            )}
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{mentorReply.disclaimer}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ArtisanBusinessDashboard;

import React, { useState } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid,
  AreaChart,
  Area
} from 'recharts';
import { TrendingUp, AlertTriangle, CheckCircle, ShieldCheck, Calendar, Filter } from 'lucide-react';

interface HazardTrendDay {
  day: string;
  dateStr: string;
  highSeverity: number;
  mediumSeverity: number;
  resolved: number;
  totalLogged: number;
}

// 7-day trend data covering past 6 days + today
const SEVEN_DAY_TREND_DATA: HazardTrendDay[] = [
  { day: 'Sun', dateStr: '01 Nov', highSeverity: 4, mediumSeverity: 7, resolved: 6, totalLogged: 11 },
  { day: 'Mon', dateStr: '02 Nov', highSeverity: 6, mediumSeverity: 9, resolved: 8, totalLogged: 15 },
  { day: 'Tue', dateStr: '03 Nov', highSeverity: 5, mediumSeverity: 6, resolved: 7, totalLogged: 11 },
  { day: 'Wed', dateStr: '04 Nov', highSeverity: 8, mediumSeverity: 5, resolved: 10, totalLogged: 13 },
  { day: 'Thu', dateStr: '05 Nov', highSeverity: 7, mediumSeverity: 8, resolved: 9, totalLogged: 15 },
  { day: 'Fri', dateStr: '06 Nov', highSeverity: 9, mediumSeverity: 6, resolved: 11, totalLogged: 15 },
  { day: 'Today', dateStr: '07 Nov', highSeverity: 6, mediumSeverity: 8, resolved: 5, totalLogged: 14 },
];

import CivicHazardD3Heatmap from './CivicHazardD3Heatmap';

export const CivicHazardTrendChart: React.FC<{ pincode?: string; areaName?: string }> = ({
  pincode = '110091',
  areaName = 'Mayur Vihar, East Delhi'
}) => {
  const [chartType, setChartType] = useState<'heatmap' | 'bar' | 'area'>('heatmap');
  const [filterMode, setFilterMode] = useState<'all' | 'high_only'>('all');

  const totalHigh = SEVEN_DAY_TREND_DATA.reduce((acc, d) => acc + d.highSeverity, 0);
  const totalMedium = SEVEN_DAY_TREND_DATA.reduce((acc, d) => acc + d.mediumSeverity, 0);
  const totalResolved = SEVEN_DAY_TREND_DATA.reduce((acc, d) => acc + d.resolved, 0);
  const resolutionRate = Math.round((totalResolved / (totalHigh + totalMedium)) * 100);

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <TrendingUp size={16} />
            </div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight">
              7-Day Civic Hazards Trend & Escalation Log
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            Real-time Swachhata AI telemetry across Mayur Vihar, Trilokpuri & East Delhi Ward 44
          </p>
        </div>

        {/* Chart View Toggles */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setChartType('heatmap')}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer flex items-center gap-1 ${
              chartType === 'heatmap' ? 'bg-red-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>🔥 D3 Heatmap</span>
          </button>
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer ${
              chartType === 'bar' ? 'bg-[#0B2447] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Stacked Bars
          </button>
          <button
            type="button"
            onClick={() => setChartType('area')}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-black uppercase transition-all cursor-pointer ${
              chartType === 'area' ? 'bg-[#0B2447] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Area Flow
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-2xl">
          <span className="text-[9px] font-black uppercase text-red-700 block">High Severity</span>
          <span className="text-base font-black text-red-950 font-mono">{totalHigh}</span>
          <span className="text-[9px] text-red-600 block">Dengue & Biohazards</span>
        </div>

        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-2xl">
          <span className="text-[9px] font-black uppercase text-amber-800 block">Medium Sludge</span>
          <span className="text-base font-black text-amber-950 font-mono">{totalMedium}</span>
          <span className="text-[9px] text-amber-600 block">Drain / Spills</span>
        </div>

        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl">
          <span className="text-[9px] font-black uppercase text-emerald-700 block">SLA Cleared</span>
          <span className="text-base font-black text-emerald-950 font-mono">{totalResolved} ({resolutionRate}%)</span>
          <span className="text-[9px] text-emerald-600 block">Govt & Promates</span>
        </div>
      </div>

      {/* Visualization Container: D3 Heatmap or Recharts */}
      {chartType === 'heatmap' ? (
        <CivicHazardD3Heatmap pincode={pincode} areaName={areaName} />
      ) : (
        <div className="w-full h-56 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
            <BarChart
              data={SEVEN_DAY_TREND_DATA}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis 
                dataKey="day" 
                tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} 
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 10, fill: '#64748b' }} 
                axisLine={false}
                tickLine={false}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderRadius: '16px',
                  border: 'none',
                  color: '#fff',
                  fontSize: '11px',
                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)'
                }}
                labelStyle={{ fontWeight: 'bold', color: '#f8fafc', marginBottom: '4px' }}
                formatter={(val: any, name: any) => {
                  if (name === 'highSeverity') return [val, '🔴 High Severity (Vector/Biohazard)'];
                  if (name === 'mediumSeverity') return [val, '🟡 Medium Severity (Drain/Debris)'];
                  if (name === 'resolved') return [val, '🟢 Cleared & Verified'];
                  return [val, name];
                }}
              />
              <Legend 
                verticalAlign="top" 
                align="right"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '10px', paddingBottom: '8px' }}
                formatter={(value) => {
                  if (value === 'highSeverity') return 'High Severity';
                  if (value === 'mediumSeverity') return 'Medium';
                  if (value === 'resolved') return 'Resolved';
                  return value;
                }}
              />
              <Bar dataKey="highSeverity" name="highSeverity" fill="#ef4444" radius={[4, 4, 0, 0]} stackId="a" />
              <Bar dataKey="mediumSeverity" name="mediumSeverity" fill="#f59e0b" radius={[4, 4, 0, 0]} stackId="a" />
              <Bar dataKey="resolved" name="resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          ) : (
            <AreaChart
              data={SEVEN_DAY_TREND_DATA}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05}/>
                </linearGradient>
                <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis 
                dataKey="day" 
                tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} 
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 10, fill: '#64748b' }} 
                axisLine={false}
                tickLine={false}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderRadius: '16px',
                  border: 'none',
                  color: '#fff',
                  fontSize: '11px'
                }}
              />
              <Legend 
                verticalAlign="top" 
                align="right"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '10px', paddingBottom: '8px' }}
              />
              <Area type="monotone" dataKey="highSeverity" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorHigh)" name="High Severity" />
              <Area type="monotone" dataKey="resolved" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorResolved)" name="Resolved" />
            </AreaChart>
          )}
        </ResponsiveContainer>
        </div>
      )}

      {/* Footer Info */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
        <span className="flex items-center gap-1">
          <Calendar size={11} className="text-slate-400" />
          <span>7-Day Cycle: 01 Nov - 07 Nov 2026</span>
        </span>
        <span className="font-bold text-slate-700">
          Govt 7-Day SLA Enforcement Active
        </span>
      </div>
    </div>
  );
};

export default CivicHazardTrendChart;

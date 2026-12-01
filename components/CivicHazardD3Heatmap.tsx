import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Flame, ShieldAlert, CheckCircle2, MapPin, RefreshCw, Info, Calendar, Zap, AlertTriangle } from 'lucide-react';

export interface PincodeHeatmapCell {
  dayIndex: number;
  dayLabel: string;
  dateStr: string;
  zone: string;
  zoneCode: string;
  hazardCount: number;
  severityScore: number; // 0 (calm) to 100 (critical outbreak)
  criticalCount: number;
  resolvedCount: number;
  dominantCategory: string;
  status: 'critical' | 'escalated' | 'monitored' | 'resolved';
}

interface Props {
  pincode?: string;
  areaName?: string;
  onSelectZone?: (zone: string, cell: PincodeHeatmapCell) => void;
}

// 7-day labels
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
const DATES = ['05 Nov', '06 Nov', '07 Nov', '08 Nov', '09 Nov', '10 Nov', '11 Nov'];

// Sub-sectors within user's pincode (Mayur Vihar 110091)
const ZONES_110091 = [
  { name: 'Pocket 1 Residential', code: 'PKT-1', defaultCat: 'Water Pipeline Seepage' },
  { name: 'Pocket 2 Market & Drains', code: 'PKT-2', defaultCat: 'Stagnant Stormwater' },
  { name: 'Pocket 4 Commercial Hub', code: 'PKT-4', defaultCat: 'Overflowing Refuse' },
  { name: 'Trilokpuri Arterial Drain', code: 'TRL-DR', defaultCat: 'Choked Municipal Sewer' },
  { name: 'Mayur Vihar Phase-1 Metro', code: 'MTR-STN', defaultCat: 'Overhead Wire Sparking' },
  { name: 'Chilla Gaon Dairy Belt', code: 'CHL-GN', defaultCat: 'Biohazard Waste Pile' },
];

function generatePincodeHeatmapData(pincode: string): PincodeHeatmapCell[] {
  const cells: PincodeHeatmapCell[] = [];

  ZONES_110091.forEach((z, zIdx) => {
    DAYS.forEach((day, dIdx) => {
      // Create realistic escalation trends leading up to recent days
      const isRecent = dIdx >= 4;
      const baseCount = (zIdx % 2 === 0 ? 3 : 5) + (isRecent ? Math.floor((dIdx - 3) * 2.2) : 1);
      const criticalCount = Math.max(0, Math.floor(baseCount * 0.35 + (z.code === 'TRL-DR' ? 2 : 0)));
      const resolvedCount = Math.max(1, Math.floor(baseCount * 0.55));
      const severityScore = Math.min(98, Math.round((criticalCount * 22) + (baseCount * 6) + (zIdx * 5)));

      let status: 'critical' | 'escalated' | 'monitored' | 'resolved' = 'monitored';
      if (severityScore >= 75) status = 'critical';
      else if (severityScore >= 45) status = 'escalated';
      else if (resolvedCount >= baseCount - 1) status = 'resolved';

      cells.push({
        dayIndex: dIdx,
        dayLabel: day,
        dateStr: DATES[dIdx],
        zone: z.name,
        zoneCode: z.code,
        hazardCount: baseCount,
        severityScore,
        criticalCount,
        resolvedCount,
        dominantCategory: z.defaultCat,
        status
      });
    });
  });

  return cells;
}

export const CivicHazardD3Heatmap: React.FC<Props> = ({
  pincode = '110091',
  areaName = 'Mayur Vihar, East Delhi',
  onSelectZone
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeCell, setActiveCell] = useState<PincodeHeatmapCell | null>(null);
  const [currentPincode, setCurrentPincode] = useState<string>(pincode);
  const [viewMetric, setViewMetric] = useState<'severity' | 'count'>('severity');
  const [data, setData] = useState<PincodeHeatmapCell[]>(() => generatePincodeHeatmapData(pincode));

  useEffect(() => {
    setData(generatePincodeHeatmapData(currentPincode));
  }, [currentPincode]);

  // Render D3 Heatmap
  useEffect(() => {
    if (!svgRef.current || !data.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 28, right: 18, bottom: 32, left: 135 };
    const width = 560 - margin.left - margin.right;
    const height = 230 - margin.top - margin.bottom;

    const g = svg
      .attr('viewBox', `0 0 560 230`)
      .attr('preserveAspectRatio', 'xMidYMid meet')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Unique zones and days
    const zones = ZONES_110091.map(z => z.name);

    // D3 Scales
    const xScale = d3.scaleBand()
      .domain(DAYS)
      .range([0, width])
      .padding(0.08);

    const yScale = d3.scaleBand()
      .domain(zones)
      .range([0, height])
      .padding(0.09);

    // Color Scales: Continuous interpolation for smooth high-contrast visualization
    const severityColorScale = d3.scaleSequential()
      .interpolator(d3.interpolateRgbBasis(['#ecfdf5', '#fef08a', '#f97316', '#dc2626', '#7f1d1d']))
      .domain([0, 100]);

    const countColorScale = d3.scaleSequential()
      .interpolator(d3.interpolateRgbBasis(['#eff6ff', '#93c5fd', '#3b82f6', '#1d4ed8', '#1e1b4b']))
      .domain([0, 16]);

    // X Axis (Days)
    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale).tickSize(0))
      .call(axis => axis.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#64748b')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .attr('dy', '12px');

    // Date sub-labels on X-Axis
    DAYS.forEach((day, idx) => {
      const x = (xScale(day) || 0) + xScale.bandwidth() / 2;
      g.append('text')
        .attr('x', x)
        .attr('y', height + 24)
        .attr('text-anchor', 'middle')
        .attr('fill', '#94a3b8')
        .attr('font-size', '8px')
        .attr('font-weight', '600')
        .text(DATES[idx]);
    });

    // Y Axis (Sub-sectors in Pincode)
    g.append('g')
      .call(d3.axisLeft(yScale).tickSize(0))
      .call(axis => axis.select('.domain').remove())
      .selectAll('text')
      .attr('fill', '#1e293b')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .attr('dx', '-6px');

    // Heatmap Cells
    const cells = g.selectAll<SVGGElement, PincodeHeatmapCell>('.heatmap-cell')
      .data(data)
      .enter()
      .append('g')
      .attr('class', 'heatmap-cell')
      .attr('transform', (d: PincodeHeatmapCell) => `translate(${xScale(d.dayLabel)},${yScale(d.zone)})`);

    cells.append('rect')
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('ry', 4)
      .attr('fill', (d: PincodeHeatmapCell) => viewMetric === 'severity' ? severityColorScale(d.severityScore) : countColorScale(d.hazardCount))
      .attr('stroke', (d: PincodeHeatmapCell) => (activeCell && activeCell.zone === d.zone && activeCell.dayIndex === d.dayIndex) ? '#0f172a' : '#ffffff')
      .attr('stroke-width', (d: PincodeHeatmapCell) => (activeCell && activeCell.zone === d.zone && activeCell.dayIndex === d.dayIndex) ? 2.5 : 1)
      .style('cursor', 'pointer')
      .style('transition', 'all 0.15s ease')
      .on('mouseenter', function (event, d: PincodeHeatmapCell) {
        d3.select(this)
          .attr('stroke', '#0f172a')
          .attr('stroke-width', 2.5);
        setActiveCell(d);
        onSelectZone?.(d.zone, d);
      })
      .on('mouseleave', function (event, d: PincodeHeatmapCell) {
        if (!activeCell || activeCell.zone !== d.zone || activeCell.dayIndex !== d.dayIndex) {
          d3.select(this)
            .attr('stroke', '#ffffff')
            .attr('stroke-width', 1);
        }
      })
      .on('click', function (event, d: PincodeHeatmapCell) {
        setActiveCell(d);
        onSelectZone?.(d.zone, d);
      });

    // Cell Count/Severity Badges inside Heatmap rects
    cells.append('text')
      .attr('x', xScale.bandwidth() / 2)
      .attr('y', yScale.bandwidth() / 2 + 3.5)
      .attr('text-anchor', 'middle')
      .attr('fill', (d: PincodeHeatmapCell) => {
        const val = viewMetric === 'severity' ? d.severityScore : d.hazardCount;
        return val > 55 ? '#ffffff' : '#0f172a';
      })
      .attr('font-size', '9px')
      .attr('font-weight', '900')
      .attr('font-family', 'monospace')
      .attr('pointer-events', 'none')
      .text((d: PincodeHeatmapCell) => viewMetric === 'severity' ? `${d.severityScore}` : `${d.hazardCount}`);

    // Set initial active cell to Today in Trilokpuri Arterial Drain (Hotspot)
    const todayDrain = data.find(c => c.zoneCode === 'TRL-DR' && c.dayLabel === 'Today');
    if (todayDrain && !activeCell) {
      setActiveCell(todayDrain);
    }
  }, [data, viewMetric, activeCell]);

  const totalIncidents = data.reduce((acc, c) => acc + c.hazardCount, 0);
  const criticalCount = data.reduce((acc, c) => acc + c.criticalCount, 0);
  const resolvedCount = data.reduce((acc, c) => acc + c.resolvedCount, 0);
  const activeHotspots = ZONES_110091.filter(z => {
    const today = data.find(c => c.zone === z.name && c.dayLabel === 'Today');
    return today && today.severityScore >= 65;
  }).length;

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-slate-200/90 shadow-sm space-y-3.5">
      {/* Heatmap Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-amber-600 text-white flex items-center justify-center shadow-xs">
              <Flame size={17} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                  7-Day Escalation Heatmap (D3.js)
                </h3>
                <span className="text-[10px] font-mono font-black bg-red-100 text-red-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <MapPin size={10} />
                  <span>PIN {currentPincode}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                {areaName} • Real-time municipal escalation grid
              </p>
            </div>
          </div>
        </div>

        {/* Metric Toggles & Pincode Switcher */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMetric('severity')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                viewMetric === 'severity' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Severity (0-100)
            </button>
            <button
              type="button"
              onClick={() => setViewMetric('count')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer ${
                viewMetric === 'count' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Incident Count
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const nextPin = currentPincode === '110091' ? '110092' : '110091';
              setCurrentPincode(nextPin);
            }}
            className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-all cursor-pointer"
            title="Refresh local sector telemetry"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="p-2 bg-slate-50 rounded-xl border border-slate-200">
          <span className="text-[9px] font-bold text-slate-500 uppercase block">Total Logged</span>
          <span className="text-sm font-black text-slate-900 font-mono">{totalIncidents}</span>
        </div>
        <div className="p-2 bg-red-50 rounded-xl border border-red-200">
          <span className="text-[9px] font-bold text-red-700 uppercase block">Critical Outbreaks</span>
          <span className="text-sm font-black text-red-900 font-mono">{criticalCount}</span>
        </div>
        <div className="p-2 bg-emerald-50 rounded-xl border border-emerald-200">
          <span className="text-[9px] font-bold text-emerald-700 uppercase block">Resolved SLA</span>
          <span className="text-sm font-black text-emerald-900 font-mono">{resolvedCount}</span>
        </div>
        <div className="p-2 bg-amber-50 rounded-xl border border-amber-200">
          <span className="text-[9px] font-bold text-amber-800 uppercase block">Active Hotspots</span>
          <span className="text-sm font-black text-amber-900 font-mono">{activeHotspots} Sectors</span>
        </div>
      </div>

      {/* D3 Heatmap SVG Canvas */}
      <div ref={containerRef} className="w-full overflow-x-auto bg-slate-50/70 rounded-2xl p-2 border border-slate-200 no-scrollbar">
        <svg ref={svgRef} className="w-full max-w-[560px] mx-auto block min-w-[420px]" />
      </div>

      {/* Heatmap Legend */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 px-1 pt-0.5">
        <div className="flex items-center gap-1.5">
          <span className="font-bold uppercase tracking-wider text-[9px]">Escalation Level:</span>
          <div className="flex items-center gap-1">
            <span className="w-3.5 h-2.5 rounded-xs bg-[#ecfdf5] border border-slate-200" title="Low / Calm" />
            <span className="w-3.5 h-2.5 rounded-xs bg-[#fef08a]" title="Moderate" />
            <span className="w-3.5 h-2.5 rounded-xs bg-[#f97316]" title="High" />
            <span className="w-3.5 h-2.5 rounded-xs bg-[#dc2626]" title="Severe Alert" />
            <span className="w-3.5 h-2.5 rounded-xs bg-[#7f1d1d]" title="Critical Outbreak" />
          </div>
          <span className="text-[9px] font-semibold text-slate-400 ml-0.5">Calm ➔ Critical</span>
        </div>

        <span className="text-[9px] font-mono text-slate-500 font-bold">
          Tap any cell to inspect escalation protocol
        </span>
      </div>

      {/* Active Cell Inspector Drawer */}
      {activeCell && (
        <div className="p-3 bg-gradient-to-r from-slate-900 to-slate-950 text-white rounded-2xl space-y-2 animate-in fade-in duration-200 border border-slate-800 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-amber-300">{activeCell.zone}</span>
                <span className="text-[9px] font-mono bg-white/10 px-1.5 py-0.2 rounded text-slate-300">
                  {activeCell.dayLabel} ({activeCell.dateStr})
                </span>
                <span className={`text-[9px] font-black uppercase px-2 py-0.2 rounded-full ${
                  activeCell.status === 'critical' ? 'bg-red-500 text-white' :
                  activeCell.status === 'escalated' ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-white'
                }`}>
                  {activeCell.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 font-medium">
                Dominant Hazard: <strong>{activeCell.dominantCategory}</strong>
              </p>
            </div>

            <div className="text-right flex-shrink-0">
              <span className="text-xs font-black font-mono text-red-400 block">
                {activeCell.severityScore} / 100
              </span>
              <span className="text-[9px] text-slate-400 uppercase font-semibold">Severity Index</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1 border-t border-slate-800">
            <div>
              <span className="text-[9px] text-slate-400 block uppercase font-bold">Reported</span>
              <span className="font-mono font-black text-white">{activeCell.hazardCount} issues</span>
            </div>
            <div>
              <span className="text-[9px] text-red-400 block uppercase font-bold">Urgent Action</span>
              <span className="font-mono font-black text-red-300">{activeCell.criticalCount} priority</span>
            </div>
            <div>
              <span className="text-[9px] text-emerald-400 block uppercase font-bold">Resolved</span>
              <span className="font-mono font-black text-emerald-300">{activeCell.resolvedCount} completed</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CivicHazardD3Heatmap;

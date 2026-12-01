import { useState } from 'react';
import { motion } from 'motion/react';
import type { AggregatedAnalytics } from '../types/index.ts';

interface AnalyticsPanelProps {
  analytics: AggregatedAnalytics | null;
  loading: boolean;
  onRefresh: () => void;
}

export function AnalyticsPanel({ analytics, loading, onRefresh }: AnalyticsPanelProps) {
  const [hoveredHour, setHoveredHour] = useState<{
    hour: number;
    hits: number;
    criticalHits: number;
  } | null>(null);

  if (loading && !analytics) {
    return (
      <div className="p-8 bg-white border border-[#E4E7EC] rounded-xl text-sm text-[#475467]">
        Running MongoDB Aggregation Pipelines...
      </div>
    );
  }

  if (!analytics) return null;

  const maxEndpointHits = Math.max(1, ...analytics.topEndpoints.map((e) => e.hits));
  const maxHourHits = Math.max(1, ...analytics.hourlyHeatmap.map((h) => h.hits));
  const maxVectorCount = Math.max(1, ...analytics.vectorBreakdown.map((v) => v.count));

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#475467]">Total Traps Triggered</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101828] mt-1">
            {analytics.summary.totalIntrusions}
          </p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#475467]">Unique Attacker IPs</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-600 mt-1">
            {analytics.summary.uniqueAttackers}
          </p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#475467]">Contained / Blocked</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
            {analytics.summary.blockedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-4">
          <p className="text-xs font-medium text-[#475467]">Mean Tarpit Stall</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#101828] mt-1">
            {analytics.summary.avgTarpitMs}ms
          </p>
        </div>
      </div>

      {/* 24-Hour Time-of-Day Heatmap */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#101828]">
              24-Hour UTC Attack Activity Heatmap
            </h2>
            <p className="text-xs text-[#475467] mt-0.5">
              {hoveredHour
                ? `${String(hoveredHour.hour).padStart(2, '0')}:00–${String(hoveredHour.hour).padStart(2, '0')}:59 UTC · ${hoveredHour.hits} captured probes (${hoveredHour.criticalHits} critical)`
                : 'Aggregated via MongoDB $group on hourOfDay — hover any hour cell to inspect volume'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D0D5DD] text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] cursor-pointer"
          >
            Re-run Pipeline
          </button>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 lg:grid-cols-24 gap-1.5">
          {analytics.hourlyHeatmap.map((slot) => {
            const ratio = slot.hits / maxHourHits;
            const bgClass =
              slot.hits === 0
                ? 'bg-[#F9FAFB] border-[#E4E7EC] text-[#98A2B3]'
                : ratio > 0.7
                  ? 'bg-rose-600 border-rose-700 text-white'
                  : ratio > 0.35
                    ? 'bg-amber-500 border-amber-600 text-white'
                    : 'bg-amber-100 border-amber-300 text-amber-900';
            return (
              <div
                key={slot.hour}
                onMouseEnter={() => setHoveredHour(slot)}
                onMouseLeave={() => setHoveredHour(null)}
                className={`border rounded-md py-2.5 px-1 text-center transition-transform hover:-translate-y-0.5 cursor-default ${bgClass}`}
              >
                <div className="font-mono tabular-nums text-[10px] opacity-85">
                  {String(slot.hour).padStart(2, '0')}h
                </div>
                <div className="font-mono tabular-nums text-xs font-bold mt-0.5">
                  {slot.hits}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Decoys + Vector Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#101828] mb-1">
            Top Targeted Decoy Endpoints
          </h3>
          <p className="text-xs text-[#475467] mb-4">
            MongoDB $group + $addToSet unique attacker correlation by route path
          </p>

          <div className="space-y-3">
            {analytics.topEndpoints.map((ep) => (
              <div key={ep.path} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-mono text-[#101828] font-medium truncate">{ep.path}</span>
                  <span className="font-mono tabular-nums text-[#475467] shrink-0">
                    {ep.hits} hits · {ep.uniqueAttackers} IPs
                  </span>
                </div>
                <div className="w-full h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: ep.hits / maxEndpointHits }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    style={{ originX: 0 }}
                    className="h-full w-full bg-[#101828] rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#101828] mb-1">
            Attack Vector Distribution
          </h3>
          <p className="text-xs text-[#475467] mb-4">
            Classified payload signatures across all honeypot interactions
          </p>

          <div className="space-y-3">
            {analytics.vectorBreakdown.map((item) => (
              <div key={item.vector} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-[#101828] font-medium">{item.vector}</span>
                  <span className="font-mono tabular-nums text-[#475467]">{item.count}</span>
                </div>
                <div className="w-full h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: item.count / maxVectorCount }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    style={{ originX: 0 }}
                    className="h-full w-full bg-rose-600 rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Aggregation by ASN & Country */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC]">
          <h3 className="text-sm font-semibold text-[#101828]">
            Attack Frequency by ASN &amp; Country
          </h3>
          <p className="text-xs text-[#475467] mt-0.5">
            MongoDB multi-key $group aggregation sorted by total trap volume
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4E7EC] text-[11px] font-semibold text-[#475467] bg-[#F9FAFB]">
                <th className="py-2.5 px-4">Country</th>
                <th className="py-2.5 px-4">ASN</th>
                <th className="py-2.5 px-4">Network / ISP</th>
                <th className="py-2.5 px-4 text-right">Hits</th>
                <th className="py-2.5 px-4 text-right">Avg AI Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {analytics.byAsnCountry.map((row) => (
                <tr key={`${row.countryCode}-${row.asn}`} className="hover:bg-[#F9FAFB]">
                  <td className="py-2.5 px-4 text-[#101828] font-medium">
                    {row.country} <span className="text-[#667085] font-mono">({row.countryCode})</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-rose-600 font-semibold">{row.asn}</td>
                  <td className="py-2.5 px-4 text-[#475467]">{row.isp}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#101828] font-bold">
                    {row.hits}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#475467]">
                    {row.avgSeverity > 0 ? `${row.avgSeverity}/10` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

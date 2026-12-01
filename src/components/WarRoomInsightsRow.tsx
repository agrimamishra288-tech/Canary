import { useState } from 'react';
import { motion } from 'motion/react';
import { Cpu, Flame, ArrowRight } from 'lucide-react';
import type { AggregatedAnalytics, IntrusionEventItem, UserRole } from '../types/index.ts';

interface WarRoomInsightsRowProps {
  analytics: AggregatedAnalytics | null;
  events: IntrusionEventItem[];
  userRole: UserRole;
  onInspectEvent: (ev: IntrusionEventItem) => void;
  onAnalyzeWithAi: (eventId: string) => Promise<void>;
  onBlockIp: (ev: IntrusionEventItem) => Promise<void>;
  onOpenAnalytics: () => void;
}

export function WarRoomInsightsRow({
  analytics,
  events,
  userRole,
  onInspectEvent,
  onAnalyzeWithAi,
  onBlockIp,
  onOpenAnalytics,
}: WarRoomInsightsRowProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Pick the latest event with an AI brief, or fallback to the very latest event
  const latestWithAi = events.find((e) => Boolean(e.aiAnalysis)) || events[0] || null;
  const hourly = analytics?.hourlyHeatmap || [];
  const maxHourHits = Math.max(1, ...hourly.map((h) => h.hits));
  const topEndpoints = (analytics?.topEndpoints || []).slice(0, 4);
  const maxEndpointHits = Math.max(1, ...topEndpoints.map((e) => e.hits));

  const handleAnalyze = async () => {
    if (!latestWithAi) return;
    setAiError(null);
    setAnalyzing(true);
    try {
      await onAnalyzeWithAi(latestWithAi._id);
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBlock = async () => {
    if (!latestWithAi) return;
    setAiError(null);
    setBlocking(true);
    try {
      await onBlockIp(latestWithAi);
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setBlocking(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* Left: 24h Attack Tempo + Top Decoy Targets (7 cols) */}
      <div className="xl:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div>
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#101828]">
                24-Hour Attack Tempo &amp; Top Decoy Targets
              </h3>
              <p className="text-xs text-[#475467] mt-0.5">
                Live MongoDB Aggregation Pipeline breakdown across UTC hours and endpoints
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="text-xs font-semibold text-[#101828] hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Full Analytics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 24-Bar UTC Tempo Sparkchart */}
          <div className="p-3.5 rounded-xl bg-[#FAFAFB] border border-[#E4E7EC]">
            <div className="flex items-end justify-between gap-1 h-24">
              {hourly.map((slot) => {
                const pct = slot.hits === 0 ? 6 : Math.max(14, Math.round((slot.hits / maxHourHits) * 100));
                const isHot = slot.hits > 0 && slot.hits >= maxHourHits * 0.65;
                return (
                  <div
                    key={slot.hour}
                    title={`${String(slot.hour).padStart(2, '0')}:00 UTC · ${slot.hits} hits`}
                    className="flex-1 h-full flex flex-col justify-end group"
                  >
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: pct / 100 }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      style={{ originY: 1 }}
                      className={`w-full h-full rounded-t-sm transition-colors ${
                        slot.hits === 0
                          ? 'bg-[#E4E7EC]'
                          : isHot
                            ? 'bg-rose-600'
                            : 'bg-[#101828]'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-[#667085]">
              <span>00:00 UTC</span>
              <span>06:00</span>
              <span>12:00</span>
              <span>18:00</span>
              <span>23:00 UTC</span>
            </div>
          </div>
        </div>

        {/* Top 4 Targeted Decoys */}
        <div className="mt-5 space-y-2.5">
          {topEndpoints.map((ep) => (
            <div key={ep.path} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-mono text-[#101828] font-medium truncate">{ep.path}</span>
                <span className="font-mono tabular-nums text-[#475467] shrink-0">
                  {ep.hits} hits · {ep.uniqueAttackers} IPs
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-600 rounded-full transition-all duration-300"
                  style={{ width: `${Math.round((ep.hits / maxEndpointHits) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: AI Threat Intelligence Spotlight (5 cols) */}
      <div className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col justify-between shadow-xs">
        <div>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-rose-600" />
              <h3 className="text-sm font-semibold text-[#101828]">
                Gemini AI Threat Brief
              </h3>
            </div>
            {latestWithAi && (
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={analyzing}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer disabled:opacity-50"
              >
                {analyzing ? 'Analyzing...' : latestWithAi.aiAnalysis ? 'Refresh Brief' : 'Classify Latest'}
              </button>
            )}
          </div>

          {aiError && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {aiError}
            </div>
          )}

          {latestWithAi?.aiAnalysis ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-rose-600">
                  {latestWithAi.aiAnalysis.mitreTechniqueId} ·{' '}
                  {latestWithAi.aiAnalysis.mitreTechniqueName}
                </span>
                <span className="font-mono tabular-nums font-bold text-[#101828]">
                  {latestWithAi.aiAnalysis.severityScore}/10
                </span>
              </div>

              {/* 10-Segment Severity Meter */}
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const active = idx < (latestWithAi.aiAnalysis?.severityScore || 0);
                  return (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-full ${
                        !active
                          ? 'bg-[#E4E7EC]'
                          : (latestWithAi.aiAnalysis?.severityScore || 0) >= 8
                            ? 'bg-rose-600'
                            : 'bg-amber-500'
                      }`}
                    />
                  );
                })}
              </div>

              <p className="text-xs text-[#344054] leading-relaxed">
                {latestWithAi.aiAnalysis.summary}
              </p>

              <div className="p-3 rounded-lg bg-[#0B111D] font-mono text-[11px] text-emerald-300 overflow-x-auto">
                {latestWithAi.aiAnalysis.suggestedFirewallRule}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-[#FAFAFB] border border-[#E4E7EC] text-xs text-[#475467]">
              No AI brief on the latest probe yet. Click <strong>Classify Latest</strong> to send
              captured payload telemetry to Gemini for MITRE ATT&amp;CK scoring.
            </div>
          )}
        </div>

        {latestWithAi && (
          <div className="mt-4 pt-3.5 border-t border-[#E4E7EC] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onInspectEvent(latestWithAi)}
              className="text-xs font-semibold text-[#101828] hover:text-rose-600 cursor-pointer"
            >
              Inspect {latestWithAi.eventId} Payload →
            </button>

            {userRole === 'admin' && !latestWithAi.blockedByFirewall && (
              <button
                type="button"
                onClick={handleBlock}
                disabled={blocking}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Flame className="w-3.5 h-3.5" />
                {blocking ? 'Blocking...' : `Block ${latestWithAi.sourceIp}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

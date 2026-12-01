import { useMemo, useState } from 'react';
import { AlertTriangle, Cpu, Flame, Search, Trash2, X } from 'lucide-react';
import type { IntrusionEventItem, UserRole } from '../types/index.ts';

interface IntrusionFeedProps {
  events: IntrusionEventItem[];
  selectedEvent: IntrusionEventItem | null;
  onSelectEvent: (ev: IntrusionEventItem | null) => void;
  onAnalyzeWithAi: (eventId: string) => Promise<void>;
  onUpdateStatus: (eventId: string, status: IntrusionEventItem['status']) => Promise<void>;
  onBlockIp: (ev: IntrusionEventItem) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  userRole: UserRole;
  compact?: boolean;
}

const VECTORS = [
  'All',
  'SQLi',
  'XSS',
  'Canary Token Leak',
  'Credential Stuffing',
  'Path Traversal',
  'Command Injection',
  'Reconnaissance',
];

export function IntrusionFeed({
  events,
  selectedEvent,
  onSelectEvent,
  onAnalyzeWithAi,
  onUpdateStatus,
  onBlockIp,
  onDeleteEvent,
  userRole,
  compact = false,
}: IntrusionFeedProps) {
  const [search, setSearch] = useState('');
  const [vectorFilter, setVectorFilter] = useState('All');
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (vectorFilter !== 'All' && ev.attackVector !== vectorFilter) return false;
      if (!q) return true;
      return (
        ev.sourceIp.toLowerCase().includes(q) ||
        ev.path.toLowerCase().includes(q) ||
        ev.eventId.toLowerCase().includes(q) ||
        ev.country.toLowerCase().includes(q) ||
        ev.asn.toLowerCase().includes(q) ||
        ev.payload.toLowerCase().includes(q)
      );
    });
  }, [events, search, vectorFilter]);

  const displayed = compact ? filtered.slice(0, 12) : filtered;

  const handleAnalyze = async (id: string) => {
    setAiError(null);
    setActionMsg(null);
    setAnalyzingId(id);
    try {
      await onAnalyzeWithAi(id);
      setActionMsg('MITRE ATT&CK brief updated from Gemini.');
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleBlock = async (ev: IntrusionEventItem) => {
    setAiError(null);
    setActionMsg(null);
    try {
      await onBlockIp(ev);
      setActionMsg(`Perimeter rule activated for ${ev.sourceIp}.`);
    } catch (err) {
      setAiError((err as Error).message);
    }
  };

  const severityTone = (ev: IntrusionEventItem) => {
    const score = ev.aiAnalysis?.severityScore ?? 0;
    if (ev.blockedByFirewall || score >= 9 || ev.attackVector === 'Canary Token Leak') {
      return 'text-rose-600 font-semibold';
    }
    if (score >= 7 || ev.attackVector === 'SQLi' || ev.attackVector === 'Command Injection') {
      return 'text-amber-600 font-semibold';
    }
    return 'text-[#344054] font-medium';
  };

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
      {/* Header & Controls */}
      <div className="px-5 py-4 border-b border-[#E4E7EC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#101828]">
            Captured Intrusion Telemetry
          </h2>
          <p className="text-xs text-[#475467] mt-0.5">
            Click any intercepted request to inspect headers, raw payload, and AI threat intelligence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter IP, endpoint, payload..."
              className="pl-8 pr-3 py-1.5 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828] w-56"
            />
          </div>

          <select
            value={vectorFilter}
            onChange={(e) => setVectorFilter(e.target.value)}
            aria-label="Filter by attack vector"
            className="px-3 py-1.5 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
          >
            {VECTORS.map((v) => (
              <option key={v} value={v}>
                Vector: {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* High-Density Telemetry Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E4E7EC] text-[11px] font-semibold text-[#475467] bg-[#F9FAFB]">
              <th className="py-2.5 px-4 whitespace-nowrap">Event</th>
              <th className="py-2.5 px-4 whitespace-nowrap">Source IP &amp; ASN</th>
              <th className="py-2.5 px-4 whitespace-nowrap">Decoy Target</th>
              <th className="py-2.5 px-4 whitespace-nowrap">Vector</th>
              <th className="py-2.5 px-4 whitespace-nowrap">MITRE / Severity</th>
              <th className="py-2.5 px-4 text-right whitespace-nowrap">Tarpit</th>
              <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E7EC] text-xs">
            {displayed.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 px-4 text-center text-[#667085]">
                  No intrusion events match the current filter. Trigger a probe to populate live telemetry.
                </td>
              </tr>
            ) : (
              displayed.map((ev) => {
                const isSelected = selectedEvent?._id === ev._id;
                return (
                  <tr
                    key={ev._id}
                    onClick={() => {
                      setAiError(null);
                      setActionMsg(null);
                      onSelectEvent(ev);
                    }}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-rose-50/70' : 'hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#101828] whitespace-nowrap">
                      <div className="font-semibold">{ev.eventId}</div>
                      <div className="text-[11px] text-[#667085]">
                        {new Date(ev.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums text-[#101828] font-medium">
                        {ev.sourceIp}
                      </div>
                      <div className="text-[11px] text-[#667085]">
                        {ev.countryCode} · {ev.asn}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#101828] whitespace-nowrap">
                      <span className="text-rose-600 font-semibold mr-1.5">{ev.method}</span>
                      <span>{ev.path}</span>
                    </td>
                    <td className={`py-2.5 px-4 whitespace-nowrap ${severityTone(ev)}`}>
                      {ev.attackVector}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {ev.aiAnalysis?.mitreTechniqueId ? (
                        <div>
                          <span className="font-mono font-semibold text-[#101828]">
                            {ev.aiAnalysis.mitreTechniqueId}
                          </span>
                          <span className="text-[#98A2B3] mx-1.5">·</span>
                          <span className={severityTone(ev)}>
                            {ev.aiAnalysis.severityLabel} ({ev.aiAnalysis.severityScore}/10)
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#667085]">Click to analyze</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#475467] whitespace-nowrap">
                      {ev.tarpitDurationMs}ms
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={
                          ev.blockedByFirewall || ev.status === 'Contained'
                            ? 'text-emerald-700 font-semibold'
                            : ev.status === 'Investigating'
                              ? 'text-amber-700 font-semibold'
                              : 'text-[#475467]'
                        }
                      >
                        {ev.blockedByFirewall ? 'Blocked' : ev.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Slide-Over Payload & AI Threat Inspector */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
          <div className="w-full max-w-xl bg-white border-l border-[#E4E7EC] h-full overflow-y-auto p-6 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
                <div>
                  <div className="text-xs text-[#667085] font-mono tabular-nums">
                    {selectedEvent.eventId} · {new Date(selectedEvent.timestamp).toLocaleString()}
                  </div>
                  <h3 className="text-lg font-bold text-[#101828] mt-1 font-mono">
                    {selectedEvent.method} {selectedEvent.path}
                  </h3>
                  <div className="text-xs text-[#475467] mt-1">
                    {selectedEvent.sourceIp} · {selectedEvent.city}, {selectedEvent.country} ·{' '}
                    {selectedEvent.asn} ({selectedEvent.isp})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEvent(null)}
                  className="p-2 rounded-lg text-[#667085] hover:text-[#101828] hover:bg-[#F4F5F7] cursor-pointer"
                  aria-label="Close inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {aiError && (
                <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {actionMsg && (
                <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                  {actionMsg}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-[#475467]">Incident Status</label>
                  <select
                    value={selectedEvent.status}
                    onChange={(e) =>
                      onUpdateStatus(
                        selectedEvent._id,
                        e.target.value as IntrusionEventItem['status']
                      )
                    }
                    className="px-2.5 py-1.5 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
                  >
                    <option value="New">New</option>
                    <option value="Investigating">Investigating</option>
                    <option value="Contained">Contained</option>
                    <option value="False Positive">False Positive</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleAnalyze(selectedEvent._id)}
                  disabled={analyzingId === selectedEvent._id}
                  className="px-4 py-2 rounded-lg bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-rose-400" />
                  {analyzingId === selectedEvent._id
                    ? 'Classifying with Gemini...'
                    : selectedEvent.aiAnalysis
                      ? 'Re-Analyze Payload'
                      : 'Generate AI Threat Brief'}
                </button>
              </div>

              {/* AI MITRE ATT&CK Brief */}
              <div className="mt-6 pt-5 border-t border-[#E4E7EC]">
                <h4 className="text-xs font-semibold text-[#101828] mb-3">
                  MITRE ATT&amp;CK AI Classification
                </h4>

                {selectedEvent.aiAnalysis ? (
                  <div className="space-y-3 bg-[#F9FAFB] border border-[#E4E7EC] rounded-xl p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-rose-600">
                        {selectedEvent.aiAnalysis.mitreTechniqueId} ·{' '}
                        {selectedEvent.aiAnalysis.mitreTechniqueName}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#101828]">
                        Severity {selectedEvent.aiAnalysis.severityScore}/10 (
                        {selectedEvent.aiAnalysis.severityLabel})
                      </span>
                    </div>

                    {/* Visual 10-Segment Severity Meter */}
                    <div className="grid grid-cols-10 gap-1">
                      {Array.from({ length: 10 }).map((_, idx) => {
                        const active = idx < (selectedEvent.aiAnalysis?.severityScore || 0);
                        return (
                          <div
                            key={idx}
                            className={`h-1.5 rounded-full ${
                              !active
                                ? 'bg-[#E4E7EC]'
                                : (selectedEvent.aiAnalysis?.severityScore || 0) >= 8
                                  ? 'bg-rose-600'
                                  : 'bg-amber-500'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="text-[#475467]">
                      Tactic:{' '}
                      <span className="text-[#101828] font-medium">
                        {selectedEvent.aiAnalysis.mitreTactic}
                      </span>
                    </div>
                    <p className="text-[#101828] leading-relaxed">
                      {selectedEvent.aiAnalysis.summary}
                    </p>
                    <div className="pt-2 border-t border-[#E4E7EC]">
                      <span className="text-[#475467]">Recommended Action: </span>
                      <span className="text-[#101828] font-medium">
                        {selectedEvent.aiAnalysis.recommendedAction}
                      </span>
                    </div>

                    {selectedEvent.aiAnalysis.suggestedFirewallRule && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="text-[#475467] font-medium">Suggested Firewall Rule:</p>
                          {userRole === 'admin' && !selectedEvent.blockedByFirewall && (
                            <button
                              type="button"
                              onClick={() => handleBlock(selectedEvent)}
                              className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 underline-offset-2 hover:underline cursor-pointer"
                            >
                              Apply AI Rule Now
                            </button>
                          )}
                        </div>
                        <pre className="p-2.5 rounded-lg bg-[#0B111D] font-mono text-[11px] text-emerald-300 overflow-x-auto">
                          {selectedEvent.aiAnalysis.suggestedFirewallRule}
                        </pre>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] text-xs text-[#475467]">
                    No AI threat brief generated yet. Click &ldquo;Generate AI Threat Brief&rdquo; to
                    classify this HTTP payload with Gemini.
                  </div>
                )}
              </div>

              {/* Raw Captured HTTP Payload */}
              <div className="mt-6 pt-5 border-t border-[#E4E7EC]">
                <h4 className="text-xs font-semibold text-[#101828] mb-2">
                  Captured HTTP Payload
                </h4>
                <pre className="p-3.5 rounded-xl bg-[#0B111D] font-mono text-[11px] text-amber-300 overflow-x-auto whitespace-pre-wrap break-all">
                  {selectedEvent.payload || '(empty body)'}
                </pre>
              </div>

              {/* Fingerprinted Headers */}
              <div className="mt-5">
                <h4 className="text-xs font-semibold text-[#101828] mb-2">
                  Fingerprinted Headers &amp; User-Agent
                </h4>
                <pre className="p-3.5 rounded-xl bg-[#0B111D] font-mono text-[11px] text-slate-300 overflow-x-auto whitespace-pre-wrap break-all">
                  {JSON.stringify(
                    selectedEvent.headers || { 'user-agent': selectedEvent.userAgent },
                    null,
                    2
                  )}
                </pre>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#E4E7EC] flex items-center justify-between gap-3">
              {userRole === 'admin' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleBlock(selectedEvent)}
                    className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Block IP ({selectedEvent.sourceIp})
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(selectedEvent._id)}
                    className="px-3 py-2 rounded-lg border border-[#D0D5DD] hover:bg-[#F4F5F7] text-[#344054] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Purge Record
                  </button>
                </>
              ) : (
                <p className="text-xs text-[#667085]">
                  Perimeter firewall blocking &amp; log purging require SOC Lead (Admin) privileges.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

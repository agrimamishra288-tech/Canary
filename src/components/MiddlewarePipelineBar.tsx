import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Play, ShieldCheck, Timer, Radio, ScanSearch } from 'lucide-react';
import type { IntrusionEventItem } from '../types/index.ts';

interface MiddlewarePipelineBarProps {
  latestEvent: IntrusionEventItem | null;
  liveFlashId: string | null;
  activeProbe: string | null;
  onTriggerPreset: (presetId: 'sqli' | 'canary' | 'stuffing' | 'xss') => void;
  onInspectLatest: (ev: IntrusionEventItem) => void;
}

const PRESETS: Array<{
  id: 'sqli' | 'canary' | 'stuffing' | 'xss';
  label: string;
  target: string;
}> = [
  { id: 'sqli', label: 'SQLi Probe', target: '/api/v1/admin/export-db' },
  { id: 'canary', label: 'AWS Canary Leak', target: '/api/v1/canary/AKIA_CANARY...' },
  { id: 'stuffing', label: 'Brute-Force /wp-login', target: '/wp-login' },
  { id: 'xss', label: 'XSS Payload', target: '/api/v1/users/dump' },
];

export function MiddlewarePipelineBar({
  latestEvent,
  liveFlashId,
  activeProbe,
  onTriggerPreset,
  onInspectLatest,
}: MiddlewarePipelineBarProps) {
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const isFlashing = Boolean(liveFlashId && latestEvent && liveFlashId === latestEvent._id);

  const stages = [
    {
      step: '01',
      name: 'Firewall Gate',
      fn: 'firewallGateMiddleware()',
      explanation: 'Checks active MongoDB FirewallRule records for source IP block or max-tarpit overrides before trap execution.',
      detail: latestEvent?.blockedByFirewall ? 'Rule Matched (Dropped)' : 'Edge Check Passed',
      icon: ShieldCheck,
    },
    {
      step: '02',
      name: 'Fingerprint & Canary',
      fn: 'fingerprintMiddleware()',
      explanation: 'Captures headers, User-Agent, ASN/Geo origin, and scans the request against deployed CanaryToken tripwires.',
      detail: latestEvent ? `${latestEvent.sourceIp} · ${latestEvent.attackVector}` : 'Headers & Geo IP',
      icon: ScanSearch,
    },
    {
      step: '03',
      name: 'Tarpit Stall',
      fn: 'tarpitStallMiddleware()',
      explanation: 'Holds automated attack threads asynchronously via non-blocking Promise delay to slow reconnaissance.',
      detail: latestEvent ? `${latestEvent.tarpitDurationMs}ms Async Hold` : 'Scanner Delay Active',
      icon: Timer,
    },
    {
      step: '04',
      name: 'EventEmitter + Socket.IO',
      fn: 'trapCaptureMiddleware()',
      explanation: 'Saves IntrusionEvent to MongoDB, emits Node intrusion_detected event, and broadcasts to Socket.IO War-Room.',
      detail: latestEvent ? `${latestEvent.eventId} Pushed Live` : 'MongoDB + War-Room',
      icon: Radio,
    },
  ];

  const activeStageObj = stages.find((s) => s.step === selectedStage) || null;

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-4 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#101828]">
            Express Deception Middleware Chain
          </h2>
          <p className="text-xs text-[#475467] mt-0.5">
            Launch any single attack probe or click a middleware stage to inspect how Express processes traps
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={Boolean(activeProbe)}
              onClick={() => onTriggerPreset(preset.id)}
              className="px-3 py-1.5 rounded-lg bg-[#F4F5F7] hover:bg-[#101828] hover:text-white border border-[#E4E7EC] text-xs font-medium text-[#101828] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              title={`Fire ${preset.label} against ${preset.target}`}
            >
              <Play className="w-3 h-3 text-rose-600" />
              {activeProbe === preset.id ? 'Probing...' : preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Stage Pipeline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const isSelected = selectedStage === stage.step;
          return (
            <motion.button
              key={stage.step}
              type="button"
              onClick={() => setSelectedStage(isSelected ? null : stage.step)}
              animate={
                isFlashing
                  ? {
                      borderColor: ['#E4E7EC', '#E11D48', '#E4E7EC'],
                      backgroundColor: ['#FAFAFB', '#FFF1F2', '#FAFAFB'],
                    }
                  : undefined
              }
              transition={{ duration: 0.85, delay: index * 0.12 }}
              className={`relative text-left rounded-lg border p-3.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-rose-50/60 border-rose-300'
                  : 'bg-[#FAFAFB] border-[#E4E7EC] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-rose-600 font-semibold">
                  <span>{stage.step}</span>
                  <span className="text-[#CBD5E1]">/</span>
                  <span className="text-[#101828] font-sans font-semibold text-xs truncate">
                    {stage.name}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#475467] mt-1.5 truncate">
                  {stage.detail}
                </p>
              </div>
              <Icon className="w-4 h-4 text-[#667085] shrink-0 mt-0.5" />
              {index < stages.length - 1 && (
                <ArrowRight className="hidden lg:block w-3.5 h-3.5 text-[#98A2B3] absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 bg-white" />
              )}
            </motion.button>
          );
        })}
      </div>

      {activeStageObj && (
        <div className="p-3 rounded-lg bg-[#0B111D] text-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="font-mono text-rose-400 font-semibold mr-2">
              {activeStageObj.fn}
            </span>
            <span className="text-slate-300">{activeStageObj.explanation}</span>
          </div>
        </div>
      )}

      {/* Latest Intercept Spotlight */}
      {latestEvent && (
        <div className="pt-3 border-t border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#475467] min-w-0">
            <span>Latest Intercept:</span>
            <span className="font-mono text-rose-600 font-semibold">{latestEvent.eventId}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#101828] font-medium">{latestEvent.sourceIp}</span>
            <span>
              ({latestEvent.city}, {latestEvent.countryCode})
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#344054] truncate">
              {latestEvent.method} {latestEvent.path}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onInspectLatest(latestEvent)}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect Payload &amp; AI Brief
          </button>
        </div>
      )}
    </div>
  );
}

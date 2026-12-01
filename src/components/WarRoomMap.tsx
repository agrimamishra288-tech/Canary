import { useMemo, useState } from 'react';
import { ArrowUpRight, Zap } from 'lucide-react';
import type { IntrusionEventItem } from '../types/index.ts';

interface WarRoomMapProps {
  events: IntrusionEventItem[];
  liveFlashId: string | null;
  onSelectEvent: (ev: IntrusionEventItem) => void;
  onLaunchWave: () => void;
  waveRunning: boolean;
}

const WIDTH = 960;
const HEIGHT = 420;

function project(lng: number, lat: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * WIDTH;
  const y = ((90 - lat) / 180) * HEIGHT;
  return { x, y };
}

const WORLD_LANDMASS_PATHS = [
  'M 68 82 L 95 62 L 148 48 L 208 46 L 265 60 L 290 78 L 272 104 L 288 122 L 265 142 L 245 158 L 222 175 L 208 196 L 226 210 L 214 218 L 194 205 L 178 188 L 154 176 L 138 152 L 112 128 L 94 102 L 62 96 Z',
  'M 308 26 L 368 20 L 392 42 L 365 68 L 325 66 L 304 45 Z',
  'M 226 218 L 268 214 L 306 232 L 336 258 L 334 294 L 306 334 L 284 368 L 266 394 L 252 388 L 246 346 L 236 300 L 222 252 Z',
  'M 446 78 L 462 74 L 466 94 L 448 98 Z',
  'M 470 72 L 502 44 L 542 42 L 558 64 L 545 86 L 568 104 L 552 128 L 522 132 L 502 142 L 478 134 L 456 138 L 448 118 L 468 102 Z',
  'M 450 148 L 502 144 L 544 156 L 574 188 L 588 212 L 566 248 L 554 292 L 524 334 L 494 332 L 476 286 L 466 248 L 438 224 L 430 186 Z',
  'M 578 278 L 592 276 L 586 308 L 572 306 Z',
  'M 556 54 L 622 40 L 708 44 L 798 54 L 866 68 L 852 96 L 818 110 L 826 138 L 796 158 L 782 184 L 748 206 L 728 222 L 702 206 L 672 216 L 642 192 L 606 188 L 584 198 L 558 176 L 560 144 L 552 118 Z',
  'M 836 116 L 850 108 L 854 132 L 838 140 Z',
  'M 738 226 L 766 232 L 792 246 L 752 252 Z',
  'M 754 274 L 814 264 L 850 288 L 848 326 L 816 346 L 768 338 L 744 310 Z',
  'M 874 334 L 888 328 L 884 352 L 870 352 Z',
];

const SENSOR_POS = project(-122.4194, 37.7749);

export function WarRoomMap({
  events,
  liveFlashId,
  onSelectEvent,
  onLaunchWave,
  waveRunning,
}: WarRoomMapProps) {
  const [mapFilter, setMapFilter] = useState<'all' | 'critical' | 'sqli' | 'canary'>('all');
  const [hoveredEvent, setHoveredEvent] = useState<{
    ev: IntrusionEventItem;
    x: number;
    y: number;
  } | null>(null);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (mapFilter === 'critical') {
        return ev.blockedByFirewall || (ev.aiAnalysis?.severityScore ?? 0) >= 8 || ev.attackVector === 'Canary Token Leak';
      }
      if (mapFilter === 'sqli') return ev.attackVector === 'SQLi';
      if (mapFilter === 'canary') return ev.attackVector === 'Canary Token Leak';
      return true;
    });
  }, [events, mapFilter]);

  const plottedMarkers = useMemo(() => {
    const seenCoords = new Set<string>();
    return filteredEvents.slice(0, 24).map((ev) => {
      const pos = project(ev.lng || 0, ev.lat || 0);
      const coordKey = `${ev.countryCode}-${ev.city}`;
      const showLabel = !seenCoords.has(coordKey) && seenCoords.size < 6;
      seenCoords.add(coordKey);
      return { ev, pos, showLabel };
    });
  }, [filteredEvents]);

  const recentStream = filteredEvents.slice(0, 6);

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden shadow-xs">
      <div className="px-5 py-3.5 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#101828]">
            Global Intercept Map &amp; Live Event Stream
          </h2>
          <p className="text-xs text-[#475467] mt-0.5">
            Active threat origins plotted by ASN &amp; geolocation · Click any trajectory or row to inspect
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Map Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] border border-[#E4E7EC] rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'critical', label: 'Critical' },
                { id: 'sqli', label: 'SQLi' },
                { id: 'canary', label: 'Canary' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMapFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mapFilter === tab.id
                    ? 'bg-white text-[#101828] shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onLaunchWave}
            disabled={waveRunning}
            className="px-3 py-1.5 rounded-lg bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            {waveRunning ? 'Running 3-Wave Breach...' : 'Launch 3-Wave Breach'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Deep Obsidian Radar Stage */}
        <div className="xl:col-span-8 relative bg-[#080E1A] p-3">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full h-auto max-h-[380px] block select-none"
            role="img"
            aria-label="Global attack vector map"
          >
            <defs>
              <radialGradient id="sensorGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="mapVignette" cx="50%" cy="50%" r="70%">
                <stop offset="0%" stopColor="#0F1B33" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#080E1A" stopOpacity="0" />
              </radialGradient>
            </defs>

            <rect width={WIDTH} height={HEIGHT} fill="url(#mapVignette)" />

            {/* Radar Graticule */}
            {[84, 168, 252, 336].map((y) => (
              <line
                key={`lat-${y}`}
                x1={0}
                y1={y}
                x2={WIDTH}
                y2={y}
                stroke="#152238"
                strokeWidth={0.8}
                strokeDasharray="2 6"
              />
            ))}
            {[160, 320, 480, 640, 800].map((x) => (
              <line
                key={`lng-${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={HEIGHT}
                stroke="#152238"
                strokeWidth={0.8}
                strokeDasharray="2 6"
              />
            ))}

            {/* Vector Continents */}
            {WORLD_LANDMASS_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#111D34"
                stroke="#253A5E"
                strokeWidth={1}
                strokeLinejoin="round"
              />
            ))}

            {/* Attack Arcs & Origin Nodes */}
            {plottedMarkers.map(({ ev, pos, showLabel }) => {
              const isCritical =
                ev.blockedByFirewall ||
                (ev.aiAnalysis?.severityScore ?? 0) >= 8 ||
                ev.attackVector === 'Canary Token Leak';
              const isLiveFlash = ev._id === liveFlashId || ev.eventId === liveFlashId;
              const midX = (pos.x + SENSOR_POS.x) / 2;
              const midY = Math.min(pos.y, SENSOR_POS.y) - 48;
              const arcPath = `M ${pos.x} ${pos.y} Q ${midX} ${midY} ${SENSOR_POS.x} ${SENSOR_POS.y}`;
              const strokeColor = isCritical ? '#F43F5E' : '#F59E0B';

              return (
                <g
                  key={ev._id}
                  className="cursor-pointer"
                  onClick={() => onSelectEvent(ev)}
                  onMouseEnter={() => setHoveredEvent({ ev, x: pos.x, y: pos.y })}
                  onMouseLeave={() => setHoveredEvent(null)}
                >
                  <path
                    d={arcPath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isLiveFlash ? 2.4 : 1.15}
                    strokeOpacity={isLiveFlash ? 0.95 : 0.36}
                    strokeDasharray={isLiveFlash ? undefined : '4 4'}
                  />
                  {isLiveFlash && (
                    <>
                      <circle r={4} fill="#FFFFFF">
                        <animateMotion dur="0.95s" repeatCount="3" path={arcPath} />
                      </circle>
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={18}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={1.8}
                        opacity={0.9}
                      >
                        <animate attributeName="r" from="4" to="28" dur="1.1s" repeatCount="3" />
                        <animate attributeName="opacity" from="0.95" to="0" dur="1.1s" repeatCount="3" />
                      </circle>
                    </>
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isLiveFlash ? 6 : 4}
                    fill={strokeColor}
                    stroke="#080E1A"
                    strokeWidth={1.5}
                  />
                  {showLabel && (
                    <text
                      x={pos.x + 7}
                      y={pos.y + 3}
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {ev.countryCode}
                    </text>
                  )}
                </g>
              );
            })}

            {/* CanaryTrap Core Beacon */}
            <g>
              <circle cx={SENSOR_POS.x} cy={SENSOR_POS.y} r={24} fill="url(#sensorGlow)" />
              <circle cx={SENSOR_POS.x} cy={SENSOR_POS.y} r={11} fill="none" stroke="#10B981" strokeOpacity={0.4} />
              <circle cx={SENSOR_POS.x} cy={SENSOR_POS.y} r={4.5} fill="#10B981" stroke="#080E1A" strokeWidth={1.5} />
              <text
                x={SENSOR_POS.x + 12}
                y={SENSOR_POS.y + 4}
                fill="#E2E8F0"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                CanaryTrap Core
              </text>
            </g>
          </svg>

          {/* Bottom-left Legend */}
          <div className="mt-1 px-2 flex items-center justify-between text-[11px] text-slate-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Active Probe
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Critical / Blocked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Sensor Hub
              </span>
            </div>
            <span className="font-mono text-slate-500 hidden sm:inline">
              {filteredEvents.length} visible vectors
            </span>
          </div>

          {hoveredEvent && (
            <div
              className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-white text-[#101828] border border-[#E4E7EC] text-xs shadow-xl max-w-xs"
              style={{
                left: `${Math.min(68, Math.max(4, (hoveredEvent.x / WIDTH) * 100))}%`,
                top: `${Math.min(66, Math.max(6, (hoveredEvent.y / HEIGHT) * 100))}%`,
              }}
            >
              <div className="font-mono text-rose-600 font-bold">
                {hoveredEvent.ev.eventId} · {hoveredEvent.ev.sourceIp}
              </div>
              <div className="text-[#101828] font-semibold mt-0.5">
                {hoveredEvent.ev.city}, {hoveredEvent.ev.country} ({hoveredEvent.ev.asn})
              </div>
              <div className="font-mono text-[11px] text-[#475467] mt-0.5">
                {hoveredEvent.ev.attackVector} → {hoveredEvent.ev.path}
              </div>
            </div>
          )}
        </div>

        {/* Live Stream Sidebar */}
        <div className="xl:col-span-4 border-t xl:border-t-0 xl:border-l border-[#E4E7EC] flex flex-col justify-between bg-[#FAFAFB]">
          <div className="divide-y divide-[#E4E7EC]">
            {recentStream.length === 0 ? (
              <div className="p-6 text-xs text-[#667085]">
                No probes match this filter yet.
              </div>
            ) : (
              recentStream.map((ev) => {
                const isFlash = ev._id === liveFlashId;
                return (
                  <button
                    key={ev._id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className={`w-full text-left px-4 py-3 hover:bg-white transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                      isFlash ? 'bg-rose-50' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#101828]">
                          {ev.sourceIp}
                        </span>
                        <span className="text-[#98A2B3]">·</span>
                        <span className="text-rose-600 font-semibold truncate">
                          {ev.attackVector}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#344054] mt-0.5 truncate">
                        {ev.method} {ev.path}
                      </div>
                      <div className="text-[11px] text-[#667085] mt-0.5">
                        {ev.city}, {ev.countryCode} · {ev.tarpitDurationMs}ms tarpit
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#98A2B3] shrink-0 mt-1" />
                  </button>
                );
              })
            )}
          </div>
          <div className="px-4 py-2.5 border-t border-[#E4E7EC] bg-white text-[11px] text-[#475467]">
            Click any intercept above to open payload &amp; MITRE ATT&amp;CK inspector
          </div>
        </div>
      </div>
    </div>
  );
}

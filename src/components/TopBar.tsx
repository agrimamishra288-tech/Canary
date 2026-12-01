import { Play } from 'lucide-react';
import type { NavTab } from './Sidebar.tsx';

interface TopBarProps {
  activeTab: NavTab;
  socketConnected: boolean;
  onQuickSimulate: () => void;
  simulating: boolean;
}

const TAB_TITLES: Record<NavTab, string> = {
  warroom: 'War-Room Overview',
  intrusions: 'Intrusion Feed',
  analytics: 'MongoDB Analytics',
  decoys: 'Decoys & Canaries',
  firewall: 'Firewall Rules',
  simulator: 'Attack Simulator',
  team: 'Team & RBAC',
};

export function TopBar({
  activeTab,
  socketConnected,
  onQuickSimulate,
  simulating,
}: TopBarProps) {
  return (
    <header className="h-16 px-6 border-b border-[#E4E7EC] bg-white flex items-center justify-between gap-8 shrink-0">
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="text-[#667085] whitespace-nowrap">CanaryTrap</span>
        <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
        <h1 className="font-semibold text-[#101828] truncate font-display">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <div className="flex items-center gap-5 shrink-0">
        <div className="hidden sm:flex items-center gap-2 text-xs text-[#475467] whitespace-nowrap">
          <span
            className={`w-2 h-2 rounded-full ${
              socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <span>{socketConnected ? 'Live Stream Connected' : 'Connecting Stream'}</span>
        </div>

        <button
          type="button"
          onClick={onQuickSimulate}
          disabled={simulating}
          className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          {simulating ? 'Firing Probe...' : 'Simulate Attack'}
        </button>
      </div>
    </header>
  );
}

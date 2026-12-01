import React from 'react';
import {
  Activity,
  BarChart3,
  Crosshair,
  Flame,
  LogOut,
  Shield,
  ShieldAlert,
  Terminal,
  Users,
} from 'lucide-react';
import type { OperatorUser } from '../types/index.ts';

export type NavTab =
  | 'warroom'
  | 'intrusions'
  | 'analytics'
  | 'decoys'
  | 'firewall'
  | 'simulator'
  | 'team';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: OperatorUser;
  onLogout: () => void;
  newIntrusionCount: number;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  user,
  onLogout,
  newIntrusionCount,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
    badge?: number;
  }> = [
    { id: 'warroom', label: 'War-Room Overview', icon: Activity },
    { id: 'intrusions', label: 'Intrusion Feed', icon: ShieldAlert, badge: newIntrusionCount },
    { id: 'analytics', label: 'MongoDB Analytics', icon: BarChart3 },
    { id: 'decoys', label: 'Decoys & Canaries', icon: Crosshair },
    { id: 'firewall', label: 'Firewall Rules', icon: Flame },
    { id: 'simulator', label: 'Attack Simulator', icon: Terminal },
    { id: 'team', label: 'Team & RBAC', icon: Users, adminOnly: true },
  ];

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-[#E4E7EC] flex flex-col justify-between min-h-screen">
      <div>
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[#E4E7EC]">
          <div className="w-8 h-8 rounded-lg bg-[#101828] flex items-center justify-center text-white">
            <Shield className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight font-display text-[#101828] whitespace-nowrap">
            CanaryTrap
          </span>
        </div>

        <nav className="p-3 space-y-1">
          {navItems
            .filter((item) => !item.adminOnly || user.role === 'admin')
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#101828] text-white'
                      : 'text-[#475467] hover:text-[#101828] hover:bg-[#F4F5F7]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-rose-400' : 'text-[#667085]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        isActive ? 'text-rose-300' : 'text-rose-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
        </nav>
      </div>

      {/* Operator Session Footer */}
      <div className="p-4 border-t border-[#E4E7EC] bg-[#FAFAFB]">
        <div className="mb-3">
          <p className="text-sm font-semibold text-[#101828] truncate">{user.name}</p>
          <div className="flex items-center gap-1.5 text-xs text-[#475467] mt-0.5 truncate">
            <span className={user.role === 'admin' ? 'text-rose-600 font-semibold' : 'text-[#344054] font-medium'}>
              {user.role === 'admin' ? 'SOC Lead' : 'Security Analyst'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{user.department}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-[#D0D5DD] text-xs font-medium text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}

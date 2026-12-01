import React, { useState } from 'react';
import { Flame, Power, Trash2, Lock } from 'lucide-react';
import type { FirewallRuleItem, UserRole } from '../types/index.ts';

interface FirewallManagerProps {
  rules: FirewallRuleItem[];
  userRole: UserRole;
  onCreateRule: (payload: {
    ipOrCidr: string;
    action: 'BLOCK' | 'TARPIT_MAX';
    reason: string;
    ruleSyntax?: string;
  }) => Promise<void>;
  onToggleRule: (id: string) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
}

export function FirewallManager({
  rules,
  userRole,
  onCreateRule,
  onToggleRule,
  onDeleteRule,
}: FirewallManagerProps) {
  const [ipOrCidr, setIpOrCidr] = useState('');
  const [action, setAction] = useState<'BLOCK' | 'TARPIT_MAX'>('BLOCK');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = userRole === 'admin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateRule({ ipOrCidr, action, reason });
      setIpOrCidr('');
      setReason('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
      <div className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC]">
          <h2 className="text-sm font-semibold text-[#101828]">Active Edge Firewall Rules</h2>
          <p className="text-xs text-[#475467] mt-0.5">
            Enforced at Stage 1 of the Express honeypot middleware chain before tarpitting or payload capture
          </p>
        </div>

        <div className="divide-y divide-[#E4E7EC]">
          {rules.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              No active firewall rules configured.
            </div>
          ) : (
            rules.map((rule) => (
              <div
                key={rule._id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#101828]">{rule.ipOrCidr}</span>
                    <span className="text-[#98A2B3]">·</span>
                    <span
                      className={
                        rule.action === 'BLOCK'
                          ? 'text-rose-600 font-semibold'
                          : 'text-amber-600 font-semibold'
                      }
                    >
                      {rule.action}
                    </span>
                    <span className="text-[#98A2B3]">·</span>
                    <span className={rule.isActive ? 'text-emerald-700 font-medium' : 'text-[#667085]'}>
                      {rule.isActive ? 'Enforced' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-xs text-[#344054] mt-1">{rule.reason}</p>
                  <pre className="mt-2 px-3 py-1.5 rounded-lg bg-[#0B111D] font-mono text-[11px] text-emerald-300 overflow-x-auto">
                    {rule.ruleSyntax}
                  </pre>
                  <div className="text-[11px] text-[#667085] mt-1.5 font-mono tabular-nums">
                    {rule.source} {rule.mitreTechniqueId ? `· ${rule.mitreTechniqueId}` : ''} ·{' '}
                    {rule.hitCount} intercepted matches
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule._id)}
                      className="p-2 rounded-lg border border-[#D0D5DD] text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] cursor-pointer"
                      title={rule.isActive ? 'Disable rule' : 'Enable rule'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRule(rule._id)}
                      className="p-2 rounded-lg border border-[#D0D5DD] text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* RBAC Gate */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#101828] mb-1">Add Perimeter Block Rule</h3>
        <p className="text-xs text-[#475467] mb-4">
          Restricted to SOC Lead (Admin) role via Express RBAC middleware
        </p>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {error}
          </div>
        )}

        {!isAdmin ? (
          <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E4E7EC] text-xs text-[#475467] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              Your active session is <strong className="text-[#101828]">Security Analyst</strong>.
              Only a <strong className="text-rose-600">SOC Lead</strong> can create, toggle, or
              delete firewall blocklist rules.
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Source IP or CIDR</label>
              <input
                type="text"
                required
                value={ipOrCidr}
                onChange={(e) => setIpOrCidr(e.target.value)}
                placeholder="e.g. 45.155.205.91"
                className="w-full px-3 py-2 text-xs font-mono bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Enforcement Action</label>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value as 'BLOCK' | 'TARPIT_MAX')}
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
              >
                <option value="BLOCK">BLOCK (HTTP 403 Immediate Drop)</option>
                <option value="TARPIT_MAX">TARPIT_MAX (2500ms Thread Stall)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Reason / Incident Reference</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Repeated credential stuffing burst"
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              {submitting ? 'Deploying Rule...' : 'Enforce Firewall Rule'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

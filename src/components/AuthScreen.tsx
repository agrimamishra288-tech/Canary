import React, { useState } from 'react';
import { Shield, Lock, UserPlus, KeyRound, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function AuthScreen() {
  const { bootstrapStatus, login, registerAnalyst, bootstrapSocLead } = useAuth();
  const needsAdminClaim = bootstrapStatus ? !bootstrapStatus.hasSocLead : false;

  const [mode, setMode] = useState<'login' | 'register' | 'claim'>(
    needsAdminClaim ? 'claim' : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Threat Detection');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (
      bootstrapStatus &&
      !bootstrapStatus.hasSocLead &&
      mode === 'login' &&
      bootstrapStatus.totalUsers === 0
    ) {
      setMode('claim');
    }
  }, [bootstrapStatus, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'claim') {
        await bootstrapSocLead(name, email, password, passcode);
      } else if (mode === 'register') {
        await registerAnalyst(name, email, password, department);
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#101828] flex flex-col lg:flex-row">
      {/* Left Architectural Deception Briefing */}
      <div className="lg:w-[54%] p-8 lg:p-14 xl:p-20 flex flex-col justify-between bg-white border-b lg:border-b-0 lg:border-r border-[#E4E7EC]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#101828] flex items-center justify-center text-white">
              <Shield className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight font-display text-[#101828]">
              CanaryTrap
            </span>
          </div>

          <div className="mt-12 max-w-xl">
            <p className="text-xs font-semibold text-rose-600 tracking-wide mb-3">
              Active Deception &amp; Intrusion Telemetry
            </p>
            <h1 className="text-3xl lg:text-[42px] font-bold tracking-tight text-[#101828] leading-[1.15] [text-wrap:balance]">
              Turn fake API endpoints into real-time attacker traps.
            </h1>
            <p className="mt-4 text-base text-[#475467] leading-relaxed">
              Deploy decoy routes and canary credentials across your API surface. When automated
              scanners or probes touch a trap, CanaryTrap stalls the connection, streams live
              telemetry via Socket.IO, and classifies the payload with Gemini AI.
            </p>
          </div>

          {/* Crisp Visual Flow Diagram */}
          <div className="mt-10 p-5 rounded-xl bg-[#0B111D] text-slate-100 border border-slate-800">
            <p className="text-xs font-medium text-slate-400 mb-3.5">
              How every decoy request is processed
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="font-mono text-rose-400 font-semibold">01. Probe</div>
                <div className="text-slate-300 mt-1">Hits fake `/export-db` or canary token</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="font-mono text-amber-400 font-semibold">02. Tarpit</div>
                <div className="text-slate-300 mt-1">Express chain fingerprints &amp; stalls</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="font-mono text-emerald-400 font-semibold">03. Stream</div>
                <div className="text-slate-300 mt-1">EventEmitter pushes live Socket.IO ping</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
                <div className="font-mono text-sky-400 font-semibold">04. AI Brief</div>
                <div className="text-slate-300 mt-1">MITRE ATT&amp;CK score + firewall rule</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-[#E4E7EC] grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <p className="font-semibold text-[#101828]">SOC Lead (Admin)</p>
            <p className="text-xs text-[#475467] mt-1 leading-relaxed">
              Full firewall blocklist enforcement, RBAC user management, and log governance.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#101828]">Security Analyst</p>
            <p className="text-xs text-[#475467] mt-1 leading-relaxed">
              Real-time War-Room inspection, AI threat briefs, and decoy deployment.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#101828]">External Probe</p>
            <p className="text-xs text-[#475467] mt-1 leading-relaxed">
              Unauthenticated traffic on trap routes is silently captured and tarpitted.
            </p>
          </div>
        </div>
      </div>

      {/* Right Authentication Card */}
      <div className="lg:w-[46%] p-6 sm:p-10 lg:p-14 flex items-center justify-center">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-7 sm:p-8 shadow-sm">
          {/* Segmented Auth Mode Switch */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F5F7] border border-[#E4E7EC] rounded-lg mb-7">
            {needsAdminClaim && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('claim');
                }}
                className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'claim'
                    ? 'bg-[#101828] text-white shadow-xs'
                    : 'text-[#475467] hover:text-[#101828]'
                }`}
              >
                Claim SOC Lead
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('login');
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('register');
              }}
              className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#101828] shadow-xs'
                  : 'text-[#475467] hover:text-[#101828]'
              }`}
            >
              Register Analyst
            </button>
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#101828]">
              {mode === 'claim'
                ? 'Initialize SOC Lead Workspace'
                : mode === 'register'
                  ? 'Create Security Analyst Account'
                  : 'Sign In to CanaryTrap'}
            </h2>
            <p className="text-sm text-[#475467] mt-1">
              {mode === 'claim'
                ? 'One-time setup to establish the primary SOC Lead (Admin) operator.'
                : mode === 'register'
                  ? 'Register a tenant Security Analyst account protected by bcrypt & JWT.'
                  : 'Enter your operator credentials to access live War-Room telemetry.'}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'claim' || mode === 'register') && (
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                Operator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@canarytrap.local"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1.5">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  SOC Unit / Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Threat Detection"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828]"
                />
              </div>
            )}

            {mode === 'claim' && bootstrapStatus?.requiresPasscode && (
              <div>
                <label className="block text-xs font-medium text-[#344054] mb-1.5">
                  SOC Lead Passcode
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Configured SOC_LEAD_PASSCODE"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder-[#98A2B3] focus:outline-none focus:border-[#101828]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {mode === 'claim' ? (
                <>
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Initializing SOC Lead...' : 'Claim SOC Lead & Enter'}
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Creating Account...' : 'Create Analyst Account'}
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {submitting ? 'Signing In...' : 'Enter War-Room'}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

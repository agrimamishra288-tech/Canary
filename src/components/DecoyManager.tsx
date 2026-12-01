import React, { useState } from 'react';
import { Copy, Check, Plus, Trash2, Power } from 'lucide-react';
import type { CanaryTokenItem, DecoyRouteItem, UserRole } from '../types/index.ts';

interface DecoyManagerProps {
  routes: DecoyRouteItem[];
  tokens: CanaryTokenItem[];
  userRole: UserRole;
  currentUserId: string;
  onCreateRoute: (payload: {
    path: string;
    method: DecoyRouteItem['method'];
    category: DecoyRouteItem['category'];
    description: string;
    tarpitDelayMs: number;
    fakeStatusCode: number;
    fakeResponseBody: string;
  }) => Promise<void>;
  onToggleRoute: (route: DecoyRouteItem) => Promise<void>;
  onDeleteRoute: (id: string) => Promise<void>;
  onCreateToken: (payload: {
    label: string;
    tokenType: CanaryTokenItem['tokenType'];
    placementHint: string;
  }) => Promise<void>;
  onDeleteToken: (id: string) => Promise<void>;
}

export function DecoyManager({
  routes,
  tokens,
  userRole,
  currentUserId,
  onCreateRoute,
  onToggleRoute,
  onDeleteRoute,
  onCreateToken,
  onDeleteToken,
}: DecoyManagerProps) {
  const [path, setPath] = useState('/api/v1/payroll/export');
  const [method, setMethod] = useState<DecoyRouteItem['method']>('ANY');
  const [category, setCategory] = useState<DecoyRouteItem['category']>('Database Export');
  const [description, setDescription] = useState(
    'Decoy HR payroll export endpoint trapping unauthorized data exfiltration.'
  );
  const [tarpitDelayMs, setTarpitDelayMs] = useState(800);
  const [fakeStatusCode, setFakeStatusCode] = useState(200);
  const [fakeResponseBody, setFakeResponseBody] = useState(
    '{"status":"exporting","records":1420,"archive":"payroll_q4_dump.csv"}'
  );
  const [submittingRoute, setSubmittingRoute] = useState(false);

  const [tokenLabel, setTokenLabel] = useState('');
  const [tokenType, setTokenType] = useState<CanaryTokenItem['tokenType']>('AWS Key');
  const [placementHint, setPlacementHint] = useState('');
  const [submittingToken, setSubmittingToken] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCommand = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittingRoute(true);
    try {
      await onCreateRoute({
        path,
        method,
        category,
        description,
        tarpitDelayMs,
        fakeStatusCode,
        fakeResponseBody,
      });
      setPath('/api/v1/internal/backup');
      setDescription('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmittingRoute(false);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittingToken(true);
    try {
      await onCreateToken({ label: tokenLabel, tokenType, placementHint });
      setTokenLabel('');
      setPlacementHint('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmittingToken(false);
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {/* Decoy Routes Section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-sm font-semibold text-[#101828]">Deployed Decoy API Routes</h2>
            <p className="text-xs text-[#475467] mt-0.5">
              Unauthenticated HTTP endpoints guarded by the 4-stage Express honeypot middleware chain
            </p>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {routes.map((route) => {
              const canManage =
                userRole === 'admin' || route.createdBy?._id === currentUserId;
              const curlCmd = `curl -i -X ${route.method === 'ANY' ? 'POST' : route.method} "${window.location.origin}${route.path}" -H "Content-Type: application/json" -d '{"probe":"test"}'`;

              return (
                <div
                  key={route._id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-rose-600">{route.method}</span>
                      <span className="font-mono text-[#101828] font-semibold truncate">
                        {route.path}
                      </span>
                      <span className="text-[#98A2B3]">·</span>
                      <span className={route.isActive ? 'text-emerald-700 font-medium' : 'text-[#667085]'}>
                        {route.isActive ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-xs text-[#475467] mt-1">{route.description}</p>
                    <div className="text-[11px] text-[#667085] mt-1.5 font-mono tabular-nums">
                      {route.category} · Tarpit {route.tarpitDelayMs}ms · HTTP {route.fakeStatusCode} ·{' '}
                      {route.hitCount} hits
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyCommand(route._id, curlCmd)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F9FAFB] border border-[#D0D5DD] text-xs font-medium text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === route._id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      cURL
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleRoute(route)}
                          className="p-1.5 rounded-lg border border-[#D0D5DD] text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] cursor-pointer"
                          title={route.isActive ? 'Pause decoy' : 'Activate decoy'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRoute(route._id)}
                          className="p-1.5 rounded-lg border border-[#D0D5DD] text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete decoy"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create Decoy Form */}
        <form
          onSubmit={handleRouteSubmit}
          className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3.5"
        >
          <h3 className="text-sm font-semibold text-[#101828]">Deploy New Decoy Route</h3>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Trap Path</label>
            <input
              type="text"
              required
              value={path}
              onChange={(e) => setPath(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">HTTP Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as DecoyRouteItem['method'])}
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
              >
                <option value="ANY">ANY</option>
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DecoyRouteItem['category'])}
                className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
              >
                <option value="Database Export">Database Export</option>
                <option value="Auth Trap">Auth Trap</option>
                <option value="Config Leak">Config Leak</option>
                <option value="Admin Portal">Admin Portal</option>
                <option value="Canary API">Canary API</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what attacker behavior this trap lures"
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Tarpit Delay (ms)</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={tarpitDelayMs}
                onChange={(e) => setTarpitDelayMs(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] mb-1">Fake Status</label>
              <input
                type="number"
                min={200}
                max={599}
                value={fakeStatusCode}
                onChange={(e) => setFakeStatusCode(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Fake JSON Response</label>
            <textarea
              rows={3}
              value={fakeResponseBody}
              onChange={(e) => setFakeResponseBody(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-[#0B111D] border border-slate-800 rounded-lg text-emerald-300 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submittingRoute}
            className="w-full py-2.5 px-4 rounded-lg bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {submittingRoute ? 'Deploying...' : 'Deploy Decoy Route'}
          </button>
        </form>
      </div>

      {/* Canary Credentials Section */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4E7EC]">
            <h2 className="text-sm font-semibold text-[#101828]">Canary Credentials &amp; Tripwire Tokens</h2>
            <p className="text-xs text-[#475467] mt-0.5">
              Any probe submitting or calling these tokens triggers an immediate Canary Token Leak alert
            </p>
          </div>
          <div className="divide-y divide-[#E4E7EC]">
            {tokens.map((tok) => {
              const canManage = userRole === 'admin' || tok.createdBy?._id === currentUserId;
              const testUrl = `${window.location.origin}/api/v1/canary/${tok.tokenKey}`;
              return (
                <div
                  key={tok._id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FAFB]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#101828]">
                      {tok.label} <span className="text-[#667085] font-normal">· {tok.tokenType}</span>
                    </div>
                    <div className="font-mono text-xs text-rose-600 font-semibold mt-1 truncate">
                      {tok.tokenKey}
                    </div>
                    <p className="text-xs text-[#475467] mt-1">{tok.placementHint}</p>
                    <div className="text-[11px] text-[#667085] mt-1 font-mono tabular-nums">
                      Triggered {tok.triggerCount} times
                      {tok.lastTriggeredAt
                        ? ` · Last seen ${new Date(tok.lastTriggeredAt).toLocaleString()}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyCommand(tok._id, `curl "${testUrl}"`)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F9FAFB] border border-[#D0D5DD] text-xs font-medium text-[#344054] hover:text-[#101828] hover:bg-[#F4F5F7] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === tok._id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Tripwire cURL
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onDeleteToken(tok._id)}
                        className="p-1.5 rounded-lg border border-[#D0D5DD] text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Revoke token"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Create Canary Token Form */}
        <form
          onSubmit={handleTokenSubmit}
          className="bg-white border border-[#E4E7EC] rounded-xl p-5 space-y-3.5"
        >
          <h3 className="text-sm font-semibold text-[#101828]">Mint Canary Credential</h3>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Label</label>
            <input
              type="text"
              required
              value={tokenLabel}
              onChange={(e) => setTokenLabel(e.target.value)}
              placeholder="e.g. Staging CI Webhook Secret"
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Credential Type</label>
            <select
              value={tokenType}
              onChange={(e) => setTokenType(e.target.value as CanaryTokenItem['tokenType'])}
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828]"
            >
              <option value="AWS Key">AWS Key</option>
              <option value="Database DSN">Database DSN</option>
              <option value="Bearer JWT">Bearer JWT</option>
              <option value="Webhook Secret">Webhook Secret</option>
              <option value="API Key">API Key</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] mb-1">Placement Hint</label>
            <input
              type="text"
              required
              value={placementHint}
              onChange={(e) => setPlacementHint(e.target.value)}
              placeholder="e.g. Planted in fake README_DEV.md"
              className="w-full px-3 py-2 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#101828] focus:outline-none focus:border-[#101828]"
            />
          </div>
          <button
            type="submit"
            disabled={submittingToken}
            className="w-full py-2.5 px-4 rounded-lg bg-[#101828] hover:bg-[#1D2939] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {submittingToken ? 'Generating...' : 'Generate Canary Token'}
          </button>
        </form>
      </div>
    </div>
  );
}

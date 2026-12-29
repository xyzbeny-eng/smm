import React, { useState } from 'react';
import {
  Link as LinkIcon,
  Key,
  Globe,
  Heart,
  Trash2,
  RefreshCw,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Server,
  Sparkles,
  Eye,
  EyeOff,
  Percent,
} from 'lucide-react';
import { ApiProvider, SavedApiEndpoint, User } from '../types';
import { soundManager } from '../utils/audio';

interface ApiProviderViewProps {
  user: User | null;
  providers?: ApiProvider[];
  savedUrls?: SavedApiEndpoint[];
  onConnectProvider?: (params: {
    providerId?: string;
    name: string;
    apiUrl: string;
    apiKey: string;
    marginPercent: number;
    replaceExistingServices?: boolean;
  }) => Promise<any>;
  onSyncProvider?: (providerId: string) => Promise<boolean>;
  onAddSavedUrl?: (url: string, name: string, apiKey?: string) => Promise<boolean>;
  onDeleteSavedUrl?: (id: string) => Promise<boolean>;
  onDeleteProvider?: (providerId: string) => Promise<boolean>;
  onOpenAdminPanel?: () => void;
}

export const ApiProviderView: React.FC<ApiProviderViewProps> = ({
  user,
  providers = [],
  savedUrls = [],
  onConnectProvider,
  onSyncProvider,
  onAddSavedUrl,
  onDeleteSavedUrl,
  onDeleteProvider,
  onOpenAdminPanel,
}) => {
  // Default values or existing active provider values or localStorage auto-saved data
  const activeProv = providers[0];
  const [provName, setProvName] = useState(() => {
    return activeProv?.name || localStorage.getItem('chibi_saved_api_name') || 'Master SMM Provider';
  });
  const [provUrl, setProvUrl] = useState(() => {
    return activeProv?.apiUrl || localStorage.getItem('chibi_saved_api_url') || '';
  });
  const [provKey, setProvKey] = useState(() => {
    return activeProv?.apiKey || localStorage.getItem('chibi_saved_api_key') || '';
  });
  const [margin, setMargin] = useState<number>(() => {
    const savedMargin = localStorage.getItem('chibi_saved_api_margin');
    if (activeProv?.marginPercent !== undefined) return activeProv.marginPercent;
    if (savedMargin) return Number(savedMargin);
    return 25;
  });
  const [replaceServices, setReplaceServices] = useState<boolean>(true);
  const [showKey, setShowKey] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Auto-save values to localStorage on every change
  React.useEffect(() => {
    if (provUrl) localStorage.setItem('chibi_saved_api_url', provUrl);
    if (provKey) localStorage.setItem('chibi_saved_api_key', provKey);
    if (provName) localStorage.setItem('chibi_saved_api_name', provName);
    localStorage.setItem('chibi_saved_api_margin', String(margin));
  }, [provUrl, provKey, provName, margin]);

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    balance?: string;
    currency?: string;
    count?: number;
  } | null>(null);

  const handleSaveCurrentUrl = async () => {
    if (!provUrl.trim()) {
      soundManager.playError();
      setStatusBanner({ type: 'error', message: 'Please enter a valid SMM API URL before saving.' });
      return;
    }
    soundManager.playPop();
    if (onAddSavedUrl) {
      await onAddSavedUrl(provUrl.trim(), provName.trim() || 'SMM Provider', provKey.trim());
      setStatusBanner({ type: 'info', message: 'SMM API URL saved to your quick list!' });
    }
  };

  const handleSelectSavedUrl = (item: SavedApiEndpoint) => {
    soundManager.playPop();
    const url = item.apiUrl || item.url || '';
    setProvUrl(url);
    if (item.name) setProvName(item.name);
    if (item.apiKey || item.key) setProvKey(item.apiKey || item.key || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provUrl.trim() || !provKey.trim()) {
      soundManager.playError();
      setStatusBanner({ type: 'error', message: 'Both API URL and API Key are required.' });
      return;
    }

    setIsConnecting(true);
    setStatusBanner(null);
    soundManager.playPop();

    if (onConnectProvider) {
      const res = await onConnectProvider({
        providerId: activeProv?.id,
        name: provName.trim() || 'Master SMM Provider',
        apiUrl: provUrl.trim(),
        apiKey: provKey.trim(),
        marginPercent: Number(margin) || 0,
        replaceExistingServices: replaceServices,
      });

      if (res && res.success) {
        soundManager.playSuccessChime();
        setStatusBanner({
          type: 'success',
          message: `Connected successfully to SMM API!`,
          balance: res.balance,
          currency: res.currency,
          count: res.syncedCount,
        });
      } else {
        soundManager.playError();
        setStatusBanner({
          type: 'error',
          message: res?.error || 'Failed to connect to SMM API provider. Please verify URL & Key.',
        });
      }
    }
    setIsConnecting(false);
  };

  const handleSync = async (id: string) => {
    setSyncingId(id);
    soundManager.playPop();
    if (onSyncProvider) {
      const ok = await onSyncProvider(id);
      if (ok) soundManager.playSuccessChime();
      else soundManager.playError();
    }
    setSyncingId(null);
  };

  const usernameDisplay = user?.username || 'anon';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-cyan-500/10 border border-pink-500/30 rounded-3xl p-6 relative overflow-hidden backdrop-blur-md">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Server className="w-5 h-5 text-pink-400" />
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Site API Provider Setup
              </h1>
              <span className="px-2.5 py-0.5 bg-pink-500/20 text-pink-300 border border-pink-500/30 rounded-lg text-[11px] font-bold">
                API v2 Standard
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Configure your master SMM API endpoint to automatically sync live services, fetch rates, and dispatch orders.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-slate-900/80 px-3.5 py-2 rounded-2xl border border-slate-800 text-xs text-slate-300 tabular-nums">
              <Server className="w-4 h-4 text-emerald-400" />
              <span>Active Providers: <strong className="text-white">{providers.length}</strong></span>
            </div>
            {onOpenAdminPanel && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="px-3.5 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-bold text-amber-300 transition cursor-pointer whitespace-nowrap"
              >
                Open Control Panel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Status Feedback Banner */}
      {statusBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 animate-fade-in ${
            statusBanner.type === 'success'
              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200 shadow-lg shadow-emerald-950/40'
              : statusBanner.type === 'error'
              ? 'bg-rose-950/80 border-rose-500/50 text-rose-200 shadow-lg shadow-rose-950/40'
              : 'bg-cyan-950/80 border-cyan-500/50 text-cyan-200 shadow-lg shadow-cyan-950/40'
          }`}
        >
          <div className="flex items-center gap-3">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : statusBanner.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
            )}
            <div>
              <div className="font-bold text-sm">{statusBanner.message}</div>
              {statusBanner.balance !== undefined && (
                <div className="text-[11px] opacity-90 mt-0.5 font-mono">
                  Live Balance: <strong className="text-emerald-300">{statusBanner.currency || 'USD'} {statusBanner.balance}</strong>
                  {statusBanner.count !== undefined && (
                    <span> • {statusBanner.count} services synced to live catalog</span>
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="text-slate-400 hover:text-white text-xs px-2.5 py-1 bg-slate-800/80 rounded-lg cursor-pointer transition"
          >
            ✕
          </button>
        </div>
      )}

      {/* Primary Configuration Form Card */}
      <form onSubmit={handleSubmit} className="bg-slate-900/90 border border-pink-500/30 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-pink-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header inside card */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <span>SMM API URL</span>
              <span className="text-pink-400 text-xs font-semibold">(Unlocked for '{usernameDisplay}')</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Default: <span className="font-mono text-cyan-400">https://example.com/api/v2</span>
            </p>
          </div>
          <span className="px-3 py-1 bg-pink-500/20 text-pink-300 border border-pink-500/40 rounded-full text-xs font-black uppercase tracking-wider">
            SMM Master
          </span>
        </div>

        {/* SMM API URL input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <LinkIcon className="w-4 h-4 text-pink-400" />
              <span>SMM API Endpoint URL</span>
            </label>
            <button
              type="button"
              onClick={handleSaveCurrentUrl}
              className="text-xs text-pink-400 hover:text-pink-300 flex items-center gap-1 font-bold cursor-pointer transition"
            >
              <Heart className="w-3.5 h-3.5 text-pink-500 fill-pink-500/40" />
              <span>Save Current URL</span>
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              required
              placeholder="https://example.com/api/v2"
              value={provUrl}
              onChange={(e) => setProvUrl(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-700/80 hover:border-pink-500/60 focus:border-pink-500 rounded-2xl p-3.5 pl-11 text-slate-100 font-mono text-xs sm:text-sm placeholder-slate-500 focus:outline-none transition shadow-inner"
            />
            <Globe className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
          </div>
        </div>

        {/* My Saved API URLs Section */}
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-300 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400" />
              <span>My Saved API URLs ({savedUrls.length})</span>
            </span>
          </div>

          {savedUrls.length === 0 ? (
            <p className="text-xs text-pink-300/70 italic py-1">
              No saved endpoints yet. Enter a URL above and click save!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1 max-h-36 overflow-y-auto pr-1">
              {savedUrls.map((s) => {
                const targetUrl = s.apiUrl || s.url || '';
                const isSelected = provUrl === targetUrl;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono transition ${
                      isSelected
                        ? 'bg-pink-950/60 border-pink-500 text-pink-200 shadow-sm shadow-pink-500/20'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSavedUrl(s)}
                      className="cursor-pointer font-bold hover:underline truncate max-w-[240px]"
                      title={targetUrl}
                    >
                      {s.name || targetUrl}
                    </button>
                    {onDeleteSavedUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          soundManager.playPop();
                          await onDeleteSavedUrl(s.id);
                        }}
                        className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer transition"
                        title="Delete saved URL"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* API Key Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Key className="w-4 h-4 text-amber-400" />
              <span>API Key 🔑</span>
            </label>
            <span className="text-[11px] text-pink-400/80 font-medium">
              Global Provider Master Key
            </span>
          </div>

          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              required
              placeholder="Enter your SMM API Key"
              value={provKey}
              onChange={(e) => setProvKey(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-700/80 hover:border-pink-500/60 focus:border-pink-500 rounded-2xl p-3.5 pl-11 pr-11 text-slate-100 font-mono text-xs sm:text-sm placeholder-slate-500 focus:outline-none transition shadow-inner"
            />
            <Key className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white cursor-pointer"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Provider Label & Profit Margin */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Provider Display Name
            </label>
            <input
              type="text"
              placeholder="e.g. Master SMM Engine"
              value={provName}
              onChange={(e) => setProvName(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-700/80 rounded-2xl p-3 text-slate-100 text-xs sm:text-sm placeholder-slate-500 focus:border-pink-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Automatic Price Markup Margin</span>
              <span className="text-pink-400 font-mono font-bold">+{margin}% Profit</span>
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="number"
                  min="0"
                  max="500"
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value) || 0)}
                  className="w-full bg-slate-950/80 border border-slate-700/80 rounded-2xl p-3 pl-9 text-slate-100 text-xs sm:text-sm font-mono focus:border-pink-500 focus:outline-none"
                />
                <Percent className="w-4 h-4 text-pink-400 absolute left-3 top-3.5" />
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 15, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setMargin(preset);
                    }}
                    className={`px-3 py-3 rounded-xl text-xs font-black transition border cursor-pointer ${
                      margin === preset
                        ? 'bg-pink-600 border-pink-400 text-white shadow-md'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset === 0 ? '0% (Live)' : `+${preset}%`}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-2 leading-relaxed bg-slate-950/40 border border-slate-850 p-2.5 rounded-xl">
              ✨ <span className="text-pink-400 font-extrabold">Tip:</span> Piliin ang <span className="text-pink-300 font-black font-mono">0% (Live)</span> para gayahin nang eksakto ang presyo mula sa live SMM provider nang walang markup.
            </p>
          </div>
        </div>

        {/* Sync Options */}
        <label className="flex items-center gap-3 p-3 bg-slate-950/60 rounded-2xl border border-slate-800 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={replaceServices}
            onChange={(e) => setReplaceServices(e.target.checked)}
            className="w-4 h-4 accent-pink-500 rounded cursor-pointer"
          />
          <div>
            <div className="font-bold text-slate-200">Replace existing services with provider catalog</div>
            <div className="text-[11px] text-slate-400">Updates all services, pricing with margin, and category groupings</div>
          </div>
        </label>

        {/* Submit / Connect Action Button */}
        <button
          type="submit"
          disabled={isConnecting}
          className="w-full py-4 bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 hover:from-pink-400 hover:to-cyan-400 text-white font-black text-sm rounded-2xl shadow-xl shadow-pink-500/25 transition-all transform active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-50"
        >
          {isConnecting ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Connecting & Syncing Provider Catalog...</span>
            </>
          ) : (
            <>
              <Zap className="w-5 h-5 fill-white" />
              <span>Save & Connect API Provider</span>
            </>
          )}
        </button>
      </form>

      {/* Connected Providers List */}
      {providers.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>Connected SMM Providers ({providers.length})</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">Live API Connections</span>
          </div>

          <div className="space-y-3">
            {providers.map((p) => (
              <div
                key={p.id}
                className="bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-white text-sm">{p.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        p.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-700/50 text-slate-400'
                      }`}
                    >
                      {p.status}
                    </span>
                    <span className="text-xs font-mono text-pink-400 font-bold">
                      +{p.marginPercent}% Markup
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-400 truncate max-w-md">
                    {p.apiUrl}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono flex items-center gap-3">
                    <span>
                      Balance:{' '}
                      <strong className="text-emerald-400">
                        {p.currency || 'USD'} {p.cachedBalance || '0.00'}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Synced:{' '}
                      <strong className="text-cyan-400">{p.totalServicesSynced || 0}</strong>{' '}
                      services
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {onSyncProvider && (
                    <button
                      type="button"
                      disabled={syncingId === p.id}
                      onClick={() => handleSync(p.id)}
                      className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${syncingId === p.id ? 'animate-spin' : ''}`}
                      />
                      <span>Resync</span>
                    </button>
                  )}

                  {onDeleteProvider && (
                    <button
                      type="button"
                      onClick={async () => {
                        soundManager.playPop();
                        await onDeleteProvider(p.id);
                      }}
                      className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-xs cursor-pointer transition"
                      title="Remove Provider"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Users,
  Shield,
  RefreshCw,
  Plus,
  Minus,
  Search,
  Send,
  Database,
  Lock,
  DollarSign,
  Layers,
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Zap,
  Settings,
  Trash2,
  UserCheck,
  UserX,
  AlertTriangle,
  Link as LinkIcon,
  Key,
  Heart,
  Eye,
  EyeOff,
  Save,
  Check,
  Globe,
  ExternalLink,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
} from 'lucide-react';
import {
  AnalyticsReport,
  AdminActivityLog,
  User,
  SMMOrder,
  ApiProvider,
  SMMService,
  OrderStatus,
  SiteConfig,
  SavedApiEndpoint,
  PaymentDeposit,
} from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { parseApiResponse } from '../utils/apiHelper';
import { soundManager } from '../utils/audio';

interface AdminPanelProps {
  currentUser?: User | null;
  analytics: AnalyticsReport | null;
  logs: AdminActivityLog[];
  users: User[];
  orders: SMMOrder[];
  providers: ApiProvider[];
  services: SMMService[];
  siteConfig?: SiteConfig | null;
  savedUrls?: SavedApiEndpoint[];
  deposits?: PaymentDeposit[];
  onRefreshDeposits?: () => Promise<void> | void;
  onApproveDeposit?: (depositId: string, verifiedAmount?: number) => Promise<boolean>;
  onDirectCreditDeposit?: (params: {
    username: string;
    amount: number;
    method: 'gcash' | 'paymaya';
    referenceNo?: string;
  }) => Promise<boolean>;
  onRejectDeposit?: (depositId: string) => Promise<boolean>;
  onAdjustBalance: (userId: string, amount: number) => Promise<boolean>;
  onToggleBlockUser: (userId: string, isBlocked: boolean) => Promise<boolean>;
  onAddProvider: (name: string, apiUrl: string, apiKey: string, marginPercent: number) => Promise<boolean>;
  onSaveAndSyncProvider?: (params: {
    providerId?: string;
    name: string;
    apiUrl: string;
    apiKey: string;
    marginPercent: number;
    replaceExistingServices?: boolean;
  }) => Promise<{ success: boolean; balance?: string; currency?: string; syncedCount?: number; error?: string }>;
  onSyncProvider: (providerId: string) => Promise<boolean>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<boolean>;
  onBroadcastNotif: (title: string, message: string, category: string, badgeText?: string) => Promise<boolean>;
  onAddService: (data: Partial<SMMService>) => Promise<boolean>;
  onUpdateSiteConfig?: (data: Partial<SiteConfig>) => Promise<boolean>;
  onDeleteService?: (serviceId: number) => Promise<boolean>;
  onDeleteProvider?: (providerId: string) => Promise<boolean>;
  onAddSavedUrl?: (url: string, name?: string, key?: string) => Promise<boolean>;
  onDeleteSavedUrl?: (id: string) => Promise<boolean>;
  onChangeUserRole?: (userId: string, role: 'user' | 'admin') => Promise<boolean>;
  onUpdateUserDiscount?: (userId: string, discountPercent: number) => Promise<boolean>;
  onBulkUpdatePrices?: (multiplier: number) => Promise<boolean>;
  onDeleteUser?: (userId: string) => Promise<boolean>;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  analytics,
  logs,
  users,
  orders,
  providers,
  services,
  siteConfig,
  savedUrls = [],
  deposits = [],
  onRefreshDeposits,
  onApproveDeposit,
  onDirectCreditDeposit,
  onRejectDeposit,
  onAdjustBalance,
  onToggleBlockUser,
  onAddProvider,
  onSaveAndSyncProvider,
  onSyncProvider,
  onUpdateOrderStatus,
  onBroadcastNotif,
  onAddService,
  onUpdateSiteConfig,
  onDeleteService,
  onDeleteProvider,
  onAddSavedUrl,
  onDeleteSavedUrl,
  onChangeUserRole,
  onUpdateUserDiscount,
  onBulkUpdatePrices,
  onDeleteUser,
}) => {
  // Check if owner or anon user
  const isOwnerOrAnon = !currentUser || ['owner', 'anon'].includes(currentUser.username?.toLowerCase() || '') || currentUser.isAnonymous;

  const hasPendingDeposits = deposits.some((d) => d.status === 'Pending');
  const [activeAdminTab, setActiveAdminTab] = useState<
    'site_config' | 'deposits' | 'analytics' | 'providers' | 'services' | 'users' | 'orders' | 'logs' | 'broadcast' | 'admin_discount'
  >(hasPendingDeposits || !isOwnerOrAnon ? 'deposits' : 'site_config');
  const [isRefreshingDeposits, setIsRefreshingDeposits] = useState(false);

  // Site Config State
  const [cfgName, setCfgName] = useState(siteConfig?.siteName || 'ChibiBoost SMM');
  const [cfgSlogan, setCfgSlogan] = useState(siteConfig?.siteSlogan || 'Philippines #1 SMM Engine');
  const [cfgSymbol, setCfgSymbol] = useState(siteConfig?.currencySymbol || '₱');
  const [cfgCode, setCfgCode] = useState(siteConfig?.currencyCode || 'PHP');
  const [cfgMarkup, setCfgMarkup] = useState<number | string>(siteConfig?.globalMarkupPercent ?? 20);
  const [cfgMinDep, setCfgMinDep] = useState<number | string>(siteConfig?.minDepositAmount ?? 50);
  const [cfgSignupBal, setCfgSignupBal] = useState<number | string>(siteConfig?.defaultSignupBalance ?? 0);
  const [cfgMaint, setCfgMaint] = useState(siteConfig?.maintenanceMode || false);
  const [cfgAutoFwd, setCfgAutoFwd] = useState(siteConfig?.autoForwardOrders || true);
  const [cfgAnnounce, setCfgAnnounce] = useState(siteConfig?.announcementText || '');
  const [cfgTelegram, setCfgTelegram] = useState(siteConfig?.supportTelegram || '');
  const [cfgEmail, setCfgEmail] = useState(siteConfig?.supportEmail || '');
  // Manual Payment Settings
  const [cfgGcashNumber, setCfgGcashNumber] = useState(siteConfig?.gcashNumber || '09918273645');
  const [cfgGcashAccountName, setCfgGcashAccountName] = useState(siteConfig?.gcashAccountName || 'SITE OWNER / CHIBIBOOST');
  const [cfgMayaNumber, setCfgMayaNumber] = useState(siteConfig?.mayaNumber || '09918273645');
  const [cfgMayaAccountName, setCfgMayaAccountName] = useState(siteConfig?.mayaAccountName || 'SITE OWNER / CHIBIBOOST');
  const [cfgManualInstructions, setCfgManualInstructions] = useState(siteConfig?.manualPaymentInstructions || '');

  // Bulk Price multiplier state
  const [bulkMultiplier, setBulkMultiplier] = useState<number | string>(1.1);

  // Super Admin Services 10 by 10 Load More State
  const [visibleServicesCount, setVisibleServicesCount] = useState<number>(10);
  const [adminServiceSearch, setAdminServiceSearch] = useState<string>('');
  const [servName, setServName] = useState<string>('');
  const [servCat, setServCat] = useState<string>('General');
  const [servPlatform, setServPlatform] = useState<string>('other');
  const [servRate, setServRate] = useState<number | string>('');

  // Live timer for real-time online/offline calculation
  const [nowTime, setNowTime] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(Date.now());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (siteConfig) {
      setCfgName(siteConfig.siteName);
      setCfgSlogan(siteConfig.siteSlogan);
      setCfgSymbol(siteConfig.currencySymbol);
      setCfgCode(siteConfig.currencyCode);
      setCfgMarkup(siteConfig.globalMarkupPercent);
      setCfgMinDep(siteConfig.minDepositAmount);
      setCfgSignupBal(siteConfig.defaultSignupBalance);
      setCfgMaint(siteConfig.maintenanceMode);
      setCfgAutoFwd(siteConfig.autoForwardOrders);
      setCfgAnnounce(siteConfig.announcementText || '');
      setCfgTelegram(siteConfig.supportTelegram || '');
      setCfgEmail(siteConfig.supportEmail || '');
      setCfgGcashNumber(siteConfig.gcashNumber || '09918273645');
      setCfgGcashAccountName(siteConfig.gcashAccountName || 'SITE OWNER / CHIBIBOOST');
      setCfgMayaNumber(siteConfig.mayaNumber || '09918273645');
      setCfgMayaAccountName(siteConfig.mayaAccountName || 'SITE OWNER / CHIBIBOOST');
      setCfgManualInstructions(siteConfig.manualPaymentInstructions || '');
    }
  }, [siteConfig]);

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSiteConfig) return;
    soundManager.playPop();
    const ok = await onUpdateSiteConfig({
      siteName: cfgName,
      siteSlogan: cfgSlogan,
      currencySymbol: cfgSymbol,
      currencyCode: cfgCode,
      globalMarkupPercent: Number(cfgMarkup),
      minDepositAmount: Number(cfgMinDep),
      defaultSignupBalance: Number(cfgSignupBal),
      maintenanceMode: cfgMaint,
      autoForwardOrders: cfgAutoFwd,
      announcementText: cfgAnnounce,
      supportTelegram: cfgTelegram,
      supportEmail: cfgEmail,
      gcashNumber: cfgGcashNumber,
      gcashAccountName: cfgGcashAccountName,
      mayaNumber: cfgMayaNumber,
      mayaAccountName: cfgMayaAccountName,
      manualPaymentInstructions: cfgManualInstructions,
    });
    if (ok) {
      soundManager.playSuccessChime();
    }
  };

  // Balance adjustment & Member filter state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [balanceAction, setBalanceAction] = useState<'add' | 'deduct'>('add');
  const [adjustAmountInput, setAdjustAmountInput] = useState<number | string>(100);
  const [memberListSearch, setMemberListSearch] = useState('');
  const [memberStatusTab, setMemberStatusTab] = useState<'all' | 'online' | 'offline'>('all');
  const [adminDiscountInputs, setAdminDiscountInputs] = useState<Record<string, number>>({});

  // Cash-in Deposits state
  const [depositFilter, setDepositFilter] = useState<'all' | 'Pending' | 'Completed' | 'Rejected'>('Pending');
  const [depositSearch, setDepositSearch] = useState('');
  const [approvingDepositId, setApprovingDepositId] = useState<string | null>(null);
  const [rejectingDepositId, setRejectingDepositId] = useState<string | null>(null);
  const [depositAmountEdits, setDepositAmountEdits] = useState<Record<string, string>>({});
  const [directUsername, setDirectUsername] = useState('');
  const [directAmount, setDirectAmount] = useState('');
  const [directMethod, setDirectMethod] = useState<'gcash' | 'paymaya'>('gcash');
  const [directRef, setDirectRef] = useState('');
  const [isDirectCrediting, setIsDirectCrediting] = useState(false);

  // New Provider & Live Sync state
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [provName, setProvName] = useState('');
  const [provUrl, setProvUrl] = useState('');
  const [provKey, setProvKey] = useState('');
  const [provMargin, setProvMargin] = useState<number | string>(20);
  const [replaceExisting, setReplaceExisting] = useState<boolean>(true);
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [isSavingAndSyncing, setIsSavingAndSyncing] = useState<boolean>(false);
  const [isCheckingBalance, setIsCheckingBalance] = useState<boolean>(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [savedUrlNameInput, setSavedUrlNameInput] = useState('');
  const [syncStatusBanner, setSyncStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    balance?: string;
    currency?: string;
    count?: number;
  } | null>(null);

  // Auto-populate from existing providers on load if inputs empty
  useEffect(() => {
    if (providers && providers.length > 0 && !provUrl) {
      const p = providers[0];
      setSelectedProviderId(p.id);
      setProvName(p.name || 'Master SMM Provider');
      setProvUrl(p.apiUrl || '');
      setProvKey(p.apiKey || '');
      setProvMargin(p.marginPercent || 20);
    }
  }, [providers]);

  const [isSyncingAllBalances, setIsSyncingAllBalances] = useState<boolean>(false);

  const handleSyncAllBalances = async () => {
    soundManager.playPop();
    setIsSyncingAllBalances(true);
    try {
      const token = localStorage.getItem('chibi_session_token') || '';
      const res = await fetch('/api/admin/sync-balance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const { ok, data } = await parseApiResponse(res);
      if (ok && data?.success) {
        soundManager.playSuccessChime();
        if (data.providers && Array.isArray(data.providers)) {
          const newBalances: Record<string, string> = {};
          data.providers.forEach((p: any) => {
            newBalances[p.id] = `Balance: ${p.currency || 'USD'} ${p.balance}`;
          });
          setProviderBalances((prev) => ({ ...prev, ...newBalances }));
        }
        if (onSyncProvider && providers.length > 0) {
          await onSyncProvider(providers[0].id);
        }
      } else {
        soundManager.playError();
      }
    } catch (err) {
      soundManager.playError();
    } finally {
      setIsSyncingAllBalances(false);
    }
  };

  const handleSaveAndSync = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!provUrl || !provKey) {
      setSyncStatusBanner({
        type: 'error',
        message: 'Please enter both the SMM API URL Endpoint and the API Secret Key.',
      });
      return;
    }
    soundManager.playPop();
    setIsSavingAndSyncing(true);
    setSyncStatusBanner(null);

    try {
      if (onSaveAndSyncProvider) {
        const result = await onSaveAndSyncProvider({
          providerId: selectedProviderId || undefined,
          name: provName || 'SMM Provider',
          apiUrl: provUrl,
          apiKey: provKey,
          marginPercent: provMargin,
          replaceExistingServices: replaceExisting,
        });

        if (result.success) {
          soundManager.playSuccessChime();
          setSyncStatusBanner({
            type: 'success',
            message: `Successfully connected & synced ${result.syncedCount || 0} real services from provider!`,
            balance: result.balance,
            currency: result.currency,
            count: result.syncedCount,
          });
        } else {
          soundManager.playError();
          setSyncStatusBanner({
            type: 'error',
            message: result.error || 'Failed to sync with SMM provider API. Check URL and Key.',
          });
        }
      }
    } catch (err: any) {
      soundManager.playError();
      setSyncStatusBanner({
        type: 'error',
        message: err.message || 'Connection error. Check your API URL and credentials.',
      });
    } finally {
      setIsSavingAndSyncing(false);
    }
  };

  const handleSaveCurrentUrl = async () => {
    if (!provUrl || !onAddSavedUrl) return;
    soundManager.playPop();
    const ok = await onAddSavedUrl(provUrl, savedUrlNameInput || provName || 'SMM API Endpoint', provKey);
    if (ok) {
      soundManager.playSuccessChime();
      setSavedUrlNameInput('');
    }
  };

  const handleSelectSavedUrl = (endpoint: SavedApiEndpoint) => {
    soundManager.playPop();
    const urlToSet = endpoint.apiUrl || endpoint.url || '';
    setProvUrl(urlToSet);
    if (endpoint.name && !provName) setProvName(endpoint.name);
    if (endpoint.apiKey || endpoint.key) setProvKey(endpoint.apiKey || endpoint.key || '');
  };

  // Broadcast state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifBadge, setNotifBadge] = useState('PROMO');

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    const numAmount = Math.abs(Number(adjustAmountInput) || 0);
    if (numAmount <= 0) return;
    const finalAmount = balanceAction === 'add' ? numAmount : -numAmount;
    soundManager.playPop();
    const ok = await onAdjustBalance(selectedUserId, finalAmount);
    if (ok) {
      soundManager.playSuccessChime();
    }
  };

  const handleCreateProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provName || !provUrl || !provKey) return;
    soundManager.playPop();
    const ok = await onAddProvider(provName, provUrl, provKey, provMargin);
    if (ok) {
      soundManager.playSuccessChime();
      setProvName('');
      setProvUrl('');
      setProvKey('');
    }
  };

  const [testingId, setTestingId] = useState<string | null>(null);
  const [providerBalances, setProviderBalances] = useState<Record<string, string>>({});

  const handleTestProvider = async (provId: string, apiUrl: string, apiKey: string) => {
    soundManager.playPop();
    setTestingId(provId);
    try {
      const token = localStorage.getItem('chibi_session_token') || '';
      const res = await fetch('/api/admin/providers/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ providerId: provId, apiUrl, apiKey }),
      });
      const { ok, data } = await parseApiResponse(res);
      if (ok && data?.success) {
        soundManager.playSuccessChime();
        setProviderBalances((prev) => ({
          ...prev,
          [provId]: `Balance: ₱${data.balance} (${data.currency || 'Active'})`,
        }));
        if (onBroadcastNotif) {
          onBroadcastNotif('Provider Connected', data.message, 'info', 'SYSTEM');
        }
      }
    } catch (err) {
      soundManager.playError();
    } finally {
      setTestingId(null);
    }
  };

  const handleSyncProvider = async (provId: string) => {
    soundManager.playPop();
    setSyncingId(provId);
    try {
      const ok = await onSyncProvider(provId);
      if (ok) soundManager.playSuccessChime();
    } finally {
      setSyncingId(null);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle || !notifMsg) return;
    soundManager.playPop();
    const ok = await onBroadcastNotif(notifTitle, notifMsg, 'promo', notifBadge);
    if (ok) {
      soundManager.playSuccessChime();
      setNotifTitle('');
      setNotifMsg('');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!servName || !servRate) return;
    soundManager.playPop();
    const ok = await onAddService({
      name: servName,
      category: servCat,
      platform: servPlatform as any,
      ratePer1000: servRate,
      min: 100,
      max: 50000,
      description: 'Custom service added by Admin.',
    });
    if (ok) {
      soundManager.playSuccessChime();
      setServName('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 border border-purple-500/40 rounded-3xl p-6 shadow-2xl">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ChibiAvatar type="mecha" size="hero" animated />
            <div>
              <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-300 border border-amber-500/40 px-3 py-1 rounded-full text-xs font-bold mb-2">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>SUPER ADMIN CONTROL PANEL</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                ChibiBoost Administration & Activity Logging
              </h1>
              <p className="text-xs text-slate-300 mt-1 max-w-xl">
                Configure SMM API Providers, fetch external services, set price margins, manage user balances, and review security audit logs.
              </p>
            </div>
          </div>

          {/* SMM Provider Balance Indicator Widget */}
          <div className="bg-slate-950/80 border border-purple-500/30 p-4 rounded-2xl flex flex-col gap-2 min-w-[240px] max-w-full shadow-lg backdrop-blur-md self-stretch lg:self-auto">
            <div className="text-[10px] font-black tracking-widest text-pink-400 uppercase flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>PROVIDER LIVE BALANCE</span>
              </div>
              <button
                type="button"
                onClick={handleSyncAllBalances}
                disabled={isSyncingAllBalances}
                title="Sync all provider balances"
                className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAllBalances ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {providers && providers.length > 0 ? (
              <div className="space-y-2">
                {providers.map((p) => {
                  const displayBal = providerBalances[p.id] || (p.cachedBalance ? `Balance: ${p.currency || 'USD'} ${p.cachedBalance}` : null);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-4 border-b border-slate-800/60 pb-1.5 last:border-0 last:pb-0">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-bold text-slate-200 truncate">{p.name}</span>
                        <span className="text-[9px] text-slate-500 font-mono truncate">{p.apiUrl.replace('https://', '').replace('http://', '').split('/')[0]}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-black text-emerald-400 font-mono block">
                          {displayBal ? displayBal.replace('Balance: ', '') : 'Click Sync'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[10px] text-slate-400 text-center py-2">No SMM Providers linked.</p>
            )}
          </div>
        </div>
      </div>

      {/* Pending Deposits Quick Jump Banner */}
      {activeAdminTab !== 'deposits' && deposits.filter((d) => d.status === 'Pending').length > 0 && (
        <button
          type="button"
          onClick={() => {
            soundManager.playPop();
            setActiveAdminTab('deposits');
            setDepositFilter('Pending');
            if (onRefreshDeposits) void onRefreshDeposits();
          }}
          className="w-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer shadow-lg"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Wallet className="w-5 h-5 text-amber-300 shrink-0 animate-pulse" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-amber-200 truncate">
                {deposits.filter((d) => d.status === 'Pending').length} Pending Deposit Request(s) Waiting for Approval
              </div>
              <div className="text-[11px] text-amber-300/80 truncate">
                Tap here to verify reference number and credit user balance
              </div>
            </div>
          </div>
          <span className="shrink-0 bg-amber-500 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl">
            Open Deposits
          </span>
        </button>
      )}

      {/* Admin Nav Tabs */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl">
        <div className="grid grid-cols-5 md:grid-cols-9 gap-2.5 sm:gap-3 justify-items-center">
          {[
            { id: 'site_config', label: 'Settings', icon: Settings, emoji: '⚙️' },
            {
              id: 'deposits',
              label: 'Deposits',
              icon: Wallet,
              emoji: '💳',
              badge: deposits.filter((d) => d.status === 'Pending').length,
            },
            { id: 'analytics', label: 'Analytics', icon: BarChart3, emoji: '📊' },
            { id: 'services', label: 'Services', icon: Layers, emoji: '🛍️' },
            { id: 'users', label: 'Users', icon: Users, emoji: '👥' },
            { id: 'orders', label: 'Orders', icon: Activity, emoji: '📦' },
            { id: 'logs', label: 'Logs', icon: Lock, emoji: '📜' },
            { id: 'broadcast', label: 'Broadcast', icon: Send, emoji: '📢' },
            { id: 'admin_discount', label: 'Discounts', icon: Percent, emoji: '🏷️' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeAdminTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  soundManager.playPop();
                  setActiveAdminTab(tab.id as any);
                  if (tab.id === 'deposits' && onRefreshDeposits) {
                    void onRefreshDeposits();
                  }
                }}
                className="flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer group relative"
              >
                <div
                  className={`w-11 h-11 sm:w-13 sm:h-13 rounded-full flex flex-col items-center justify-center border-2 transition-all relative ${
                    isActive
                      ? 'bg-gradient-to-br from-purple-600 via-pink-500 to-pink-600 text-white border-pink-400 shadow-lg shadow-pink-500/30 scale-105'
                      : 'bg-slate-850/80 border-slate-800 text-slate-300 hover:border-slate-500 hover:bg-slate-700 group-hover:scale-105'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="absolute -bottom-1 -right-1 text-[10px] sm:text-xs bg-slate-950 px-1 py-0.5 rounded-full border border-slate-800">
                    {tab.emoji}
                  </span>
                  {Boolean(tab.badge && tab.badge > 0) && (
                    <span className="absolute -top-1 -right-1 bg-amber-500 text-slate-950 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-slate-900 animate-pulse shadow-md">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-black tracking-tight text-center truncate w-full transition ${
                    isActive ? 'text-pink-400 font-black' : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* CASH-IN DEPOSITS APPROVAL VIEW */}
      {activeAdminTab === 'deposits' && (
        <div className="bg-slate-900/90 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-400" />
                <h3 className="font-black text-emerald-300 text-lg uppercase tracking-wider">
                  Cash-In Verification & Deposit Approval Queue
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Review submitted GCash/Maya Reference Numbers. Click Approve to credit the user balance immediately.
              </p>
            </div>

            {/* Filter Pills & Stats */}
            <div className="flex items-center gap-2 flex-wrap">
              {(['Pending', 'all', 'Completed', 'Rejected'] as const).map((filterKey) => {
                const count =
                  filterKey === 'all'
                    ? deposits.length
                    : deposits.filter((d) => d.status === filterKey).length;
                return (
                  <button
                    key={filterKey}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setDepositFilter(filterKey);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                      depositFilter === filterKey
                        ? filterKey === 'Pending'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md font-black'
                          : 'bg-emerald-500 text-white border-emerald-400 shadow-md font-black'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="capitalize">{filterKey}</span>
                    <span className="bg-slate-900/60 px-1.5 py-0.5 rounded-md text-[10px] font-mono">
                      {count}
                    </span>
                  </button>
                );
              })}
              {onRefreshDeposits && (
                <button
                  type="button"
                  disabled={isRefreshingDeposits}
                  onClick={async () => {
                    soundManager.playPop();
                    setIsRefreshingDeposits(true);
                    await onRefreshDeposits();
                    setIsRefreshingDeposits(false);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingDeposits ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingDeposits ? 'Syncing...' : 'Refresh'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Direct Username Verification & Any-Amount Credit */}
          {onDirectCreditDeposit && (() => {
            const cleanTarget = directUsername.trim().toLowerCase();
            const matchedUser = cleanTarget
              ? users.find((u) => u.username.toLowerCase() === cleanTarget)
              : undefined;
            const parsedDirectAmount = parseFloat(directAmount) || 0;

            return (
              <div className="bg-slate-950/85 border border-purple-500/35 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-emerald-400" />
                      <span>Verify Username & Credit Balance (Any Amount)</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Ilagay ang username at exact amount para ma-verify, ma-approve, at malagyan agad ng balance ang user.
                    </p>
                  </div>
                  {cleanTarget && (
                    matchedUser ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 rounded-xl">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Verified @{matchedUser.username} · Bal: ₱{(matchedUser.balance || 0).toFixed(2)}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/35 px-2.5 py-1 rounded-xl">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                        <span>Username not found</span>
                      </span>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-purple-400 font-mono">@</span>
                    <input
                      type="text"
                      placeholder="Target username"
                      value={directUsername}
                      onChange={(e) => setDirectUsername(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-7 pr-3 py-2 text-xs text-slate-100 font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-emerald-400 font-mono">₱</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Any amount (e.g. 25.50)"
                      value={directAmount}
                      onChange={(e) => {
                        if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
                          setDirectAmount(e.target.value);
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-7 pr-3 py-2 text-xs text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="flex gap-1.5">
                    {(['gcash', 'paymaya'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          soundManager.playPop();
                          setDirectMethod(m);
                        }}
                        className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase border transition cursor-pointer ${
                          directMethod === m
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {m === 'paymaya' ? 'Maya' : 'GCash'}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Ref No. (optional)"
                    value={directRef}
                    onChange={(e) => setDirectRef(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-emerald-500"
                  />

                  <button
                    type="button"
                    disabled={isDirectCrediting || !matchedUser || parsedDirectAmount <= 0}
                    onClick={async () => {
                      if (!matchedUser || parsedDirectAmount <= 0) return;
                      setIsDirectCrediting(true);
                      soundManager.playPop();
                      const ok = await onDirectCreditDeposit({
                        username: matchedUser.username,
                        amount: parsedDirectAmount,
                        method: directMethod,
                        referenceNo: directRef.trim() || undefined,
                      });
                      setIsDirectCrediting(false);
                      if (ok) {
                        soundManager.playSuccessChime();
                        setDirectAmount('');
                        setDirectRef('');
                      }
                    }}
                    className="px-3.5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs rounded-xl shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{isDirectCrediting ? 'Crediting...' : 'Verify & Credit'}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Reference Number, Username, or Deposit ID..."
              value={depositSearch}
              onChange={(e) => setDepositSearch(e.target.value)}
              className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {/* Deposits List */}
          {(() => {
            const filteredDeposits = deposits
              .filter((d) => {
                if (depositFilter !== 'all' && d.status !== depositFilter) return false;
                if (depositSearch.trim()) {
                  const s = depositSearch.toLowerCase();
                  const matchRef = d.referenceNo?.toLowerCase().includes(s);
                  const matchUsername = (d.username || '').toLowerCase().includes(s);
                  const matchSubmittedBy = (d.submittedBy || '').toLowerCase().includes(s);
                  const matchUser = (d.userId || '').toLowerCase().includes(s);
                  const matchId = (d.id || '').toLowerCase().includes(s);
                  return matchRef || matchUsername || matchSubmittedBy || matchUser || matchId;
                }
                return true;
              })
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            if (filteredDeposits.length === 0) {
              return (
                <div className="text-center py-12 bg-slate-950/40 rounded-2xl border border-slate-800/60 space-y-2">
                  <Clock className="w-8 h-8 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-400">No deposit requests found in this view.</p>
                  <p className="text-xs text-slate-500">
                    When customers submit Reference Numbers on the Add Funds page, they will appear here for verification.
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {filteredDeposits.map((dep) => {
                  const isPending = dep.status === 'Pending';
                  const userObj = users.find((u) => u.id === dep.userId);
                  const username = userObj?.username || dep.username || dep.userId || 'Unknown User';
                  const editedAmtStr = depositAmountEdits[dep.id];
                  const resolvedApproveAmt =
                    editedAmtStr !== undefined && editedAmtStr !== ''
                      ? parseFloat(editedAmtStr)
                      : undefined;

                  return (
                    <div
                      key={dep.id}
                      className={`p-4 rounded-2xl border transition ${
                        isPending
                          ? 'bg-slate-950 border-amber-500/40 shadow-lg shadow-amber-500/5'
                          : dep.status === 'Completed'
                          ? 'bg-slate-950/70 border-emerald-500/20'
                          : 'bg-slate-950/50 border-rose-500/20 opacity-75'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <div className="shrink-0 mt-0.5">
                            {isPending ? (
                              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                                <Clock className="w-5 h-5 animate-pulse" />
                              </div>
                            ) : dep.status === 'Completed' ? (
                              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                                <CheckCircle2 className="w-5 h-5" />
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
                                <XCircle className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-400">Ref No:</span>
                              <span className="text-sm font-mono font-black text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                                {dep.referenceNo || 'N/A'}
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                  isPending
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                                    : dep.status === 'Completed'
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                }`}
                              >
                                {dep.status}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-xs text-slate-400 flex-wrap">
                              <span>
                                Target: <strong className="text-purple-300">@{username}</strong>
                                {userObj && (
                                  <span className="text-[10px] text-emerald-400 font-mono ml-1.5">
                                    (Bal: ₱{(userObj.balance || 0).toFixed(2)})
                                  </span>
                                )}
                              </span>
                              {dep.submittedBy && dep.submittedBy.toLowerCase() !== username.toLowerCase() && (
                                <>
                                  <span>•</span>
                                  <span>By: <strong className="text-slate-300">@{dep.submittedBy}</strong></span>
                                </>
                              )}
                              <span>•</span>
                              <span>Method: <strong className="text-slate-200 uppercase">{dep.method}</strong></span>
                              <span>•</span>
                              <span className="font-mono text-[11px]">
                                {new Date(dep.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Amount & Actions */}
                        <div className="flex flex-wrap items-center gap-3 justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                          {isPending ? (
                            <div className="text-left sm:text-right shrink-0">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block mb-0.5">
                                Verified Amount (₱)
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={editedAmtStr !== undefined ? editedAmtStr : String(dep.amount)}
                                onChange={(e) => {
                                  if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
                                    setDepositAmountEdits((prev) => ({
                                      ...prev,
                                      [dep.id]: e.target.value,
                                    }));
                                  }
                                }}
                                className="w-28 bg-slate-900 border border-emerald-500/40 rounded-xl px-2.5 py-1 text-right text-sm font-black text-emerald-400 font-mono focus:outline-none focus:border-emerald-400"
                              />
                            </div>
                          ) : (
                            <div className="text-right shrink-0">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block">Amount</span>
                              <span className="text-lg font-black text-emerald-400 font-mono">
                                ₱{dep.amount.toFixed(2)}
                              </span>
                            </div>
                          )}

                          {isPending && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  approvingDepositId === dep.id ||
                                  rejectingDepositId === dep.id ||
                                  (resolvedApproveAmt !== undefined && (isNaN(resolvedApproveAmt) || resolvedApproveAmt <= 0))
                                }
                                onClick={async () => {
                                  if (!onApproveDeposit) return;
                                  setApprovingDepositId(dep.id);
                                  soundManager.playPop();
                                  await onApproveDeposit(dep.id, resolvedApproveAmt);
                                  setApprovingDepositId(null);
                                }}
                                className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>{approvingDepositId === dep.id ? 'Approving...' : 'Approve & Credit'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={approvingDepositId === dep.id || rejectingDepositId === dep.id}
                                onClick={async () => {
                                  if (!onRejectDeposit) return;
                                  setRejectingDepositId(dep.id);
                                  soundManager.playPop();
                                  await onRejectDeposit(dep.id);
                                  setRejectingDepositId(null);
                                }}
                                className="px-3 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>{rejectingDepositId === dep.id ? 'Rejecting...' : 'Reject'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* ADMIN WHOLESALE DISCOUNT ADJUSTMENT GRID (ON TAPPING DISCOUNTS TAB) */}
      {activeAdminTab === 'admin_discount' && (
        <div className="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="font-black text-amber-300 text-base uppercase tracking-wider">
                  Admin Wholesale Discount Rate
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {isOwnerOrAnon
                  ? 'Set custom wholesale discount rates for admin accounts. Discount applies automatically when placing orders.'
                  : 'View-only access for staff administrators. Rates are automatically applied to your wholesale orders.'}
              </p>
            </div>

            <div className="flex items-center gap-2 bg-slate-950 px-3.5 py-2 rounded-2xl border border-slate-800 self-start sm:self-auto">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Global Default:</span>
              <span className="text-sm font-black text-amber-400 font-mono">{siteConfig?.adminDiscountRate || 15}% OFF</span>
            </div>
          </div>

          {!isOwnerOrAnon && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3">
              <Lock className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <h4 className="text-xs font-bold text-amber-300">Staff Admin View Mode</h4>
                <p className="text-[11px] text-slate-300">
                  You are viewing the active wholesale discount rates. Modification of discount rates is restricted to Super Admin (@anon / @owner).
                </p>
              </div>
            </div>
          )}

          {/* Grid of Admin Accounts */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
            {users.filter(u => u.role === 'admin' || ['admin', 'anon', 'owner'].includes(u.username.toLowerCase())).map((adm) => {
              const currentDiscount = adm.customDiscount !== undefined ? adm.customDiscount : (siteConfig?.adminDiscountRate || 15);
              const selectedVal = adminDiscountInputs[adm.id] !== undefined ? adminDiscountInputs[adm.id] : currentDiscount;
              const sampleRate = 100;
              const discountedRate = sampleRate * (1 - (isOwnerOrAnon ? selectedVal : currentDiscount) / 100);

              return (
                <div key={adm.id} className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-md hover:border-slate-700 transition">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <ChibiAvatar type={adm.avatarChibi || 'mecha'} size="sm" />
                      <div>
                        <div className="font-extrabold text-white text-sm flex items-center gap-1.5">
                          <span>@{adm.username}</span>
                          <span className="text-[9px] font-black text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/30 uppercase">
                            ADMIN
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">ID: {adm.id}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase">Active Rate</span>
                      <span className="text-xs font-black text-amber-400 font-mono">{currentDiscount}% OFF</span>
                    </div>
                  </div>

                  {isOwnerOrAnon ? (
                    <>
                      {/* Quick Presets */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-slate-300 font-bold uppercase tracking-wider block">Select Discount Preset:</label>
                        <div className="flex flex-wrap gap-1.5">
                          {[0, 5, 10, 15, 20, 25, 30, 50].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setAdminDiscountInputs(prev => ({ ...prev, [adm.id]: preset }));
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition cursor-pointer ${
                                selectedVal === preset
                                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              {preset}% OFF
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom Range Slider & Live Pricing Preview */}
                      <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800/80 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-bold">Custom Rate:</span>
                          <span className="font-black text-amber-300 font-mono text-sm">{selectedVal}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={selectedVal}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setAdminDiscountInputs(prev => ({ ...prev, [adm.id]: val }));
                          }}
                          className="w-full accent-amber-400 cursor-pointer"
                        />

                        {/* Live Calculation Example */}
                        <div className="flex items-center justify-between text-[11px] font-mono pt-1 border-t border-slate-800/60">
                          <span className="text-slate-400">₱100/k Service ➔</span>
                          <span className="text-emerald-400 font-black">₱{discountedRate.toFixed(2)}/k</span>
                        </div>
                      </div>

                      {/* Save Discount Button */}
                      <button
                        type="button"
                        onClick={async () => {
                          if (onUpdateUserDiscount) {
                            soundManager.playPop();
                            const ok = await onUpdateUserDiscount(adm.id, selectedVal);
                            if (ok) soundManager.playSuccessChime();
                          }
                        }}
                        className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs rounded-xl shadow transition cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save {selectedVal}% Discount for @{adm.username}</span>
                      </button>
                    </>
                  ) : (
                    <div className="bg-slate-900/90 p-3.5 rounded-xl border border-slate-800/80 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Assigned Wholesale Discount:</span>
                        <span className="font-mono font-black text-amber-300 text-sm">{currentDiscount}% OFF</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-slate-800/60">
                        <span className="text-slate-400">Sample ₱100/k Service ➔</span>
                        <span className="text-emerald-400 font-black">₱{discountedRate.toFixed(2)}/k</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500 pt-1">
                        <Lock className="w-3 h-3 text-amber-500/70" />
                        <span>Fixed rate set by Super Admin</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 0: SUPER ADMIN PLATFORM SETTINGS */}
      {activeAdminTab === 'site_config' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black text-pink-400 uppercase tracking-widest bg-pink-500/10 px-2.5 py-1 rounded-full border border-pink-500/30">
                <Sparkles className="w-3 h-3" />
                <span>{isOwnerOrAnon ? 'SUPER ADMIN CONFIGURATION & OVERRIDES' : 'PLATFORM SETTINGS (STAFF ACCESS)'}</span>
              </div>
              <h2 className="text-xl font-black text-white mt-1">Platform Master Settings</h2>
              <p className="text-xs text-slate-400">
                {isOwnerOrAnon
                  ? 'All changes made here take effect globally for all members instantly.'
                  : 'Manage platform settings and cash-in payment accounts.'}
              </p>
            </div>
            <ChibiAvatar type="sakura" size="md" />
          </div>

          {!isOwnerOrAnon && (
            <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
              <div>
                <h4 className="text-xs font-bold text-cyan-300 font-mono">Staff Admin Mode</h4>
                <p className="text-[11px] text-slate-300">
                  You have access to update general platform configurations. Please verify your entries before saving.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveSiteConfig} className="space-y-6 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700/60 space-y-3">
                <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4 text-purple-400" />
                  <span>Branding & Identity</span>
                </h3>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Platform Site Name</label>
                  <input
                    type="text"
                    value={cfgName}
                    onChange={(e) => setCfgName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="e.g. ChibiBoost SMM"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Tagline / Slogan</label>
                  <input
                    type="text"
                    value={cfgSlogan}
                    onChange={(e) => setCfgSlogan(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="e.g. Philippines #1 SMM Engine"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700/60 space-y-4">
              <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span>System Operational Toggles</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-center justify-between p-3.5 bg-slate-900 rounded-xl border border-slate-700/60 cursor-pointer">
                  <div>
                    <div className="font-bold text-slate-200">Maintenance Mode</div>
                    <div className="text-[11px] text-slate-400">Lock non-admin interactions during updates</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cfgMaint}
                    onChange={(e) => setCfgMaint(e.target.checked)}
                    className="w-5 h-5 accent-pink-500 rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 bg-slate-900 rounded-xl border border-slate-700/60 cursor-pointer">
                  <div>
                    <div className="font-bold text-slate-200">Auto Forward Orders to API</div>
                    <div className="text-[11px] text-slate-400">Automatically push placed orders to connected providers</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cfgAutoFwd}
                    onChange={(e) => setCfgAutoFwd(e.target.checked)}
                    className="w-5 h-5 accent-purple-500 rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Global Site Announcement Banner</label>
                <input
                  type="text"
                  value={cfgAnnounce}
                  onChange={(e) => setCfgAnnounce(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
                  placeholder="e.g. ⚡ GCash and Maya automatic deposits active 24/7!"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Support Telegram Handle / Link</label>
                  <input
                    type="text"
                    value={cfgTelegram}
                    onChange={(e) => setCfgTelegram(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="https://t.me/ChibiBoostSupport"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Support Email Address</label>
                  <input
                    type="email"
                    value={cfgEmail}
                    onChange={(e) => setCfgEmail(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-100 font-mono disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="support@chibiboost.ph"
                  />
                </div>
              </div>
            </div>

            {/* MANUAL CASH-IN PAYMENT NUMBERS (GCASH & MAYA) */}
            <div className="bg-slate-800/60 p-5 rounded-2xl border border-emerald-500/40 space-y-4 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="font-extrabold text-white text-sm">
                      Owner Manual Cash-In Payment Numbers (GCash & Maya)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Ang mga numerong ito ang makikita ng customers sa Add Funds page para sa manual transfer.
                    </p>
                  </div>
                </div>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2.5 py-1 rounded-full border border-emerald-500/40 uppercase">
                  Active Numbers
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* GCash Settings */}
                <div className="bg-slate-900/90 p-4 rounded-xl border border-blue-500/30 space-y-3">
                  <div className="flex items-center gap-1.5 text-blue-400 font-black text-xs uppercase tracking-wider">
                    <span>📱</span>
                    <span>GCash Payment Details</span>
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1 text-[11px]">GCash Mobile Number</label>
                    <input
                      type="text"
                      value={cfgGcashNumber}
                      onChange={(e) => setCfgGcashNumber(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-emerald-400 font-mono font-black text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                      placeholder="e.g. 09918273645"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1 text-[11px]">GCash Account Name</label>
                    <input
                      type="text"
                      value={cfgGcashAccountName}
                      onChange={(e) => setCfgGcashAccountName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-bold text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                      placeholder="e.g. JUAN DELA CRUZ / CHIBIBOOST"
                    />
                  </div>
                </div>

                {/* Maya Settings */}
                <div className="bg-slate-900/90 p-4 rounded-xl border border-emerald-500/30 space-y-3">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-black text-xs uppercase tracking-wider">
                    <span>💳</span>
                    <span>Maya Payment Details</span>
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1 text-[11px]">Maya Mobile Number</label>
                    <input
                      type="text"
                      value={cfgMayaNumber}
                      onChange={(e) => setCfgMayaNumber(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-emerald-400 font-mono font-black text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                      placeholder="e.g. 09918273645"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1 text-[11px]">Maya Account Name</label>
                    <input
                      type="text"
                      value={cfgMayaAccountName}
                      onChange={(e) => setCfgMayaAccountName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-bold text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                      placeholder="e.g. JUAN DELA CRUZ / CHIBIBOOST"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1 text-[11px]">Custom Manual Transfer Instructions (Tagalog / English)</label>
                <textarea
                  rows={2}
                  value={cfgManualInstructions}
                  onChange={(e) => setCfgManualInstructions(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                  placeholder="e.g. I-send ang bayad sa GCash o Maya number sa taas, kopyahin ang Ref # at ilagay sa form..."
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-4 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white font-black text-sm rounded-2xl shadow-lg transition cursor-pointer flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>Save & Publish Platform Settings</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 1: ANALYTICS & REPORTS */}
      {activeAdminTab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-1">
              <div className="text-xs text-slate-400 font-bold uppercase">Total Revenue</div>
              <div className="text-2xl font-black text-emerald-400">₱{(analytics.totalRevenue || 0).toFixed(2)}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-1">
              <div className="text-xs text-slate-400 font-bold uppercase">Total Orders</div>
              <div className="text-2xl font-black text-pink-400">{analytics.totalOrders}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-1">
              <div className="text-xs text-slate-400 font-bold uppercase">Total Members</div>
              <div className="text-2xl font-black text-cyan-400">{analytics.totalUsers}</div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-3xl space-y-1">
              <div className="text-xs text-slate-400 font-bold uppercase">Active Services</div>
              <div className="text-2xl font-black text-purple-400">{analytics.activeServicesCount}</div>
            </div>
          </div>

          {/* Daily Revenue Trend & Platform Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">7-Day Sales Trend</h3>
              <div className="space-y-2">
                {analytics.dailyRevenue.map((d) => (
                  <div key={d.date} className="flex items-center justify-between text-xs font-mono bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50">
                    <span className="text-slate-300">{d.date}</span>
                    <span className="text-pink-300 font-bold">{d.ordersCount} Orders</span>
                    <span className="text-emerald-400 font-black">₱{d.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Sales by Platform</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(analytics.platformSales).map(([plat, amt]) => (
                  <div key={plat} className="bg-slate-800/60 p-3 rounded-2xl border border-slate-700/50">
                    <div className="uppercase font-bold text-slate-400 text-[10px]">{plat}</div>
                    <div className="text-sm font-black text-cyan-300 font-mono">₱{Number(amt || 0).toFixed(2)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: API PROVIDERS MANAGEMENT */}
      {activeAdminTab === 'providers' && (
        <div className="space-y-6">
          {/* Sync Status Banner */}
          {syncStatusBanner && (
            <div
              className={`p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 animate-fade-in ${
                syncStatusBanner.type === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
                  : syncStatusBanner.type === 'error'
                  ? 'bg-rose-950/70 border-rose-500/50 text-rose-200'
                  : 'bg-cyan-950/70 border-cyan-500/50 text-cyan-200'
              }`}
            >
              <div className="flex items-center gap-3">
                {syncStatusBanner.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <div>
                  <div className="font-bold">{syncStatusBanner.message}</div>
                  {syncStatusBanner.balance && (
                    <div className="text-[11px] opacity-90 mt-0.5 font-mono">
                      Live Balance on Provider:{' '}
                      <strong className="text-emerald-300">
                        {syncStatusBanner.currency || 'USD'} {syncStatusBanner.balance}
                      </strong>{' '}
                      • {syncStatusBanner.count || 0} real services synchronized to catalog!
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => setSyncStatusBanner(null)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 bg-slate-800/80 rounded-lg cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Main SMM API Configuration Card */}
            <div className="lg:col-span-6 bg-slate-900/90 border border-purple-900/40 rounded-3xl p-6 space-y-5 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-pink-400" />
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">
                      SMM API URL <span className="text-pink-400 text-xs font-normal">(Unlocked for Admin)</span>
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Default: <span className="font-mono text-cyan-400">https://example.com/api/v2</span>
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-pink-500/20 text-pink-300 border border-pink-500/30 rounded-full text-[10px] font-extrabold uppercase">
                  V2 Standard
                </span>
              </div>

              <div className="space-y-4 text-xs">
                {/* Provider Label / Name */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Provider Label / Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Master SMM Engine"
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl p-3 text-slate-100 placeholder-slate-500 focus:border-pink-500 focus:outline-none transition"
                  />
                </div>

                {/* SMM API URL input */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300 font-bold flex items-center gap-1.5">
                      <LinkIcon className="w-3.5 h-3.5 text-cyan-400" />
                      <span>SMM API URL Endpoint</span>
                    </label>
                    {provUrl && onAddSavedUrl && (
                      <button
                        type="button"
                        onClick={handleSaveCurrentUrl}
                        className="text-[10px] text-pink-400 hover:text-pink-300 flex items-center gap-1 font-bold cursor-pointer transition"
                      >
                        <Heart className="w-3 h-3 text-pink-500 fill-pink-500/40" />
                        <span>Save Current URL</span>
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="https://smmprovider.com/api/v2"
                      value={provUrl}
                      onChange={(e) => setProvUrl(e.target.value)}
                      className="w-full bg-slate-800/90 border border-slate-700 rounded-xl p-3 pl-9 text-slate-100 font-mono text-[11px] placeholder-slate-500 focus:border-pink-500 focus:outline-none transition"
                    />
                    <Globe className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                  </div>
                </div>

                {/* Saved API URLs Drawer / Pill List */}
                {savedUrls && savedUrls.length > 0 && (
                  <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-400 flex items-center gap-1">
                        <Heart className="w-3 h-3 text-pink-400 fill-pink-400" />
                        <span>My Saved API URLs ({savedUrls.length})</span>
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {savedUrls.map((s) => (
                        <div
                          key={s.id}
                          className={`flex items-center justify-between p-2 rounded-xl border text-[11px] transition ${
                            provUrl === (s.apiUrl || s.url)
                              ? 'bg-pink-950/40 border-pink-500/50 text-pink-200'
                              : 'bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectSavedUrl(s)}
                            className="text-left font-mono truncate flex-1 flex items-center gap-2 cursor-pointer"
                          >
                            <span className="font-bold text-white truncate">{s.name || 'Endpoint'}:</span>
                            <span className="text-slate-400 truncate text-[10px]">{s.apiUrl || s.url}</span>
                          </button>
                          {onDeleteSavedUrl && (
                            <button
                              type="button"
                              onClick={() => onDeleteSavedUrl(s.id)}
                              className="p-1 text-slate-500 hover:text-rose-400 transition ml-2 cursor-pointer"
                              title="Delete saved URL"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* API Key Input */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300 font-bold flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-amber-400" />
                      <span>API Secret Key 🔑</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">Global Provider Master Key</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      placeholder="e.g. 7f3b892a014e44b9..."
                      value={provKey}
                      onChange={(e) => setProvKey(e.target.value)}
                      className="w-full bg-slate-800/90 border border-slate-700 rounded-xl p-3 pl-9 pr-10 text-slate-100 font-mono text-[11px] placeholder-slate-500 focus:border-pink-500 focus:outline-none transition"
                    />
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                    <button
                      type="button"
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="absolute right-3 top-3.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                      title={showApiKey ? 'Hide Key' : 'Show Key'}
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Profit Markup Margin */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-300 font-bold">Profit Markup Margin (%)</label>
                    <span className="text-pink-400 font-mono font-black text-xs">+{provMargin}% Markup</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={provMargin}
                      onChange={(e) => setProvMargin(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-24 bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono text-center font-bold"
                    />
                    <div className="flex items-center gap-1 flex-1">
                      {[0, 15, 20, 30, 50].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setProvMargin(preset)}
                          className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition cursor-pointer ${
                            provMargin === preset
                              ? 'bg-pink-600 text-white'
                              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                          }`}
                        >
                          {preset === 0 ? '0% (Live)' : `+${preset}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[10.5px] text-slate-400 mt-1.5 leading-relaxed bg-slate-950/40 border border-slate-800/80 p-2 rounded-xl">
                    ✨ <span className="text-pink-400 font-extrabold">Tip:</span> Piliin ang <span className="text-pink-300 font-black font-mono">0% (Live)</span> markup para gayahin nang eksakto ang presyo mula sa iyong live SMM provider (walang patong).
                  </p>
                </div>

                {/* Replace Existing Option */}
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={replaceExisting}
                    onChange={(e) => setReplaceExisting(e.target.checked)}
                    className="w-4 h-4 accent-pink-500 rounded cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-300">
                    Replace existing catalog services with the newly fetched ones
                  </span>
                </label>

                {/* Primary Action Buttons */}
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSaveAndSync()}
                    disabled={isSavingAndSyncing || !provUrl || !provKey}
                    className="w-full py-3.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-50 text-white font-black rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-pink-600/30 cursor-pointer"
                  >
                    {isSavingAndSyncing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>Connecting & Fetching Real Services + Balance...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>💾 Save & Auto-Sync Real Services + Live Balance</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isCheckingBalance || !provUrl || !provKey}
                      onClick={async () => {
                        setIsCheckingBalance(true);
                        try {
                          const token = localStorage.getItem('chibi_session_token') || '';
                          const res = await fetch('/api/admin/providers/test', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${token}`,
                            },
                            body: JSON.stringify({ apiUrl: provUrl, apiKey: provKey }),
                          });
                          const { ok, data } = await parseApiResponse(res);
                          if (ok && data?.success) {
                            soundManager.playSuccessChime();
                            setSyncStatusBanner({
                              type: 'success',
                              message: `Provider API Connected!`,
                              balance: data.balance,
                              currency: data.currency,
                            });
                          } else {
                            soundManager.playError();
                            setSyncStatusBanner({
                              type: 'error',
                              message: data.error || 'Failed to check balance.',
                            });
                          }
                        } catch (err: any) {
                          soundManager.playError();
                          setSyncStatusBanner({
                            type: 'error',
                            message: err.message || 'Error checking balance.',
                          });
                        } finally {
                          setIsCheckingBalance(false);
                        }
                      }}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      <DollarSign className={`w-3.5 h-3.5 text-emerald-400 ${isCheckingBalance ? 'animate-pulse' : ''}`} />
                      <span>{isCheckingBalance ? 'Checking...' : 'Check Live Balance'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveAndSync()}
                      disabled={isSavingAndSyncing || !provUrl || !provKey}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-pink-400 ${isSavingAndSyncing ? 'animate-spin' : ''}`} />
                      <span>Sync Services Only</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Configured Providers & Live Status */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">
                      Active Providers ({providers.length})
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1 font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
                    Live Sync Ready
                  </span>
                </div>

                {providers.length === 0 ? (
                  <div className="text-center py-10 bg-slate-950/40 rounded-2xl border border-dashed border-slate-800 p-6 space-y-2">
                    <Database className="w-8 h-8 text-slate-600 mx-auto" />
                    <div className="text-xs font-bold text-slate-300">No SMM Providers Configured</div>
                    <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                      Fill in your SMM API URL and Key on the left, then click Save & Auto-Sync to load real services.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {providers.map((p) => (
                      <div
                        key={p.id}
                        className="bg-slate-950/70 border border-slate-800/80 p-4 rounded-2xl space-y-3 text-xs shadow-md"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-100">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-white text-sm">{p.name}</span>
                            <span className="px-2 py-0.5 bg-pink-500/20 text-pink-300 border border-pink-500/30 rounded-full text-[10px] font-mono">
                              +{p.marginPercent}% Markup
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">ID: {p.id.substring(0, 8)}</span>
                        </div>

                        <div className="font-mono text-slate-400 text-[11px] bg-slate-900/90 p-2 rounded-xl border border-slate-800 truncate flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="truncate">{p.apiUrl}</span>
                        </div>

                        {/* Balance & Services Stats */}
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800 space-y-0.5">
                            <span className="text-slate-400 text-[10px] uppercase font-bold block">Live Balance</span>
                            <div className="font-bold text-emerald-400 font-mono text-xs">
                              {p.cachedBalance ? (
                                `${p.currency || 'USD'} ${p.cachedBalance}`
                              ) : providerBalances[p.id] ? (
                                providerBalances[p.id]
                              ) : (
                                <span className="text-amber-400">Click Fetch</span>
                              )}
                            </div>
                          </div>

                          <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800 space-y-0.5">
                            <span className="text-slate-400 text-[10px] uppercase font-bold block">Catalog Services</span>
                            <div className="font-bold text-cyan-300 font-mono text-xs">
                              {p.totalServicesSynced || services.length || 0} Synced
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-800 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProviderId(p.id);
                              setProvName(p.name);
                              setProvUrl(p.apiUrl);
                              setProvKey(p.apiKey);
                              setProvMargin(p.marginPercent);
                              soundManager.playPop();
                            }}
                            className="text-[11px] text-purple-400 hover:text-purple-300 font-bold cursor-pointer"
                          >
                            Edit Settings
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleTestProvider(p.id, p.apiUrl, p.apiKey)}
                              disabled={testingId === p.id}
                              className="px-2.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-white border border-cyan-500/40 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer text-[11px]"
                            >
                              <Zap className={`w-3 h-3 ${testingId === p.id ? 'animate-spin' : ''}`} />
                              <span>{testingId === p.id ? 'Testing...' : 'Fetch Key & Balance'}</span>
                            </button>
                            <button
                              onClick={() => handleSyncProvider(p.id)}
                              disabled={syncingId === p.id}
                              className="px-2.5 py-1.5 bg-pink-500/20 hover:bg-pink-500 text-pink-300 hover:text-white border border-pink-500/40 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer text-[11px]"
                            >
                              <RefreshCw className={`w-3 h-3 ${syncingId === p.id ? 'animate-spin' : ''}`} />
                              <span>{syncingId === p.id ? 'Syncing...' : 'Sync Services'}</span>
                            </button>
                            {onDeleteProvider && (
                              <button
                                onClick={() => {
                                  if (confirm(`Remove provider ${p.name}?`)) {
                                    onDeleteProvider(p.id);
                                  }
                                }}
                                className="p-1.5 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 rounded-xl font-bold transition cursor-pointer"
                                title="Delete Provider"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SERVICES MANAGER */}
      {activeAdminTab === 'services' && (() => {
        const filteredAdminServices = services.filter((s) => {
          if (!adminServiceSearch.trim()) return true;
          const q = adminServiceSearch.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            String(s.id).includes(q)
          );
        });

        const displayedAdminServices = filteredAdminServices.slice(0, visibleServicesCount);

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Add Custom SMM Service</h3>
                <form onSubmit={handleCreateService} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Service Name"
                    value={servName}
                    onChange={(e) => setServName(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Category"
                    value={servCat}
                    onChange={(e) => setServCat(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
                  />
                  <input
                    type="number"
                    placeholder="Rate per 1k (PHP)"
                    value={servRate}
                    onChange={(e) => setServRate(e.target.value === '' ? '' : Number(e.target.value))}
                    className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100 font-mono"
                  />
                  <button
                    type="submit"
                    className="py-3 bg-pink-500 hover:bg-pink-400 text-white font-extrabold rounded-xl transition cursor-pointer"
                  >
                    Create Service
                  </button>
                </form>
              </div>

              {onBulkUpdatePrices && (
                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-400" />
                    <span>Bulk Price Multiplier</span>
                  </h3>
                  <p className="text-xs text-slate-400">Multiply ALL service rates globally (e.g. enter 1.1 for a +10% price increase, or 0.9 for 10% discount).</p>
                  <div className="flex gap-2 text-xs">
                    <input
                      type="number"
                      step="0.05"
                      value={bulkMultiplier}
                      onChange={(e) => setBulkMultiplier(e.target.value === '' ? '' : Number(e.target.value))}
                      className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100 font-mono flex-1"
                      placeholder="e.g. 1.2"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const mult = typeof bulkMultiplier === 'number' ? bulkMultiplier : parseFloat(String(bulkMultiplier)) || 1;
                        if (confirm(`Apply ${mult}x price multiplier to all ${services.length} services?`)) {
                          onBulkUpdatePrices(mult);
                        }
                      }}
                      className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition cursor-pointer"
                    >
                      Apply Multiplier
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">All Services ({services.length})</h3>
                  <p className="text-[11px] text-slate-400">Showing {displayedAdminServices.length} of {filteredAdminServices.length} loaded services</p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search ID, name, category..."
                    value={adminServiceSearch}
                    onChange={(e) => {
                      setAdminServiceSearch(e.target.value);
                      setVisibleServicesCount(10);
                    }}
                    className="w-full bg-slate-800/90 border border-slate-700/80 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-800 text-slate-400 font-bold uppercase border-b border-slate-700">
                    <tr>
                      <th className="p-3">ID</th>
                      <th className="p-3">Service Name</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Rate / 1k</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {displayedAdminServices.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-800/40">
                        <td className="p-3 font-mono font-bold text-pink-400">#{s.id}</td>
                        <td className="p-3 font-bold text-slate-100">{s.name}</td>
                        <td className="p-3 text-slate-400">{s.category}</td>
                        <td className="p-3 font-black text-emerald-400 font-mono">₱{s.ratePer1000.toFixed(2)}</td>
                        <td className="p-3">
                          <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                            Active
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          {onDeleteService && (
                            <button
                              onClick={() => {
                                if (confirm(`Delete service #${s.id} (${s.name})?`)) {
                                  onDeleteService(s.id);
                                }
                              }}
                              className="p-1.5 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 rounded-xl font-bold transition cursor-pointer"
                              title="Delete Service"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {displayedAdminServices.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-slate-500 font-medium">
                          No services found matching "{adminServiceSearch}"
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* 10 by 10 Load More Controls */}
              {visibleServicesCount < filteredAdminServices.length && (
                <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-slate-400 font-semibold">
                    Showing {displayedAdminServices.length} of {filteredAdminServices.length} services
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setVisibleServicesCount((prev) => prev + 10);
                      }}
                      className="px-5 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-pink-500/20 transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Load More Services (+10)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setVisibleServicesCount(filteredAdminServices.length);
                      }}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
                    >
                      Show All ({filteredAdminServices.length})
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 4: USERS & BALANCES */}
      {activeAdminTab === 'users' && (() => {
        const currentSelectedUser = users.find((u) => u.id === selectedUserId) || users[0];
        const effectiveSelectedUserId = selectedUserId || (users[0]?.id || '');
        const currentBal = currentSelectedUser ? (currentSelectedUser.balance || 0) : 0;
        const numericAmount = Math.abs(Number(adjustAmountInput) || 0);
        const projectedBal = balanceAction === 'add' ? currentBal + numericAmount : Math.max(0, currentBal - numericAmount);

        // Calculate member activity statuses based on real activity timestamps
        const getMemberActivity = (memberUser: any) => {
          const isSelf = currentUser && currentUser.id === memberUser.id;
          if (isSelf) {
            return { isOnline: true, statusText: 'Active Online', timeAgoText: 'Active now (You)', minutesAgo: 0 };
          }

          const rawLastActive = memberUser.lastActive || memberUser.createdAt;
          if (!rawLastActive) {
            return { isOnline: false, statusText: 'Offline', timeAgoText: 'Offline', minutesAgo: 99999 };
          }

          const lastActiveMs = new Date(rawLastActive).getTime();
          if (isNaN(lastActiveMs) || lastActiveMs <= 0) {
            return { isOnline: false, statusText: 'Offline', timeAgoText: 'Offline', minutesAgo: 99999 };
          }

          const diffMs = Math.max(0, nowTime - lastActiveMs);
          const totalMinutes = Math.floor(diffMs / 60000);

          // If active in last 3 minutes -> Online
          if (totalMinutes < 3) {
            const timeAgoText = totalMinutes <= 0 ? 'Active now' : `${totalMinutes} min${totalMinutes === 1 ? '' : 's'} ago`;
            return { isOnline: true, statusText: 'Active Online', timeAgoText, minutesAgo: totalMinutes };
          } else if (totalMinutes < 60) {
            return { isOnline: false, statusText: 'Offline', timeAgoText: `${totalMinutes} mins ago`, minutesAgo: totalMinutes };
          } else if (totalMinutes < 1440) {
            const hrs = Math.floor(totalMinutes / 60);
            return { isOnline: false, statusText: 'Offline', timeAgoText: `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} ago`, minutesAgo: totalMinutes };
          } else {
            const days = Math.floor(totalMinutes / 1440);
            return { isOnline: false, statusText: 'Offline', timeAgoText: `${days} ${days === 1 ? 'day' : 'days'} ago`, minutesAgo: totalMinutes };
          }
        };

        const usersWithActivity = users.map((u) => ({
          ...u,
          activity: getMemberActivity(u)
        }));

        const onlineCount = usersWithActivity.filter(u => u.activity.isOnline).length;
        const offlineCount = usersWithActivity.filter(u => !u.activity.isOnline).length;

        const filteredUsers = usersWithActivity.filter((u) => {
          if (memberStatusTab === 'online' && !u.activity.isOnline) return false;
          if (memberStatusTab === 'offline' && u.activity.isOnline) return false;

          if (!memberListSearch.trim()) return true;
          const q = memberListSearch.toLowerCase();
          return u.username.toLowerCase().includes(q) || u.role.toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
        });

        return (
          <div className="space-y-6">
            {/* Balance Adjustment Control Box */}
            <div id="balance-adjustment-section" className="bg-slate-900/90 border border-purple-900/40 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-48 h-48 bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">
                      Member Balance Management
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Add funds or deduct balance directly for any registered member with live calculation preview.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700/60 self-start sm:self-auto">
                  <span className="text-slate-400">Total Members:</span>
                  <strong className="text-white font-bold">{users.length}</strong>
                </div>
              </div>

              <form onSubmit={handleAdjustBalance} className="space-y-4 text-xs">
                {/* Selected Member Targeted Banner */}
                {currentSelectedUser ? (
                  <div className="bg-slate-950/80 border border-pink-500/30 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-center gap-3">
                      <ChibiAvatar type={currentSelectedUser.avatarChibi || 'cat'} size="sm" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-sm">@{currentSelectedUser.username}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                            currentSelectedUser.role === 'admin'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                          }`}>
                            {currentSelectedUser.role}
                          </span>
                          {currentSelectedUser.isBlocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              Blocked
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Orders: <strong className="text-slate-200">{currentSelectedUser.totalOrders || 0}</strong> • Total Spent: <strong className="text-pink-300">₱{(currentSelectedUser.totalSpent || 0).toFixed(2)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="text-right bg-slate-900/90 px-3.5 py-2 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Current Balance</span>
                      <span className="text-base font-black text-emerald-400 font-mono">₱{(currentSelectedUser.balance || 0).toFixed(2)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-950/60 border border-dashed border-slate-800 p-4 rounded-2xl text-center text-slate-400 text-xs">
                    💡 <strong className="text-slate-200">Select a Member:</strong> Click <span className="text-pink-400 font-bold">"Adjust Balance"</span> on any member card in the grid below to target a member.
                  </div>
                )}

                {/* Balance restriction check for staff admins */}
                {!isOwnerOrAnon && currentSelectedUser && (currentSelectedUser.role === 'admin' || ['admin', 'owner', 'anon'].includes(currentSelectedUser.username.toLowerCase())) ? (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-6 text-center space-y-3.5 shadow-inner">
                    <Lock className="w-8 h-8 text-rose-400 mx-auto animate-bounce" />
                    <div>
                      <h4 className="text-sm font-black text-rose-300 uppercase tracking-wider font-mono">Balance Adjustment Restricted</h4>
                      <p className="text-xs text-slate-300 mt-1 max-w-md mx-auto leading-relaxed">
                        Hindi ka pwedeng mag-adjust ng balance ng iba pang administrator account bilang Staff Admin. Ang feature na ito ay para lamang sa Super Administrators (@anon / @owner).
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Step 2: Add or Deduct Action Selector */}
                    <div className="space-y-1.5">
                      <label className="block text-slate-300 font-extrabold">Adjustment Type</label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setBalanceAction('add');
                            soundManager.playPop();
                          }}
                          className={`py-3 px-4 rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer border ${
                            balanceAction === 'add'
                              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400 shadow-lg shadow-emerald-600/30'
                              : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                          <span>➕ Add Balance</span>
                          {balanceAction === 'add' && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setBalanceAction('deduct');
                            soundManager.playPop();
                          }}
                          className={`py-3 px-4 rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 cursor-pointer border ${
                            balanceAction === 'deduct'
                              ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white border-rose-400 shadow-lg shadow-rose-600/30'
                              : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <Minus className="w-4 h-4" />
                          <span>➖ Deduct Balance</span>
                          {balanceAction === 'deduct' && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
                        </button>
                      </div>
                    </div>

                    {/* Step 3: Amount Input & Quick Preset Buttons */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-slate-300 font-extrabold">Amount (PHP)</label>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {balanceAction === 'add' ? 'Amount to add (+)' : 'Amount to deduct (-)'}
                        </span>
                      </div>

                      <div className="relative">
                        <span className="absolute left-3.5 top-3.5 font-bold text-slate-400 font-mono text-sm">₱</span>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          inputMode="decimal"
                          placeholder="Any amount e.g. 10, 25.50, 100"
                          value={adjustAmountInput}
                          onChange={(e) => setAdjustAmountInput(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-full bg-slate-800/95 border border-slate-700 rounded-2xl p-3 pl-8 text-slate-100 font-mono text-sm font-bold placeholder-slate-500 focus:border-pink-500 focus:outline-none transition"
                        />
                      </div>

                      {/* Preset Quick Chips */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(balanceAction === 'add' ? [50, 100, 250, 500, 1000, 5000] : [50, 100, 250, 500, 1000]).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setAdjustAmountInput(preset);
                              soundManager.playPop();
                            }}
                            className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold border transition cursor-pointer ${
                              adjustAmountInput === preset
                                ? balanceAction === 'add'
                                  ? 'bg-emerald-500/30 text-emerald-300 border-emerald-500'
                                  : 'bg-rose-500/30 text-rose-300 border-rose-500'
                                : 'bg-slate-800/70 text-slate-400 border-slate-700/80 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            {balanceAction === 'add' ? `+₱${preset}` : `-₱${preset}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Step 4: Live Math Preview Box */}
                    {currentSelectedUser && numericAmount > 0 && (
                      <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs font-mono">
                        <div className="text-slate-400">
                          <span className="text-[10px] block uppercase font-bold text-slate-500">Current</span>
                          <span className="text-slate-300 font-bold">₱{currentBal.toFixed(2)}</span>
                        </div>

                        <div className={`font-bold flex items-center gap-1 ${
                          balanceAction === 'add' ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          {balanceAction === 'add' ? (
                            <>
                              <ArrowUpRight className="w-4 h-4" />
                              <span>+₱{numericAmount.toFixed(2)}</span>
                            </>
                          ) : (
                            <>
                              <ArrowDownRight className="w-4 h-4" />
                              <span>-₱{numericAmount.toFixed(2)}</span>
                            </>
                          )}
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] block uppercase font-bold text-slate-500">New Balance</span>
                          <span className="text-sm font-black text-cyan-300">₱{projectedBal.toFixed(2)}</span>
                        </div>
                      </div>
                    )}

                    {/* Step 5: Submit Action Button */}
                    <button
                      type="submit"
                      disabled={!effectiveSelectedUserId || numericAmount <= 0}
                      className={`w-full py-3.5 rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        balanceAction === 'add'
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 shadow-emerald-500/25'
                          : 'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white shadow-rose-600/25'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {balanceAction === 'add' ? 'Confirm Add' : 'Confirm Deduct'} ₱{numericAmount.toFixed(2)}
                        {currentSelectedUser ? ` for @${currentSelectedUser.username}` : ''}
                      </span>
                    </button>
                  </>
                )}
              </form>
            </div>

            {/* Registered Members List - Responsive Cards Grid */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <Users className="w-4 h-4 text-cyan-400" />
                    <span>Registered Members Grid ({users.length})</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    View active online members, offline duration minutes ago, and manage account balances directly.
                  </p>
                </div>

                {/* Member Search filter */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Search by username or role..."
                    value={memberListSearch}
                    onChange={(e) => setMemberListSearch(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700/80 rounded-xl py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-pink-500 focus:outline-none transition"
                  />
                </div>
              </div>

              {/* Online / Offline Quick Filters */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setMemberStatusTab('all');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    memberStatusTab === 'all'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <span>All Members</span>
                  <span className="bg-slate-950/60 px-1.5 py-0.5 rounded-full text-[10px] font-mono">{users.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setMemberStatusTab('online');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    memberStatusTab === 'online'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Active Online</span>
                  <span className="bg-slate-950/60 px-1.5 py-0.5 rounded-full text-[10px] font-mono">{onlineCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setMemberStatusTab('offline');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    memberStatusTab === 'offline'
                      ? 'bg-slate-700 text-white shadow-md'
                      : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <Clock className="w-3 h-3 text-slate-400" />
                  <span>Offline (Minutes Ago)</span>
                  <span className="bg-slate-950/60 px-1.5 py-0.5 rounded-full text-[10px] font-mono">{offlineCount}</span>
                </button>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs font-bold">
                  No members match your search filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.id}
                      className={`p-4 rounded-2xl border transition space-y-3.5 ${
                        effectiveSelectedUserId === u.id
                          ? 'bg-pink-950/30 border-pink-500/60 shadow-lg shadow-pink-500/10'
                          : 'bg-slate-800/60 border-slate-700/70 hover:border-slate-600'
                      }`}
                    >
                      {/* Top Header Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ChibiAvatar type={u.avatarChibi || 'cat'} size="sm" />
                          <div className="min-w-0">
                            <div className="font-black text-white text-sm truncate flex items-center gap-1.5">
                              <span>@{u.username}</span>
                              {['admin', 'anon', 'owner'].includes(u.username.toLowerCase()) && (
                                <span className="text-[9px] font-black text-pink-400 uppercase bg-pink-500/10 px-1.5 py-0.5 rounded border border-pink-500/20">
                                  👑 Master
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono truncate block">
                              ID: {u.id}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase border ${
                                u.role === 'admin'
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                              }`}
                            >
                              {u.role}
                            </span>
                            {u.isBlocked ? (
                              <span className="bg-rose-500/20 text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-500/30">
                                Blocked
                              </span>
                            ) : null}
                          </div>

                          {/* Active Online / Offline Minutes Ago Status Badge */}
                          {u.activity.isOnline ? (
                            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/40 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              <span>Active Online</span>
                            </span>
                          ) : (
                            <span className="bg-slate-900 text-slate-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-700/80 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5 text-slate-400" />
                              <span>Offline {u.activity.timeAgoText}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Middle Stats Row */}
                      <div className="grid grid-cols-3 gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80 text-center font-mono">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Balance</span>
                          <span className="text-xs font-black text-emerald-400 truncate block">
                            ₱{(u.balance || 0).toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Orders</span>
                          <span className="text-xs font-bold text-slate-200 block">
                            {u.totalOrders || 0}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Total Spent</span>
                          <span className="text-xs font-bold text-pink-400 truncate block">
                            ₱{(u.totalSpent || 0).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Actions Row (Clean Wrap, No Horizontal Scroll) */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-700/40 w-full">
                        {!isOwnerOrAnon && (u.role === 'admin' || ['admin', 'owner', 'anon'].includes(u.username.toLowerCase())) ? (
                          <div className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-900 border border-slate-800 rounded-xl text-[10px] text-amber-400 font-bold font-mono">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked (Admin Account Restricted)</span>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserId(u.id);
                                soundManager.playPop();
                                const section = document.getElementById('balance-adjustment-section');
                                if (section) {
                                  section.scrollIntoView({ behavior: 'smooth' });
                                }
                              }}
                              className="flex-1 min-w-[120px] py-1.5 px-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 cursor-pointer shadow"
                            >
                              <Zap className="w-3 h-3" />
                              <span>Adjust Balance</span>
                            </button>

                            {isOwnerOrAnon && onChangeUserRole && (
                              <button
                                type="button"
                                onClick={() => {
                                  const newRole = u.role === 'admin' ? 'user' : 'admin';
                                  if (confirm(`Change @${u.username}'s role to ${newRole.toUpperCase()}?`)) {
                                    onChangeUserRole(u.id, newRole);
                                  }
                                }}
                                className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                  u.role === 'admin'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                                    : 'bg-slate-700/60 text-slate-300 border-slate-600 hover:bg-slate-700'
                                }`}
                                title="Toggle User Role (Super Admin Only)"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>{u.role === 'admin' ? 'Set User' : 'Set Admin'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onToggleBlockUser(u.id, !u.isBlocked)}
                              className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                u.isBlocked
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                                  : 'bg-rose-500/20 text-rose-300 border-rose-500/30 hover:bg-rose-500/30'
                              }`}
                            >
                              {u.isBlocked ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Unblock</span>
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3 h-3" />
                                  <span>Block</span>
                                </>
                              )}
                            </button>
                          </>
                        )}

                        {/* Delete User Button - Strictly Restricted to @anon */}
                        {currentUser?.username?.toLowerCase() === 'anon' && onDeleteUser && u.username.toLowerCase() !== 'anon' && (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playPop();
                              if (confirm(`⚠️ PERMANENT ACCOUNT DELETION\n\nAre you sure you want to permanently delete user @${u.username} (ID: ${u.id})?\n\nThis cannot be undone.`)) {
                                onDeleteUser(u.id);
                              }
                            }}
                            className="py-1.5 px-2.5 rounded-xl text-[10px] font-bold border border-rose-500/50 bg-rose-500/20 text-rose-300 hover:bg-rose-600 hover:text-white transition cursor-pointer flex items-center gap-1"
                            title="Delete User Permanently (@anon Super Admin Only)"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 5: ORDERS CONTROL */}
      {activeAdminTab === 'orders' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-black text-white uppercase tracking-wider">All System Orders ({orders.length})</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-800 text-slate-400 font-bold uppercase border-b border-slate-700">
                <tr>
                  <th className="p-3">Order ID</th>
                  <th className="p-3">Member</th>
                  <th className="p-3">Service</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Charge</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/40">
                    <td className="p-3 font-bold text-pink-400">#{o.id}</td>
                    <td className="p-3 text-slate-200 font-bold">{o.username}</td>
                    <td className="p-3 text-slate-300 max-w-xs truncate">{o.serviceName}</td>
                    <td className="p-3">{o.quantity.toLocaleString()}</td>
                    <td className="p-3 text-emerald-400 font-bold">₱{o.charge.toFixed(2)}</td>
                    <td className="p-3 font-bold text-cyan-300">{o.status}</td>
                    <td className="p-3 text-right">
                      <select
                        value={o.status}
                        onChange={(e) => onUpdateOrderStatus(o.id, e.target.value as OrderStatus)}
                        className="bg-slate-800 border border-slate-700 rounded-lg p-1 text-[11px] text-slate-100"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Processing">Processing</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Canceled">Canceled & Refund</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: ADMIN ACTIVITY LOGS */}
      {activeAdminTab === 'logs' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Admin Activity Audit Logs ({logs.length})</span>
          </h3>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1 font-mono text-xs">
            {logs.map((l) => (
              <div key={l.id} className="bg-slate-800/60 p-3 rounded-2xl border border-slate-700/50 space-y-1">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-bold text-amber-300">[{l.adminUsername}] {l.action}</span>
                  <span className="text-[10px]">{new Date(l.timestamp).toLocaleString()}</span>
                </div>
                <div className="text-slate-200">{l.details}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: BROADCAST PUSH NOTIFICATIONS */}
      {activeAdminTab === 'broadcast' && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4 max-w-xl">
          <h3 className="text-sm font-black text-white uppercase tracking-wider">Send Global Push Notification</h3>
          <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">Notification Title</label>
              <input
                type="text"
                placeholder="e.g. 🎉 20% Extra Bonus on GCash Cash-in!"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">Message Content</label>
              <textarea
                rows={3}
                placeholder="Type push message..."
                value={notifMsg}
                onChange={(e) => setNotifMsg(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">Badge Tag</label>
              <input
                type="text"
                value={notifBadge}
                onChange={(e) => setNotifBadge(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 bg-pink-500 hover:bg-pink-400 text-white font-extrabold rounded-xl transition cursor-pointer"
            >
              Broadcast Push Alert
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

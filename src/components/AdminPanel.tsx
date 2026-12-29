import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  Users,
  Shield,
  RefreshCw,
  Plus,
  Minus,
  Search,
  Send,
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
  Eye,
  EyeOff,
  Save,
  Check,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
  Copy,
  Edit3,
  UserPlus,
  Power,
  ExternalLink,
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
  Platform,
} from '../types';
import { ChibiAvatar } from './ChibiAvatars';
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
  onTestProvider?: (params: {
    providerId?: string;
    apiUrl: string;
    apiKey: string;
  }) => Promise<{ success: boolean; balance?: string; currency?: string; message?: string; error?: string }>;
  onSyncAllBalances?: () => Promise<{
    success: boolean;
    providers?: { id: string; name: string; balance: string; currency: string }[];
    error?: string;
  }>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<boolean>;
  onSyncOrders?: () => Promise<boolean>;
  onBroadcastNotif: (title: string, message: string, category: string, badgeText?: string) => Promise<boolean>;
  onAddService: (data: Partial<SMMService>) => Promise<boolean>;
  onUpdateService?: (serviceId: number, updates: Partial<SMMService>) => Promise<boolean>;
  onUpdateSiteConfig?: (data: Partial<SiteConfig>) => Promise<boolean>;
  onDeleteService?: (serviceId: number) => Promise<boolean>;
  onDeleteProvider?: (providerId: string) => Promise<boolean>;
  onAddSavedUrl?: (url: string, name?: string, key?: string) => Promise<boolean>;
  onDeleteSavedUrl?: (id: string) => Promise<boolean>;
  onChangeUserRole?: (userId: string, role: 'user' | 'admin') => Promise<boolean>;
  onCreateAdmin?: (username: string, password: string) => Promise<boolean>;
  onUpdateUserDiscount?: (userId: string, discountPercent: number) => Promise<boolean>;
  onSetGlobalDiscount?: (rate: number) => Promise<boolean>;
  onBulkUpdatePrices?: (multiplier: number) => Promise<boolean>;
  onDeleteUser?: (userId: string) => Promise<boolean>;
  onPreviewUser?: (target: { username: string; avatarChibi?: string; role?: string }) => void;
}

type AdminTabId =
  | 'deposits'
  | 'orders'
  | 'users'
  | 'services'
  | 'providers'
  | 'site_config'
  | 'admin_discount'
  | 'analytics'
  | 'broadcast'
  | 'logs';

const PLATFORMS: Platform[] = [
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'telegram',
  'twitter',
  'spotify',
  'twitch',
  'discord',
  'shopee',
  'lazada',
  'kick',
  'rumble',
  'other',
];

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'In Progress',
  'Completed',
  'Partial',
  'Canceled',
];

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
  onTestProvider,
  onSyncAllBalances,
  onUpdateOrderStatus,
  onSyncOrders,
  onBroadcastNotif,
  onAddService,
  onUpdateService,
  onUpdateSiteConfig,
  onDeleteService,
  onDeleteProvider,
  onAddSavedUrl,
  onDeleteSavedUrl,
  onChangeUserRole,
  onCreateAdmin,
  onUpdateUserDiscount,
  onSetGlobalDiscount,
  onBulkUpdatePrices,
  onDeleteUser,
  onPreviewUser,
}) => {
  const isSuperAdmin = Boolean(
    currentUser && ['owner', 'anon'].includes(currentUser.username?.toLowerCase() || '')
  );
  const isAnonOwner = currentUser?.username?.toLowerCase() === 'anon';

  const pendingDepositsCount = deposits.filter((d) => d.status === 'Pending').length;
  const activeOrdersCount = orders.filter((o) =>
    ['Pending', 'Processing', 'In Progress'].includes(o.status)
  ).length;

  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabId>(() => {
    if (pendingDepositsCount > 0) return 'deposits';
    return isSuperAdmin ? 'site_config' : 'deposits';
  });

  // Redirect away from Super Admin tabs if role changes
  useEffect(() => {
    const superOnlyTabs: AdminTabId[] = ['site_config', 'services', 'providers'];
    if (!isSuperAdmin && superOnlyTabs.includes(activeAdminTab)) {
      setActiveAdminTab('deposits');
    }
  }, [isSuperAdmin, activeAdminTab]);

  // Confirmation gate state (replaces window.confirm across entire panel)
  const [confirmActionKey, setConfirmActionKey] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    soundManager.playPop();
    setCopiedId(key);
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1500);
  };

  // Site Config State
  const [cfgName, setCfgName] = useState(siteConfig?.siteName || 'ChibiBoost SMM');
  const [cfgSlogan, setCfgSlogan] = useState(siteConfig?.siteSlogan || 'Philippines #1 SMM Engine');
  const [cfgSymbol, setCfgSymbol] = useState(siteConfig?.currencySymbol || '₱');
  const [cfgCode, setCfgCode] = useState(siteConfig?.currencyCode || 'PHP');
  const [cfgMarkup, setCfgMarkup] = useState<number | string>(siteConfig?.globalMarkupPercent ?? 20);
  const [cfgMinDep, setCfgMinDep] = useState<number | string>(siteConfig?.minDepositAmount ?? 50);
  const [cfgSignupBal, setCfgSignupBal] = useState<number | string>(siteConfig?.defaultSignupBalance ?? 0);
  const [cfgMaint, setCfgMaint] = useState(siteConfig?.maintenanceMode || false);
  const [cfgAutoFwd, setCfgAutoFwd] = useState(siteConfig?.autoForwardOrders ?? true);
  const [cfgAnnounce, setCfgAnnounce] = useState(siteConfig?.announcementText || '');
  const [cfgTelegram, setCfgTelegram] = useState(siteConfig?.supportTelegram || '');
  const [cfgEmail, setCfgEmail] = useState(siteConfig?.supportEmail || '');
  const [cfgGcashNumber, setCfgGcashNumber] = useState(siteConfig?.gcashNumber || '09918273645');
  const [cfgGcashAccountName, setCfgGcashAccountName] = useState(
    siteConfig?.gcashAccountName || 'SITE OWNER / CHIBIBOOST'
  );
  const [cfgMayaNumber, setCfgMayaNumber] = useState(siteConfig?.mayaNumber || '09918273645');
  const [cfgMayaAccountName, setCfgMayaAccountName] = useState(
    siteConfig?.mayaAccountName || 'SITE OWNER / CHIBIBOOST'
  );
  const [cfgManualInstructions, setCfgManualInstructions] = useState(
    siteConfig?.manualPaymentInstructions || ''
  );
  const [isSavingConfig, setIsSavingConfig] = useState(false);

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
    if (!onUpdateSiteConfig || !isSuperAdmin) return;
    setIsSavingConfig(true);
    soundManager.playPop();
    const ok = await onUpdateSiteConfig({
      siteName: cfgName.trim() || 'ChibiBoost SMM',
      siteSlogan: cfgSlogan.trim(),
      currencySymbol: cfgSymbol.trim() || '₱',
      currencyCode: cfgCode.trim().toUpperCase() || 'PHP',
      globalMarkupPercent: Number(cfgMarkup) || 0,
      minDepositAmount: Math.max(1, Number(cfgMinDep) || 50),
      defaultSignupBalance: Math.max(0, Number(cfgSignupBal) || 0),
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
    setIsSavingConfig(false);
    if (ok) soundManager.playSuccessChime();
  };

  // Deposits state
  const [isRefreshingDeposits, setIsRefreshingDeposits] = useState(false);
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

  // Orders state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'active' | OrderStatus>('all');
  const [visibleOrdersCount, setVisibleOrdersCount] = useState(25);
  const [isSyncingOrders, setIsSyncingOrders] = useState(false);

  // Users & Balance Management state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [balanceAction, setBalanceAction] = useState<'add' | 'deduct'>('add');
  const [adjustAmountInput, setAdjustAmountInput] = useState<number | string>(100);
  const [memberListSearch, setMemberListSearch] = useState('');
  const [memberStatusTab, setMemberStatusTab] = useState<'all' | 'online' | 'offline' | 'admins' | 'blocked'>('all');
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('admin123');
  const [isCreatingStaff, setIsCreatingStaff] = useState(false);

  // Discounts state
  const [adminDiscountInputs, setAdminDiscountInputs] = useState<Record<string, number>>({});
  const [globalDiscountInput, setGlobalDiscountInput] = useState<number>(siteConfig?.adminDiscountRate ?? 25);
  const [isSavingGlobalDiscount, setIsSavingGlobalDiscount] = useState(false);

  useEffect(() => {
    if (siteConfig?.adminDiscountRate !== undefined) {
      setGlobalDiscountInput(siteConfig.adminDiscountRate);
    }
  }, [siteConfig?.adminDiscountRate]);

  // Services state
  const [bulkMultiplier, setBulkMultiplier] = useState<number | string>(1.1);
  const [visibleServicesCount, setVisibleServicesCount] = useState<number>(10);
  const [adminServiceSearch, setAdminServiceSearch] = useState<string>('');
  const [serviceStatusFilter, setServiceStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [servName, setServName] = useState<string>('');
  const [servCat, setServCat] = useState<string>('General');
  const [servPlatform, setServPlatform] = useState<Platform>('instagram');
  const [servRate, setServRate] = useState<number | string>('');
  const [servMin, setServMin] = useState<number | string>(100);
  const [servMax, setServMax] = useState<number | string>(50000);
  const [servDesc, setServDesc] = useState<string>('');
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);
  const [editServiceDraft, setEditServiceDraft] = useState<{
    name: string;
    category: string;
    platform: Platform;
    ratePer1000: string;
    min: string;
    max: string;
    isActive: boolean;
  } | null>(null);
  const [isSavingServiceEdit, setIsSavingServiceEdit] = useState(false);

  // Provider state
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [provName, setProvName] = useState('');
  const [provUrl, setProvUrl] = useState('');
  const [provKey, setProvKey] = useState('');
  const [provMargin, setProvMargin] = useState<number | string>(20);
  const [replaceExisting, setReplaceExisting] = useState<boolean>(true);
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [isSavingAndSyncing, setIsSavingAndSyncing] = useState<boolean>(false);
  const [isTestingConn, setIsTestingConn] = useState<boolean>(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [isSyncingAllBalances, setIsSyncingAllBalances] = useState<boolean>(false);
  const [providerBalances, setProviderBalances] = useState<Record<string, string>>({});
  const [savedUrlNameInput, setSavedUrlNameInput] = useState('');
  const [syncStatusBanner, setSyncStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    balance?: string;
    currency?: string;
    count?: number;
  } | null>(null);

  useEffect(() => {
    if (providers && providers.length > 0 && !provUrl) {
      const p = providers[0];
      setSelectedProviderId(p.id);
      setProvName(p.name || 'Master SMM Provider');
      setProvUrl(p.apiUrl || '');
      setProvKey(p.apiKey || '');
      setProvMargin(p.marginPercent ?? 20);
    }
  }, [providers, provUrl]);

  // Broadcast & Logs state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifCategory, setNotifCategory] = useState<'promo' | 'service_update' | 'system'>('promo');
  const [notifBadge, setNotifBadge] = useState('PROMO');
  const [logSearch, setLogSearch] = useState('');
  const [logTagFilter, setLogTagFilter] = useState<string>('all');

  // Online/offline live timer
  const [nowTime, setNowTime] = useState<number>(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowTime(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const getMemberActivity = (memberUser: User) => {
    const isSelf = currentUser && currentUser.id === memberUser.id;
    if (isSelf) {
      return { isOnline: true, timeAgoText: 'Active now (You)', minutesAgo: 0 };
    }
    const rawLastActive = memberUser.lastActive || memberUser.createdAt;
    if (!rawLastActive) {
      return { isOnline: false, timeAgoText: 'Offline', minutesAgo: 99999 };
    }
    const lastActiveMs = new Date(rawLastActive).getTime();
    if (isNaN(lastActiveMs) || lastActiveMs <= 0) {
      return { isOnline: false, timeAgoText: 'Offline', minutesAgo: 99999 };
    }
    const diffMs = Math.max(0, nowTime - lastActiveMs);
    const totalMinutes = Math.floor(diffMs / 60000);
    if (totalMinutes < 3) {
      const timeAgoText =
        totalMinutes <= 0 ? 'Active now' : `${totalMinutes} min${totalMinutes === 1 ? '' : 's'} ago`;
      return { isOnline: true, timeAgoText, minutesAgo: totalMinutes };
    }
    if (totalMinutes < 60) {
      return { isOnline: false, timeAgoText: `${totalMinutes}m ago`, minutesAgo: totalMinutes };
    }
    if (totalMinutes < 1440) {
      const hrs = Math.floor(totalMinutes / 60);
      return { isOnline: false, timeAgoText: `${hrs}h ago`, minutesAgo: totalMinutes };
    }
    const days = Math.floor(totalMinutes / 1440);
    return { isOnline: false, timeAgoText: `${days}d ago`, minutesAgo: totalMinutes };
  };

  const usersWithActivity = useMemo(
    () => users.map((u) => ({ ...u, activity: getMemberActivity(u) })),
    [users, nowTime, currentUser]
  );

  const onlineCount = useMemo(
    () => usersWithActivity.filter((u) => u.activity.isOnline).length,
    [usersWithActivity]
  );

  // Handlers
  const handleSyncAllBalances = async () => {
    soundManager.playPop();
    setIsSyncingAllBalances(true);
    try {
      if (onSyncAllBalances) {
        const result = await onSyncAllBalances();
        if (result.success && result.providers) {
          soundManager.playSuccessChime();
          const newBalances: Record<string, string> = {};
          result.providers.forEach((p) => {
            newBalances[p.id] = `${p.currency || 'USD'} ${p.balance}`;
          });
          setProviderBalances((prev) => ({ ...prev, ...newBalances }));
        } else {
          soundManager.playError();
          if (result.error) {
            setSyncStatusBanner({ type: 'error', message: result.error });
          }
        }
      }
    } finally {
      setIsSyncingAllBalances(false);
    }
  };

  const handleSaveAndSync = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!provUrl.trim() || !provKey.trim()) {
      setSyncStatusBanner({
        type: 'error',
        message: 'Enter both the SMM API URL Endpoint and the API Secret Key.',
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
          name: provName.trim() || 'SMM Provider',
          apiUrl: provUrl.trim(),
          apiKey: provKey.trim(),
          marginPercent: Number(provMargin) || 0,
          replaceExistingServices: replaceExisting,
        });
        if (result.success) {
          soundManager.playSuccessChime();
          setSyncStatusBanner({
            type: 'success',
            message: `Connected & synced ${result.syncedCount || 0} real services.`,
            balance: result.balance,
            currency: result.currency,
            count: result.syncedCount,
          });
        } else {
          soundManager.playError();
          setSyncStatusBanner({
            type: 'error',
            message: result.error || 'Failed to sync with provider API. Verify URL and Key.',
          });
        }
      }
    } catch (err: any) {
      soundManager.playError();
      setSyncStatusBanner({
        type: 'error',
        message: err?.message || 'Connection error checking provider API.',
      });
    } finally {
      setIsSavingAndSyncing(false);
    }
  };

  const handleTestCurrentConnection = async () => {
    if (!provUrl.trim() || !provKey.trim()) {
      setSyncStatusBanner({
        type: 'error',
        message: 'Enter both API URL and API Key before testing connection.',
      });
      return;
    }
    soundManager.playPop();
    setIsTestingConn(true);
    setSyncStatusBanner(null);
    try {
      if (onTestProvider) {
        const res = await onTestProvider({
          apiUrl: provUrl.trim(),
          apiKey: provKey.trim(),
        });
        if (res.success) {
          soundManager.playSuccessChime();
          setSyncStatusBanner({
            type: 'success',
            message: res.message || 'API credentials verified.',
            balance: res.balance,
            currency: res.currency,
          });
        } else {
          soundManager.playError();
          setSyncStatusBanner({
            type: 'error',
            message: res.error || 'API verification failed.',
          });
        }
      }
    } finally {
      setIsTestingConn(false);
    }
  };

  const handleTestProviderRow = async (provId: string, apiUrl: string, apiKey: string) => {
    soundManager.playPop();
    setTestingId(provId);
    try {
      if (onTestProvider) {
        const res = await onTestProvider({ providerId: provId, apiUrl, apiKey });
        if (res.success) {
          soundManager.playSuccessChime();
          setProviderBalances((prev) => ({
            ...prev,
            [provId]: `${res.currency || 'USD'} ${res.balance}`,
          }));
          setSyncStatusBanner({
            type: 'success',
            message: res.message || 'Provider balance checked.',
            balance: res.balance,
            currency: res.currency,
          });
        } else {
          soundManager.playError();
          setSyncStatusBanner({ type: 'error', message: res.error || 'Provider check failed.' });
        }
      }
    } finally {
      setTestingId(null);
    }
  };

  const handleSyncProviderRow = async (provId: string) => {
    soundManager.playPop();
    setSyncingId(provId);
    try {
      const ok = await onSyncProvider(provId);
      if (ok) soundManager.playSuccessChime();
    } finally {
      setSyncingId(null);
    }
  };

  const handleSaveCurrentUrl = async () => {
    if (!provUrl.trim() || !onAddSavedUrl) return;
    soundManager.playPop();
    const ok = await onAddSavedUrl(
      provUrl.trim(),
      savedUrlNameInput.trim() || provName.trim() || 'SMM API Endpoint',
      provKey.trim()
    );
    if (ok) {
      soundManager.playSuccessChime();
      setSavedUrlNameInput('');
    }
  };

  const handleSelectSavedUrl = (endpoint: SavedApiEndpoint) => {
    soundManager.playPop();
    const urlToSet = endpoint.apiUrl || endpoint.url || '';
    setProvUrl(urlToSet);
    if (endpoint.name) setProvName(endpoint.name);
    if (endpoint.apiKey || endpoint.key) setProvKey(endpoint.apiKey || endpoint.key || '');
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMsg.trim()) return;
    soundManager.playPop();
    const ok = await onBroadcastNotif(notifTitle.trim(), notifMsg.trim(), notifCategory, notifBadge.trim());
    if (ok) {
      soundManager.playSuccessChime();
      setNotifTitle('');
      setNotifMsg('');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!servName.trim() || !servRate) return;
    soundManager.playPop();
    const ok = await onAddService({
      name: servName.trim(),
      category: servCat.trim() || 'General',
      platform: servPlatform,
      ratePer1000: Number(servRate),
      min: Number(servMin) || 100,
      max: Number(servMax) || 50000,
      description: servDesc.trim() || 'Custom service configured by Super Admin.',
    });
    if (ok) {
      soundManager.playSuccessChime();
      setServName('');
      setServRate('');
      setServDesc('');
    }
  };

  const startEditService = (s: SMMService) => {
    soundManager.playPop();
    setEditingServiceId(s.id);
    setEditServiceDraft({
      name: s.name,
      category: s.category,
      platform: s.platform,
      ratePer1000: String(s.ratePer1000),
      min: String(s.min),
      max: String(s.max),
      isActive: s.isActive,
    });
  };

  const saveEditService = async (serviceId: number) => {
    if (!onUpdateService || !editServiceDraft) return;
    setIsSavingServiceEdit(true);
    soundManager.playPop();
    const ok = await onUpdateService(serviceId, {
      name: editServiceDraft.name.trim(),
      category: editServiceDraft.category.trim(),
      platform: editServiceDraft.platform,
      ratePer1000: Number(editServiceDraft.ratePer1000),
      min: Number(editServiceDraft.min),
      max: Number(editServiceDraft.max),
      isActive: editServiceDraft.isActive,
    });
    setIsSavingServiceEdit(false);
    if (ok) {
      soundManager.playSuccessChime();
      setEditingServiceId(null);
      setEditServiceDraft(null);
    }
  };

  const navTabs: {
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    superOnly?: boolean;
  }[] = [
    { id: 'deposits', label: 'Deposits', icon: Wallet, badge: pendingDepositsCount },
    { id: 'orders', label: 'Orders', icon: Activity, badge: activeOrdersCount },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'services', label: 'Services', icon: Layers, superOnly: true },
    { id: 'providers', label: 'API Providers', icon: LinkIcon, superOnly: true },
    { id: 'site_config', label: 'Settings', icon: Settings, superOnly: true },
    { id: 'admin_discount', label: 'Discounts', icon: Percent },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'broadcast', label: 'Broadcast', icon: Send },
    { id: 'logs', label: 'Logs', icon: Lock },
  ];

  const visibleTabs = navTabs.filter((t) => !t.superOnly || isSuperAdmin);

  const pendingDepositSum = useMemo(
    () => deposits.filter((d) => d.status === 'Pending').reduce((s, d) => s + (d.amount || 0), 0),
    [deposits]
  );

  return (
    <div className="space-y-5">
      {/* Control Panel Header */}
      <div className="bg-slate-900/90 border border-purple-500/35 rounded-3xl p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <ChibiAvatar type={isSuperAdmin ? 'mecha' : 'sakura'} size="hero" animated />
            <div className="space-y-1">
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider border ${
                  isSuperAdmin
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{isSuperAdmin ? 'Super Admin Control Panel' : 'Staff Admin Control Panel'}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {isSuperAdmin
                  ? 'Platform Governance, Providers & Operations'
                  : 'Deposit Verification, Orders & Member Operations'}
              </h1>
              <p className="text-xs text-slate-400 max-w-2xl">
                {isSuperAdmin
                  ? `Signed in as @${currentUser?.username}. Full control over providers, catalog pricing, staff admins, wallets, and system settings.`
                  : `Signed in as @${currentUser?.username} (Staff). Manage member deposits, orders, member balances, broadcasts, and audit logs.`}
              </p>
            </div>
          </div>

          {/* Provider Balance Widget */}
          <div className="bg-slate-950/85 border border-slate-800 p-4 rounded-2xl w-full lg:w-72 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Provider Balance</span>
              <button
                type="button"
                onClick={handleSyncAllBalances}
                disabled={isSyncingAllBalances || providers.length === 0}
                title="Refresh all provider balances"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] font-bold cursor-pointer disabled:opacity-45"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingAllBalances ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            </div>
            {providers && providers.length > 0 ? (
              <div className="space-y-1.5">
                {providers.map((p) => {
                  const displayBal =
                    providerBalances[p.id] ||
                    (p.cachedBalance ? `${p.currency || 'USD'} ${p.cachedBalance}` : 'Not synced');
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-800/70 pb-1.5 last:border-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-200 truncate">{p.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          {p.apiUrl.replace(/^https?:\/\//, '').split('/')[0]}
                        </div>
                      </div>
                      <span className="text-xs font-black text-emerald-400 font-mono tabular-nums shrink-0">
                        {displayBal}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-1">No active API providers linked.</div>
            )}
          </div>
        </div>

        {/* Compact Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setActiveAdminTab('deposits');
              setDepositFilter('Pending');
            }}
            className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
              pendingDepositsCount > 0
                ? 'bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/15'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pending Deposits
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className={`text-lg font-black ${pendingDepositsCount > 0 ? 'text-amber-300' : 'text-white'}`}>
                {pendingDepositsCount}
              </span>
              <span className="text-xs font-mono font-bold text-amber-400">
                ₱{pendingDepositSum.toFixed(2)}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setActiveAdminTab('orders');
              setOrderStatusFilter('active');
            }}
            className="text-left p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition cursor-pointer"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Active Orders
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className="text-lg font-black text-cyan-300">{activeOrdersCount}</span>
              <span className="text-xs font-mono text-slate-400">{orders.length} total</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setActiveAdminTab('users');
            }}
            className="text-left p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition cursor-pointer"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Members Online
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className="text-lg font-black text-emerald-400">{onlineCount}</span>
              <span className="text-xs font-mono text-slate-400">{users.length} total</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setActiveAdminTab(isSuperAdmin ? 'services' : 'analytics');
            }}
            className="text-left p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition cursor-pointer"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Catalog Services
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1 tabular-nums">
              <span className="text-lg font-black text-purple-300">
                {services.filter((s) => s.isActive).length}
              </span>
              <span className="text-xs font-mono text-slate-400">{services.length} listed</span>
            </div>
          </button>
        </div>
      </div>

      {/* Horizontal Control Tab Strip */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 shadow-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeAdminTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setConfirmActionKey(null);
                  setActiveAdminTab(tab.id);
                  if (tab.id === 'deposits' && onRefreshDeposits) {
                    void onRefreshDeposits();
                  }
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-pink-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black font-mono tabular-nums ${
                      isActive ? 'bg-slate-950/60 text-white' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==========================================
          TAB 1: DEPOSITS QUEUE & DIRECT CREDIT
         ========================================== */}
      {activeAdminTab === 'deposits' && (
        <div className="bg-slate-900/90 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="font-black text-emerald-300 text-base uppercase tracking-wider flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-400" />
                <span>Cash-In Verification Queue</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Verify GCash or Maya Reference Numbers before approving credit to member wallets.
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      depositFilter === filterKey
                        ? filterKey === 'Pending'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="capitalize">{filterKey}</span>
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">({count})</span>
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

          {onDirectCreditDeposit && (() => {
            const cleanTarget = directUsername.trim().toLowerCase();
            const matchedUser = cleanTarget
              ? users.find((u) => u.username.toLowerCase() === cleanTarget)
              : undefined;
            const parsedDirectAmount = parseFloat(directAmount) || 0;
            const targetIsProtectedAdmin = Boolean(
              matchedUser &&
                !isSuperAdmin &&
                (matchedUser.role === 'admin' ||
                  ['admin', 'owner', 'anon'].includes(matchedUser.username.toLowerCase()))
            );

            return (
              <div className="bg-slate-950/85 border border-purple-500/30 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-emerald-400" />
                      <span>Direct Verify & Credit</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Credit a verified off-queue cash-in directly by username and amount.
                    </p>
                  </div>
                  {cleanTarget && (
                    matchedUser ? (
                      targetIsProtectedAdmin ? (
                        <span className="text-[11px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/35 px-2.5 py-1 rounded-lg">
                          Staff cannot credit admin accounts
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 rounded-lg tabular-nums">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>@{matchedUser.username} · Bal: ₱{(matchedUser.balance || 0).toFixed(2)}</span>
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/35 px-2.5 py-1 rounded-lg">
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
                      placeholder="Amount (e.g. 250)"
                      value={directAmount}
                      onChange={(e) => {
                        if (/^\d*\.?\d{0,2}$/.test(e.target.value)) {
                          setDirectAmount(e.target.value);
                        }
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-7 pr-3 py-2 text-xs text-emerald-300 font-mono font-bold tabular-nums focus:outline-none focus:border-emerald-500"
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
                    disabled={isDirectCrediting || !matchedUser || targetIsProtectedAdmin || parsedDirectAmount <= 0}
                    onClick={async () => {
                      if (!matchedUser || targetIsProtectedAdmin || parsedDirectAmount <= 0) return;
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

          {(() => {
            const filteredDeposits = deposits
              .filter((d) => {
                if (depositFilter !== 'all' && d.status !== depositFilter) return false;
                if (depositSearch.trim()) {
                  const s = depositSearch.toLowerCase();
                  return (
                    d.referenceNo?.toLowerCase().includes(s) ||
                    (d.username || '').toLowerCase().includes(s) ||
                    (d.submittedBy || '').toLowerCase().includes(s) ||
                    (d.userId || '').toLowerCase().includes(s) ||
                    (d.id || '').toLowerCase().includes(s)
                  );
                }
                return true;
              })
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            if (filteredDeposits.length === 0) {
              return (
                <div className="text-center py-10 bg-slate-950/40 rounded-2xl border border-slate-800/60 space-y-1.5">
                  <Clock className="w-7 h-7 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-400">No deposits in this filter.</p>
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
                  const rejectConfirmKey = `reject_dep_${dep.id}`;
                  const targetIsProtectedAdmin = Boolean(
                    userObj &&
                      !isSuperAdmin &&
                      (userObj.role === 'admin' || ['admin', 'owner', 'anon'].includes(userObj.username.toLowerCase()))
                  );

                  return (
                    <div
                      key={dep.id}
                      className={`p-4 rounded-2xl border transition ${
                        isPending
                          ? 'bg-slate-950 border-amber-500/40'
                          : dep.status === 'Completed'
                          ? 'bg-slate-950/70 border-emerald-500/20'
                          : 'bg-slate-950/50 border-rose-500/20 opacity-80'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs text-slate-400 font-bold">Ref No:</span>
                            <span className="text-sm font-mono font-black text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 tabular-nums">
                              {dep.referenceNo || 'N/A'}
                            </span>
                            {dep.referenceNo && (
                              <button
                                type="button"
                                onClick={() => copyText(dep.referenceNo, `dep_${dep.id}`)}
                                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                                title="Copy Reference Number"
                              >
                                {copiedId === `dep_${dep.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            )}
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg border ${
                                isPending
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : dep.status === 'Completed'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                              }`}
                            >
                              {dep.status}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 text-xs text-slate-400 flex-wrap tabular-nums">
                            <span>
                              Target: <strong className="text-purple-300">@{username}</strong>
                              {userObj && (
                                <span className="text-[11px] text-emerald-400 font-mono ml-1.5">
                                  (Bal: ₱{(userObj.balance || 0).toFixed(2)})
                                </span>
                              )}
                            </span>
                            <span>•</span>
                            <span className="uppercase font-bold text-slate-200">{dep.method}</span>
                            <span>•</span>
                            <span className="font-mono text-[11px]">
                              {new Date(dep.createdAt).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 justify-between sm:justify-end border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-800">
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
                                className="w-28 bg-slate-900 border border-emerald-500/40 rounded-xl px-2.5 py-1 text-right text-sm font-black text-emerald-400 font-mono tabular-nums focus:outline-none focus:border-emerald-400"
                              />
                            </div>
                          ) : (
                            <div className="text-right shrink-0 tabular-nums">
                              <span className="text-[10px] text-slate-400 uppercase font-bold block">Amount</span>
                              <span className="text-lg font-black text-emerald-400 font-mono">
                                ₱{dep.amount.toFixed(2)}
                              </span>
                            </div>
                          )}

                          {isPending && (
                            targetIsProtectedAdmin ? (
                              <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 rounded-xl flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                <span>Super Admin Only</span>
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={
                                    approvingDepositId === dep.id ||
                                    rejectingDepositId === dep.id ||
                                    (resolvedApproveAmt !== undefined &&
                                      (isNaN(resolvedApproveAmt) || resolvedApproveAmt <= 0))
                                  }
                                  onClick={async () => {
                                    if (!onApproveDeposit) return;
                                    setApprovingDepositId(dep.id);
                                    soundManager.playPop();
                                    await onApproveDeposit(dep.id, resolvedApproveAmt);
                                    setApprovingDepositId(null);
                                  }}
                                  className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span>{approvingDepositId === dep.id ? 'Approving...' : 'Approve'}</span>
                                </button>

                                {confirmActionKey === rejectConfirmKey ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={rejectingDepositId === dep.id}
                                      onClick={async () => {
                                        if (!onRejectDeposit) return;
                                        setRejectingDepositId(dep.id);
                                        setConfirmActionKey(null);
                                        await onRejectDeposit(dep.id);
                                        setRejectingDepositId(null);
                                      }}
                                      className="px-2.5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl cursor-pointer"
                                    >
                                      Confirm Reject
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmActionKey(null)}
                                      className="px-2 py-2 bg-slate-800 text-slate-300 text-xs rounded-xl cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmActionKey(rejectConfirmKey)}
                                    className="px-3 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                )}
                              </div>
                            )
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

      {/* ==========================================
          TAB 2: ORDERS CONTROL
         ========================================== */}
      {activeAdminTab === 'orders' && (() => {
        const sortedOrders = [...orders].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const filteredOrders = sortedOrders.filter((o) => {
          if (orderStatusFilter === 'active') {
            if (!['Pending', 'Processing', 'In Progress'].includes(o.status)) return false;
          } else if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) {
            return false;
          }
          if (orderSearch.trim()) {
            const q = orderSearch.toLowerCase();
            return (
              o.id.toLowerCase().includes(q) ||
              o.username.toLowerCase().includes(q) ||
              o.serviceName.toLowerCase().includes(q) ||
              o.link.toLowerCase().includes(q)
            );
          }
          return true;
        });
        const shownOrders = filteredOrders.slice(0, visibleOrdersCount);

        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span>Orders Management ({orders.length})</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Search, filter, sync live provider statuses, or override order fulfillment states.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search ID, member, service, link..."
                    value={orderSearch}
                    onChange={(e) => {
                      setOrderSearch(e.target.value);
                      setVisibleOrdersCount(25);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                {onSyncOrders && (
                  <button
                    type="button"
                    disabled={isSyncingOrders}
                    onClick={async () => {
                      setIsSyncingOrders(true);
                      soundManager.playPop();
                      await onSyncOrders();
                      setIsSyncingOrders(false);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOrders ? 'animate-spin' : ''}`} />
                    <span>{isSyncingOrders ? 'Syncing...' : 'Sync Active'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(['all', 'active', ...ORDER_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setOrderStatusFilter(st);
                    setVisibleOrdersCount(25);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition cursor-pointer ${
                    orderStatusFilter === st
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'All' : st === 'active' ? 'Active Queue' : st}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-slate-400 font-bold uppercase border-b border-slate-800">
                  <tr>
                    <th className="p-3">Order</th>
                    <th className="p-3">Member</th>
                    <th className="p-3">Service & Link</th>
                    <th className="p-3">Qty / Rem</th>
                    <th className="p-3">Charge</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                  {shownOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-bold text-pink-400">#{o.id}</div>
                        <div className="text-[10px] text-slate-500">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="p-3 text-slate-200 font-bold">@{o.username}</td>
                      <td className="p-3 max-w-xs">
                        <div className="text-slate-200 font-sans font-semibold truncate">{o.serviceName}</div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate mt-0.5">
                          <span className="truncate max-w-[180px]">{o.link}</span>
                          {o.link && (
                            <button
                              type="button"
                              onClick={() => copyText(o.link, `ord_${o.id}`)}
                              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                              title="Copy target link"
                            >
                              {copiedId === `ord_${o.id}` ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <div>{o.quantity.toLocaleString()}</div>
                        <div className="text-[10px] text-slate-500">rem {o.remains.toLocaleString()}</div>
                      </td>
                      <td className="p-3 text-emerald-400 font-bold">₱{o.charge.toFixed(2)}</td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                            o.status === 'Completed'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : o.status === 'Canceled'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <select
                          value={o.status}
                          onChange={(e) => onUpdateOrderStatus(o.id, e.target.value as OrderStatus)}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-100 cursor-pointer"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                          <option value="Partial">Partial</option>
                          <option value="Canceled">Canceled & Refund</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                  {shownOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-500 font-sans">
                        No orders match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {visibleOrdersCount < filteredOrders.length && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400">
                <span className="tabular-nums">
                  Showing {shownOrders.length} of {filteredOrders.length} orders
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleOrdersCount((prev) => prev + 25)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                >
                  Load More (+25)
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* ==========================================
          TAB 3: USERS, STAFF ADMIN & BALANCES
         ========================================== */}
      {activeAdminTab === 'users' && (() => {
        const effectiveSelectedUserId = selectedUserId || users[0]?.id || '';
        const currentSelectedUser = users.find((u) => u.id === effectiveSelectedUserId) || users[0];
        const currentBal = currentSelectedUser ? currentSelectedUser.balance || 0 : 0;
        const numericAmount = Math.abs(Number(adjustAmountInput) || 0);
        const projectedBal =
          balanceAction === 'add' ? currentBal + numericAmount : Math.max(0, currentBal - numericAmount);

        const targetSelectedIsProtected = Boolean(
          currentSelectedUser &&
            !isSuperAdmin &&
            (currentSelectedUser.role === 'admin' ||
              ['admin', 'owner', 'anon'].includes(currentSelectedUser.username.toLowerCase()))
        );

        const handleAdjustBalanceSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          if (!effectiveSelectedUserId || numericAmount <= 0 || targetSelectedIsProtected) return;
          const finalAmount = balanceAction === 'add' ? numericAmount : -numericAmount;
          soundManager.playPop();
          const ok = await onAdjustBalance(effectiveSelectedUserId, finalAmount);
          if (ok) soundManager.playSuccessChime();
        };

        const onlineTotal = usersWithActivity.filter((u) => u.activity.isOnline).length;
        const offlineTotal = usersWithActivity.length - onlineTotal;
        const adminsTotal = usersWithActivity.filter((u) => u.role === 'admin').length;
        const blockedTotal = usersWithActivity.filter((u) => u.isBlocked).length;

        const filteredUsers = usersWithActivity.filter((u) => {
          if (memberStatusTab === 'online' && !u.activity.isOnline) return false;
          if (memberStatusTab === 'offline' && u.activity.isOnline) return false;
          if (memberStatusTab === 'admins' && u.role !== 'admin') return false;
          if (memberStatusTab === 'blocked' && !u.isBlocked) return false;
          if (!memberListSearch.trim()) return true;
          const q = memberListSearch.toLowerCase();
          return (
            u.username.toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q) ||
            u.id.toLowerCase().includes(q)
          );
        });

        return (
          <div className="space-y-6">
            <div className={`grid grid-cols-1 ${isSuperAdmin && onCreateAdmin ? 'xl:grid-cols-3' : ''} gap-5`}>
              {/* Balance Adjustment Box */}
              <div
                id="balance-adjustment-section"
                className={`${
                  isSuperAdmin && onCreateAdmin ? 'xl:col-span-2' : ''
                } bg-slate-900/90 border border-purple-500/30 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-400" />
                      <span>Member Balance Adjustment</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Pick a member directly below or tap Adjust Balance on any member card.
                    </p>
                  </div>
                  <select
                    value={effectiveSelectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold max-w-xs cursor-pointer"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        @{u.username} ({u.role.toUpperCase()} · ₱{(u.balance || 0).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </div>

                {currentSelectedUser && (
                  <div className="bg-slate-950/80 border border-slate-800 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewUser?.({
                            username: currentSelectedUser.username,
                            avatarChibi: currentSelectedUser.avatarChibi || 'neko',
                            role: currentSelectedUser.role,
                          })
                        }
                        title={`Preview @${currentSelectedUser.username}`}
                        className="rounded-full hover:scale-105 transition cursor-pointer shrink-0"
                      >
                        <ChibiAvatar type={currentSelectedUser.avatarChibi || 'neko'} size="sm" />
                      </button>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-sm">
                            @{currentSelectedUser.username}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase bg-purple-500/15 text-purple-300 border border-purple-500/30">
                            {currentSelectedUser.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          Orders: {currentSelectedUser.totalOrders || 0} • Spent: ₱
                          {(currentSelectedUser.totalSpent || 0).toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Balance</span>
                      <span className="text-base font-black text-emerald-400 font-mono">
                        ₱{(currentSelectedUser.balance || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {targetSelectedIsProtected ? (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-5 text-center space-y-2">
                    <Lock className="w-6 h-6 text-rose-400 mx-auto" />
                    <div className="text-xs font-black text-rose-300 uppercase">Restricted Account</div>
                    <p className="text-xs text-slate-300">
                      Staff Admins cannot modify balances of Admin or Super Admin accounts.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleAdjustBalanceSubmit} className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setBalanceAction('add');
                          soundManager.playPop();
                        }}
                        className={`py-2.5 px-4 rounded-xl font-black flex items-center justify-center gap-1.5 border cursor-pointer transition ${
                          balanceAction === 'add'
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Funds</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBalanceAction('deduct');
                          soundManager.playPop();
                        }}
                        className={`py-2.5 px-4 rounded-xl font-black flex items-center justify-center gap-1.5 border cursor-pointer transition ${
                          balanceAction === 'deduct'
                            ? 'bg-rose-600 text-white border-rose-400'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        <Minus className="w-4 h-4" />
                        <span>Deduct Funds</span>
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 font-mono">
                          ₱
                        </span>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          inputMode="decimal"
                          value={adjustAmountInput}
                          onChange={(e) =>
                            setAdjustAmountInput(e.target.value === '' ? '' : Number(e.target.value))
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl py-2.5 pl-8 pr-3 text-slate-100 font-mono font-bold tabular-nums focus:border-pink-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[50, 100, 250, 500, 1000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setAdjustAmountInput(preset);
                              soundManager.playPop();
                            }}
                            className={`px-2.5 py-2 rounded-xl font-mono text-[11px] font-bold border cursor-pointer tabular-nums ${
                              adjustAmountInput === preset
                                ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            ₱{preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    {currentSelectedUser && numericAmount > 0 && (
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between font-mono tabular-nums">
                        <span className="text-slate-400">Current: ₱{currentBal.toFixed(2)}</span>
                        <span
                          className={`font-bold flex items-center gap-1 ${
                            balanceAction === 'add' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {balanceAction === 'add' ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          <span>{balanceAction === 'add' ? '+' : '-'}₱{numericAmount.toFixed(2)}</span>
                        </span>
                        <span className="text-cyan-300 font-black">New: ₱{projectedBal.toFixed(2)}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!effectiveSelectedUserId || numericAmount <= 0}
                      className={`w-full py-3 rounded-xl font-black transition cursor-pointer disabled:opacity-45 ${
                        balanceAction === 'add'
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                      }`}
                    >
                      {balanceAction === 'add' ? 'Confirm Credit' : 'Confirm Deduction'} ₱
                      {numericAmount.toFixed(2)} {currentSelectedUser ? `for @${currentSelectedUser.username}` : ''}
                    </button>
                  </form>
                )}
              </div>

              {/* Super Admin: Create / Promote Staff Admin */}
              {isSuperAdmin && onCreateAdmin && (
                <div className="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
                  <div>
                    <h3 className="text-sm font-black text-amber-300 uppercase tracking-wider flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-amber-400" />
                      <span>Create / Promote Staff Admin</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Provisions a Staff Admin or promotes an existing user with wholesale discount applied.
                    </p>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newStaffUsername.trim()) return;
                      setIsCreatingStaff(true);
                      soundManager.playPop();
                      const ok = await onCreateAdmin(newStaffUsername.trim(), newStaffPassword.trim() || 'admin123');
                      setIsCreatingStaff(false);
                      if (ok) {
                        soundManager.playSuccessChime();
                        setNewStaffUsername('');
                      }
                    }}
                    className="space-y-3 text-xs"
                  >
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Staff Username</label>
                      <input
                        type="text"
                        placeholder="e.g. staff_mika"
                        value={newStaffUsername}
                        onChange={(e) => setNewStaffUsername(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-bold focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Initial Key / Note</label>
                      <input
                        type="text"
                        value={newStaffPassword}
                        onChange={(e) => setNewStaffPassword(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-mono focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isCreatingStaff || newStaffUsername.trim().length < 3}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl transition cursor-pointer disabled:opacity-45"
                    >
                      {isCreatingStaff ? 'Provisioning...' : 'Create / Promote Staff Admin'}
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Members Directory */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-cyan-400" />
                  <span>Registered Members ({users.length})</span>
                </h3>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search username, role, ID..."
                    value={memberListSearch}
                    onChange={(e) => setMemberListSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-pink-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'all', label: 'All', count: users.length },
                  { id: 'online', label: 'Online', count: onlineTotal },
                  { id: 'offline', label: 'Offline', count: offlineTotal },
                  { id: 'admins', label: 'Admins', count: adminsTotal },
                  { id: 'blocked', label: 'Blocked', count: blockedTotal },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setMemberStatusTab(f.id as any);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition cursor-pointer tabular-nums ${
                      memberStatusTab === f.id
                        ? 'bg-purple-600 text-white border-purple-400'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label} ({f.count})
                  </button>
                ))}
              </div>

              {filteredUsers.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No members match your search filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredUsers.map((u) => {
                    const isProtectedTarget =
                      !isSuperAdmin &&
                      (u.role === 'admin' || ['admin', 'owner', 'anon'].includes(u.username.toLowerCase()));
                    const roleConfirmKey = `role_${u.id}`;
                    const delConfirmKey = `del_user_${u.id}`;
                    const isSuperUserRow = ['anon', 'owner'].includes(u.username.toLowerCase());

                    return (
                      <div
                        key={u.id}
                        className={`p-4 rounded-2xl border transition space-y-3 ${
                          effectiveSelectedUserId === u.id
                            ? 'bg-pink-950/25 border-pink-500/60'
                            : 'bg-slate-950/75 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewUser?.({
                                  username: u.username,
                                  avatarChibi: u.avatarChibi || 'neko',
                                  role: u.role,
                                })
                              }
                              title={`Preview @${u.username}`}
                              className="rounded-full hover:scale-105 transition cursor-pointer shrink-0"
                            >
                              <ChibiAvatar type={u.avatarChibi || 'neko'} size="sm" />
                            </button>
                            <div className="min-w-0">
                              <div className="font-black text-white text-sm truncate flex items-center gap-1.5">
                                <span>@{u.username}</span>
                                {isSuperUserRow && (
                                  <span className="text-[9px] font-black text-amber-300 uppercase bg-amber-500/15 px-1.5 py-0.5 rounded border border-amber-500/30">
                                    Owner
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 font-mono truncate block">{u.id}</span>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0 tabular-nums">
                            <div className="flex items-center gap-1">
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg uppercase border ${
                                  u.role === 'admin'
                                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                    : 'bg-purple-500/15 text-purple-300 border-purple-500/35'
                                }`}
                              >
                                {u.role}
                              </span>
                              {u.isBlocked && (
                                <span className="bg-rose-500/20 text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-lg border border-rose-500/30">
                                  Blocked
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-bold ${
                                u.activity.isOnline ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {u.activity.isOnline ? 'Online' : u.activity.timeAgoText}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800 text-center font-mono tabular-nums">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Balance</span>
                            <span className="text-xs font-black text-emerald-400">
                              ₱{(u.balance || 0).toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Orders</span>
                            <span className="text-xs font-bold text-slate-200">{u.totalOrders || 0}</span>
                          </div>
                          <div>
                            <span className="text-[9px] uppercase font-bold text-slate-400 block">Spent</span>
                            <span className="text-xs font-bold text-pink-400">
                              ₱{(u.totalSpent || 0).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
                          {isProtectedTarget ? (
                            <div className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-900 border border-slate-800 rounded-xl text-[10px] text-amber-400 font-bold">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Admin Account Protected</span>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUserId(u.id);
                                  soundManager.playPop();
                                  document
                                    .getElementById('balance-adjustment-section')
                                    ?.scrollIntoView({ behavior: 'smooth' });
                                }}
                                className="flex-1 min-w-[110px] py-1.5 px-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Zap className="w-3 h-3" />
                                <span>Adjust Balance</span>
                              </button>

                              {isSuperAdmin && onChangeUserRole && u.username.toLowerCase() !== 'anon' && (
                                confirmActionKey === roleConfirmKey ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newRole = u.role === 'admin' ? 'user' : 'admin';
                                        setConfirmActionKey(null);
                                        onChangeUserRole(u.id, newRole);
                                      }}
                                      className="py-1.5 px-2 bg-amber-500 text-slate-950 rounded-xl text-[10px] font-black cursor-pointer"
                                    >
                                      Confirm {u.role === 'admin' ? 'Demote' : 'Promote'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmActionKey(null)}
                                      className="py-1.5 px-2 bg-slate-800 text-slate-300 rounded-xl text-[10px] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmActionKey(roleConfirmKey)}
                                    className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                      u.role === 'admin'
                                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                                    }`}
                                  >
                                    <UserCheck className="w-3 h-3" />
                                    <span>{u.role === 'admin' ? 'Set User' : 'Set Admin'}</span>
                                  </button>
                                )
                              )}

                              {u.username.toLowerCase() !== 'anon' && (
                                <button
                                  type="button"
                                  onClick={() => onToggleBlockUser(u.id, !u.isBlocked)}
                                  className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                                    u.isBlocked
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                                      : 'bg-rose-500/20 text-rose-300 border-rose-500/35'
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
                              )}

                              {isAnonOwner && onDeleteUser && u.username.toLowerCase() !== 'anon' && (
                                confirmActionKey === delConfirmKey ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmActionKey(null);
                                        onDeleteUser(u.id);
                                      }}
                                      className="py-1.5 px-2 bg-rose-600 text-white rounded-xl text-[10px] font-black cursor-pointer"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmActionKey(null)}
                                      className="py-1.5 px-2 bg-slate-800 text-slate-300 rounded-xl text-[10px] cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmActionKey(delConfirmKey)}
                                    className="py-1.5 px-2.5 rounded-xl text-[10px] font-bold border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-600 hover:text-white transition cursor-pointer flex items-center gap-1"
                                    title="Delete User Permanently (@anon only)"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                )
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==========================================
          TAB 4: SERVICES MANAGER (SUPER ADMIN)
         ========================================== */}
      {activeAdminTab === 'services' && isSuperAdmin && (() => {
        const filteredAdminServices = services.filter((s) => {
          if (serviceStatusFilter === 'active' && !s.isActive) return false;
          if (serviceStatusFilter === 'paused' && s.isActive) return false;
          if (!adminServiceSearch.trim()) return true;
          const q = adminServiceSearch.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            s.platform.toLowerCase().includes(q) ||
            String(s.id).includes(q)
          );
        });
        const displayedAdminServices = filteredAdminServices.slice(0, visibleServicesCount);

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Create Service */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Plus className="w-4 h-4 text-pink-400" />
                  <span>Add Custom Service</span>
                </h3>
                <form onSubmit={handleCreateService} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Service Name"
                    value={servName}
                    onChange={(e) => setServName(e.target.value)}
                    className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Category"
                    value={servCat}
                    onChange={(e) => setServCat(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100"
                  />
                  <select
                    value={servPlatform}
                    onChange={(e) => setServPlatform(e.target.value as Platform)}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 capitalize"
                  >
                    {PLATFORMS.map((plat) => (
                      <option key={plat} value={plat}>
                        {plat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Rate per 1k (₱)"
                    value={servRate}
                    onChange={(e) => setServRate(e.target.value === '' ? '' : Number(e.target.value))}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="Min"
                      value={servMin}
                      onChange={(e) => setServMin(e.target.value === '' ? '' : Number(e.target.value))}
                      className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                    />
                    <input
                      type="number"
                      min="1"
                      placeholder="Max"
                      value={servMax}
                      onChange={(e) => setServMax(e.target.value === '' ? '' : Number(e.target.value))}
                      className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Service description (optional)"
                    value={servDesc}
                    onChange={(e) => setServDesc(e.target.value)}
                    className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={!servName.trim() || !servRate}
                    className="sm:col-span-2 py-2.5 bg-pink-600 hover:bg-pink-500 text-white font-extrabold rounded-xl transition cursor-pointer disabled:opacity-45"
                  >
                    Create Service
                  </button>
                </form>
              </div>

              {/* Bulk Price Multiplier */}
              {onBulkUpdatePrices && (
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      <span>Global Bulk Price Multiplier</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Multiply all {services.length} service rates at once. Use 1.1 for +10% or 0.9 for -10%.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '-10% (0.9x)', val: 0.9 },
                        { label: '+5% (1.05x)', val: 1.05 },
                        { label: '+10% (1.1x)', val: 1.1 },
                        { label: '+25% (1.25x)', val: 1.25 },
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setBulkMultiplier(p.val)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-bold border cursor-pointer ${
                            Number(bulkMultiplier) === p.val
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="number"
                      step="0.01"
                      min="0.05"
                      value={bulkMultiplier}
                      onChange={(e) => setBulkMultiplier(e.target.value === '' ? '' : Number(e.target.value))}
                      className="bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums flex-1"
                    />
                    {confirmActionKey === 'bulk_price' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const mult = Number(bulkMultiplier) || 1;
                            setConfirmActionKey(null);
                            onBulkUpdatePrices(mult);
                          }}
                          className="px-4 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl cursor-pointer"
                        >
                          Confirm {Number(bulkMultiplier) || 1}x
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmActionKey(null)}
                          className="px-3 py-2.5 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmActionKey('bulk_price')}
                        className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition cursor-pointer"
                      >
                        Apply Multiplier
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Services Table */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    Service Catalog ({services.length})
                  </h3>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Showing {displayedAdminServices.length} of {filteredAdminServices.length} matching services
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {(['all', 'active', 'paused'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setServiceStatusFilter(f);
                        setVisibleServicesCount(10);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                        serviceStatusFilter === f
                          ? 'bg-purple-600 text-white border-purple-400'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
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
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-pink-500"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950 text-slate-400 font-bold uppercase border-b border-slate-800">
                    <tr>
                      <th className="p-3">ID</th>
                      <th className="p-3">Service</th>
                      <th className="p-3">Platform / Category</th>
                      <th className="p-3">Rate / 1k</th>
                      <th className="p-3">Min – Max</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 tabular-nums">
                    {displayedAdminServices.map((s) => {
                      const isEditing = editingServiceId === s.id && editServiceDraft;
                      const delKey = `del_srv_${s.id}`;

                      if (isEditing && editServiceDraft) {
                        return (
                          <tr key={s.id} className="bg-purple-950/20">
                            <td className="p-3 font-mono font-bold text-pink-400">#{s.id}</td>
                            <td className="p-3">
                              <input
                                type="text"
                                value={editServiceDraft.name}
                                onChange={(e) =>
                                  setEditServiceDraft({ ...editServiceDraft, name: e.target.value })
                                }
                                className="w-full bg-slate-950 border border-purple-500/40 rounded-lg px-2 py-1 text-xs text-white"
                              />
                            </td>
                            <td className="p-3 space-y-1">
                              <select
                                value={editServiceDraft.platform}
                                onChange={(e) =>
                                  setEditServiceDraft({
                                    ...editServiceDraft,
                                    platform: e.target.value as Platform,
                                  })
                                }
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 capitalize"
                              >
                                {PLATFORMS.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editServiceDraft.category}
                                onChange={(e) =>
                                  setEditServiceDraft({ ...editServiceDraft, category: e.target.value })
                                }
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-300"
                              />
                            </td>
                            <td className="p-3">
                              <input
                                type="number"
                                step="0.01"
                                value={editServiceDraft.ratePer1000}
                                onChange={(e) =>
                                  setEditServiceDraft({ ...editServiceDraft, ratePer1000: e.target.value })
                                }
                                className="w-24 bg-slate-950 border border-emerald-500/40 rounded-lg px-2 py-1 text-xs text-emerald-300 font-mono"
                              />
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={editServiceDraft.min}
                                  onChange={(e) =>
                                    setEditServiceDraft({ ...editServiceDraft, min: e.target.value })
                                  }
                                  className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-[11px] font-mono"
                                />
                                <span>-</span>
                                <input
                                  type="number"
                                  value={editServiceDraft.max}
                                  onChange={(e) =>
                                    setEditServiceDraft({ ...editServiceDraft, max: e.target.value })
                                  }
                                  className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-[11px] font-mono"
                                />
                              </div>
                            </td>
                            <td className="p-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditServiceDraft({
                                    ...editServiceDraft,
                                    isActive: !editServiceDraft.isActive,
                                  })
                                }
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                  editServiceDraft.isActive
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                {editServiceDraft.isActive ? 'Active' : 'Paused'}
                              </button>
                            </td>
                            <td className="p-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isSavingServiceEdit}
                                  onClick={() => saveEditService(s.id)}
                                  className="px-2.5 py-1 bg-emerald-500 text-slate-950 rounded-lg font-black text-[11px] cursor-pointer"
                                >
                                  {isSavingServiceEdit ? 'Saving...' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingServiceId(null);
                                    setEditServiceDraft(null);
                                  }}
                                  className="px-2 py-1 bg-slate-800 text-slate-300 rounded-lg text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={s.id} className="hover:bg-slate-800/40">
                          <td className="p-3 font-mono font-bold text-pink-400">#{s.id}</td>
                          <td className="p-3 font-bold text-slate-100 max-w-xs truncate">{s.name}</td>
                          <td className="p-3 text-slate-400">
                            <span className="capitalize text-slate-200 font-semibold">{s.platform}</span>
                            <span className="text-slate-500"> · {s.category}</span>
                          </td>
                          <td className="p-3 font-black text-emerald-400 font-mono">
                            ₱{s.ratePer1000.toFixed(2)}
                          </td>
                          <td className="p-3 font-mono text-[11px] text-slate-400">
                            {s.min.toLocaleString()} – {s.max.toLocaleString()}
                          </td>
                          <td className="p-3">
                            {onUpdateService ? (
                              <button
                                type="button"
                                onClick={() => onUpdateService(s.id, { isActive: !s.isActive })}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                  s.isActive
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                <Power className="w-2.5 h-2.5" />
                                <span>{s.isActive ? 'Active' : 'Paused'}</span>
                              </button>
                            ) : (
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${
                                  s.isActive
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                {s.isActive ? 'Active' : 'Paused'}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {onUpdateService && (
                                <button
                                  type="button"
                                  onClick={() => startEditService(s)}
                                  className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg cursor-pointer"
                                  title="Edit Service"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteService && (
                                confirmActionKey === delKey ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmActionKey(null);
                                        onDeleteService(s.id);
                                      }}
                                      className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-black cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmActionKey(null)}
                                      className="px-2 py-1 bg-slate-800 text-slate-300 rounded-lg text-[10px] cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmActionKey(delKey)}
                                    className="p-1.5 bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/35 rounded-lg transition cursor-pointer"
                                    title="Delete Service"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {displayedAdminServices.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-center py-8 text-slate-500">
                          No services found matching your filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {visibleServicesCount < filteredAdminServices.length && (
                <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-slate-400 tabular-nums">
                    Showing {displayedAdminServices.length} of {filteredAdminServices.length} services
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setVisibleServicesCount((prev) => prev + 10);
                      }}
                      className="px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Load More (+10)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setVisibleServicesCount(filteredAdminServices.length);
                      }}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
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

      {/* ==========================================
          TAB 5: API PROVIDERS (SUPER ADMIN)
         ========================================== */}
      {activeAdminTab === 'providers' && isSuperAdmin && (
        <div className="space-y-6">
          {syncStatusBanner && (
            <div
              className={`p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
                syncStatusBanner.type === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-200'
                  : syncStatusBanner.type === 'error'
                  ? 'bg-rose-950/70 border-rose-500/45 text-rose-200'
                  : 'bg-cyan-950/70 border-cyan-500/45 text-cyan-200'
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
                  {syncStatusBanner.balance !== undefined && (
                    <div className="font-mono text-[11px] opacity-90 mt-0.5 tabular-nums">
                      Live Balance: {syncStatusBanner.currency || 'USD'} {syncStatusBanner.balance}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSyncStatusBanner(null)}
                className="text-slate-300 hover:text-white px-2 py-1 rounded-lg bg-slate-900/70 cursor-pointer"
              >
                Close
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <form
              onSubmit={handleSaveAndSync}
              className="lg:col-span-2 bg-slate-900/90 border border-pink-500/30 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-pink-400" />
                    <span>Connect & Sync SMM API v2 Provider</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Save provider endpoint, test balance, and import live services with markup.
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-pink-500/15 text-pink-300 border border-pink-500/30 rounded-lg text-[10px] font-black uppercase">
                  API v2
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Provider Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Master SMM Provider"
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Profit Margin Markup (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={provMargin}
                    onChange={(e) => setProvMargin(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-400 font-bold">API Endpoint URL</label>
                  {onAddSavedUrl && (
                    <button
                      type="button"
                      onClick={handleSaveCurrentUrl}
                      className="text-pink-400 hover:text-pink-300 font-bold text-[11px] cursor-pointer"
                    >
                      Save URL Preset
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  placeholder="https://example.com/api/v2"
                  value={provUrl}
                  onChange={(e) => setProvUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-cyan-300 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">API Secret Key</label>
                <div className="relative">
                  <Key className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    placeholder="Enter provider API key"
                    value={provKey}
                    onChange={(e) => setProvKey(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-9 pr-10 text-slate-100 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting(e.target.checked)}
                  className="w-4 h-4 accent-pink-500 rounded"
                />
                <span>Replace existing synced services from this provider on sync</span>
              </label>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSavingAndSyncing}
                  className="flex-1 min-w-[180px] py-2.5 px-4 bg-gradient-to-r from-pink-500 to-purple-600 hover:brightness-110 text-white font-black rounded-xl transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isSavingAndSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSavingAndSyncing ? 'Connecting & Syncing...' : 'Save & Sync Services'}</span>
                </button>
                <button
                  type="button"
                  disabled={isTestingConn}
                  onClick={handleTestCurrentConnection}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
                >
                  {isTestingConn ? 'Testing...' : 'Test Key & Balance'}
                </button>
              </div>
            </form>

            {/* Saved Endpoints Presets */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4 text-xs">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Saved Endpoints ({savedUrls.length})</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Preset label (optional)"
                  value={savedUrlNameInput}
                  onChange={(e) => setSavedUrlNameInput(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentUrl}
                  disabled={!provUrl.trim()}
                  className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl cursor-pointer disabled:opacity-45"
                >
                  <Save className="w-4 h-4" />
                </button>
              </div>
              {savedUrls.length === 0 ? (
                <p className="text-slate-500 py-4 text-center">No saved API URL presets yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {savedUrls.map((ep) => {
                    const delKey = `del_url_${ep.id}`;
                    return (
                      <div
                        key={ep.id}
                        className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSavedUrl(ep)}
                          className="text-left min-w-0 flex-1 cursor-pointer hover:text-pink-300"
                        >
                          <div className="font-bold text-slate-200 truncate">{ep.name}</div>
                          <div className="text-[10px] font-mono text-slate-500 truncate">
                            {ep.apiUrl || ep.url}
                          </div>
                        </button>
                        {onDeleteSavedUrl && (
                          confirmActionKey === delKey ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmActionKey(null);
                                onDeleteSavedUrl(ep.id);
                              }}
                              className="px-2 py-1 bg-rose-600 text-white rounded-lg text-[10px] font-black cursor-pointer shrink-0"
                            >
                              Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmActionKey(delKey)}
                              className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Connected Providers List */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              Configured Providers ({providers.length})
            </h3>
            {providers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No providers linked yet.</p>
            ) : (
              <div className="space-y-3">
                {providers.map((p) => {
                  const delProvKey = `del_prov_${p.id}`;
                  return (
                    <div
                      key={p.id}
                      className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-white text-sm">{p.name}</span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                            {p.status}
                          </span>
                          <span className="text-xs font-mono font-bold text-pink-400 tabular-nums">
                            +{p.marginPercent}% Markup
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-400 truncate">{p.apiUrl}</div>
                        <div className="text-[11px] font-mono text-slate-500 flex items-center gap-3 tabular-nums">
                          <span>
                            Balance:{' '}
                            <strong className="text-emerald-400">
                              {providerBalances[p.id] || `${p.currency || 'USD'} ${p.cachedBalance || '0.00'}`}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>{p.totalServicesSynced || 0} synced services</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={testingId === p.id}
                          onClick={() => handleTestProviderRow(p.id, p.apiUrl, p.apiKey)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {testingId === p.id ? 'Checking...' : 'Check Balance'}
                        </button>
                        <button
                          type="button"
                          disabled={syncingId === p.id}
                          onClick={() => handleSyncProviderRow(p.id)}
                          className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/35 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingId === p.id ? 'animate-spin' : ''}`} />
                          <span>Resync</span>
                        </button>
                        {onDeleteProvider && (
                          confirmActionKey === delProvKey ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmActionKey(null);
                                  onDeleteProvider(p.id);
                                }}
                                className="px-2.5 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-black cursor-pointer"
                              >
                                Confirm Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmActionKey(null)}
                                className="px-2 py-1.5 bg-slate-800 text-slate-300 rounded-xl text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmActionKey(delProvKey)}
                              className="p-2 bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 rounded-xl cursor-pointer"
                              title="Remove Provider"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 6: PLATFORM SETTINGS (SUPER ADMIN)
         ========================================== */}
      {activeAdminTab === 'site_config' && isSuperAdmin && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-6 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-black text-white">Platform Master Settings</h2>
              <p className="text-xs text-slate-400">
                Global branding, currency, deposit minimums, toggles, and owner cash-in payment numbers.
              </p>
            </div>
            <ChibiAvatar type="sakura" size="md" />
          </div>

          <form onSubmit={handleSaveSiteConfig} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Branding & Support */}
              <div className="bg-slate-950/75 p-4 rounded-2xl border border-slate-800 space-y-3">
                <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4 text-purple-400" />
                  <span>Branding & Support</span>
                </h3>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Platform Site Name</label>
                  <input
                    type="text"
                    value={cfgName}
                    onChange={(e) => setCfgName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Tagline / Slogan</label>
                  <input
                    type="text"
                    value={cfgSlogan}
                    onChange={(e) => setCfgSlogan(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Announcement Banner</label>
                  <input
                    type="text"
                    value={cfgAnnounce}
                    onChange={(e) => setCfgAnnounce(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Support Telegram</label>
                    <input
                      type="text"
                      value={cfgTelegram}
                      onChange={(e) => setCfgTelegram(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Support Email</label>
                    <input
                      type="email"
                      value={cfgEmail}
                      onChange={(e) => setCfgEmail(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Currency, Pricing & Operational Toggles */}
              <div className="bg-slate-950/75 p-4 rounded-2xl border border-slate-800 space-y-3">
                <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>Currency, Limits & Operations</span>
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Currency Symbol</label>
                    <input
                      type="text"
                      value={cfgSymbol}
                      onChange={(e) => setCfgSymbol(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Currency Code</label>
                    <input
                      type="text"
                      value={cfgCode}
                      onChange={(e) => setCfgCode(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono font-bold uppercase"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Markup (%)</label>
                    <input
                      type="number"
                      min="0"
                      value={cfgMarkup}
                      onChange={(e) => setCfgMarkup(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Min Deposit (₱)</label>
                    <input
                      type="number"
                      min="1"
                      value={cfgMinDep}
                      onChange={(e) => setCfgMinDep(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Signup Bonus (₱)</label>
                    <input
                      type="number"
                      min="0"
                      value={cfgSignupBal}
                      onChange={(e) => setCfgSignupBal(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-slate-100 font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center justify-between p-3 bg-slate-900 rounded-xl border border-slate-800 cursor-pointer">
                    <div>
                      <div className="font-bold text-slate-200">Maintenance Mode</div>
                      <div className="text-[11px] text-slate-400">Restrict member actions during maintenance</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={cfgMaint}
                      onChange={(e) => setCfgMaint(e.target.checked)}
                      className="w-5 h-5 accent-pink-500 rounded cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 bg-slate-900 rounded-xl border border-slate-800 cursor-pointer">
                    <div>
                      <div className="font-bold text-slate-200">Auto Forward Orders to Provider API</div>
                      <div className="text-[11px] text-slate-400">Dispatch member orders automatically</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={cfgAutoFwd}
                      onChange={(e) => setCfgAutoFwd(e.target.checked)}
                      className="w-5 h-5 accent-purple-500 rounded cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Manual Cash-In Wallets */}
            <div className="bg-slate-950/75 p-5 rounded-2xl border border-emerald-500/35 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="font-extrabold text-white text-sm">
                      Owner Cash-In Accounts (GCash & Maya)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Displayed to members on the Add Funds screen for manual transfers.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900/90 p-4 rounded-xl border border-blue-500/30 space-y-2.5">
                  <div className="text-blue-400 font-black text-xs uppercase tracking-wider">GCash Details</div>
                  <input
                    type="text"
                    value={cfgGcashNumber}
                    onChange={(e) => setCfgGcashNumber(e.target.value)}
                    placeholder="GCash Mobile Number"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-mono font-black text-sm"
                  />
                  <input
                    type="text"
                    value={cfgGcashAccountName}
                    onChange={(e) => setCfgGcashAccountName(e.target.value)}
                    placeholder="GCash Account Name"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-bold"
                  />
                </div>

                <div className="bg-slate-900/90 p-4 rounded-xl border border-emerald-500/30 space-y-2.5">
                  <div className="text-emerald-400 font-black text-xs uppercase tracking-wider">Maya Details</div>
                  <input
                    type="text"
                    value={cfgMayaNumber}
                    onChange={(e) => setCfgMayaNumber(e.target.value)}
                    placeholder="Maya Mobile Number"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-emerald-400 font-mono font-black text-sm"
                  />
                  <input
                    type="text"
                    value={cfgMayaAccountName}
                    onChange={(e) => setCfgMayaAccountName(e.target.value)}
                    placeholder="Maya Account Name"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-200 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Manual Payment Instructions</label>
                <textarea
                  rows={2}
                  value={cfgManualInstructions}
                  onChange={(e) => setCfgManualInstructions(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingConfig}
              className="w-full py-3.5 bg-gradient-to-r from-pink-500 to-purple-600 hover:brightness-110 text-white font-black text-sm rounded-2xl shadow-lg transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{isSavingConfig ? 'Saving Settings...' : 'Save & Publish Platform Settings'}</span>
            </button>
          </form>
        </div>
      )}

      {/* ==========================================
          TAB 7: DISCOUNTS (GLOBAL + PER-ADMIN)
         ========================================== */}
      {activeAdminTab === 'admin_discount' && (
        <div className="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="font-black text-amber-300 text-base uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Admin Wholesale Discount Control</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isSuperAdmin
                  ? 'Set the global admin default discount or assign per-admin wholesale rates.'
                  : 'Staff Admins receive wholesale pricing automatically when placing orders.'}
              </p>
            </div>
            <div className="bg-slate-950 px-3.5 py-2 rounded-xl border border-slate-800 text-xs font-mono tabular-nums">
              Global Default:{' '}
              <strong className="text-amber-400">{siteConfig?.adminDiscountRate ?? 25}% OFF</strong>
            </div>
          </div>

          {isSuperAdmin && onSetGlobalDiscount && (
            <div className="bg-slate-950/85 border border-amber-500/25 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-black text-amber-200 uppercase">Apply Global Admin Rate</div>
                <div className="text-slate-400 text-[11px]">
                  Updates site default and applies this % discount to all active admin accounts.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[10, 15, 25, 35, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGlobalDiscountInput(preset)}
                    className={`px-2.5 py-1.5 rounded-xl font-mono font-bold border cursor-pointer tabular-nums ${
                      globalDiscountInput === preset
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={globalDiscountInput}
                  onChange={(e) => setGlobalDiscountInput(Number(e.target.value) || 0)}
                  className="w-20 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 font-mono text-amber-300 font-bold tabular-nums"
                />
                <button
                  type="button"
                  disabled={isSavingGlobalDiscount}
                  onClick={async () => {
                    setIsSavingGlobalDiscount(true);
                    soundManager.playPop();
                    await onSetGlobalDiscount(globalDiscountInput);
                    setIsSavingGlobalDiscount(false);
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isSavingGlobalDiscount ? 'Applying...' : 'Apply to All Admins'}
                </button>
              </div>
            </div>
          )}

          {!isSuperAdmin && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3 text-xs">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-slate-300">
                View-only mode for Staff Admins. Modification is restricted to Super Admin.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users
              .filter((u) => u.role === 'admin' || ['admin', 'anon', 'owner'].includes(u.username.toLowerCase()))
              .map((adm) => {
                const currentDiscount =
                  adm.customDiscount !== undefined ? adm.customDiscount : siteConfig?.adminDiscountRate || 25;
                const selectedVal =
                  adminDiscountInputs[adm.id] !== undefined ? adminDiscountInputs[adm.id] : currentDiscount;
                const discountedRate = 100 * (1 - (isSuperAdmin ? selectedVal : currentDiscount) / 100);

                return (
                  <div key={adm.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewUser?.({
                              username: adm.username,
                              avatarChibi: adm.avatarChibi || 'mecha',
                              role: adm.role,
                            })
                          }
                          title={`Preview @${adm.username}`}
                          className="rounded-full hover:scale-105 transition cursor-pointer shrink-0"
                        >
                          <ChibiAvatar type={adm.avatarChibi || 'mecha'} size="sm" />
                        </button>
                        <div>
                          <div className="font-extrabold text-white text-sm">@{adm.username}</div>
                          <span className="text-[10px] text-slate-500 font-mono">{adm.id}</span>
                        </div>
                      </div>
                      <span className="text-xs font-black text-amber-400 font-mono tabular-nums">
                        {currentDiscount}% OFF
                      </span>
                    </div>

                    {isSuperAdmin ? (
                      <>
                        <div className="flex flex-wrap gap-1.5">
                          {[0, 10, 15, 25, 35, 50].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setAdminDiscountInputs((prev) => ({ ...prev, [adm.id]: preset }));
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer tabular-nums ${
                                selectedVal === preset
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : 'bg-slate-900 text-slate-400 border-slate-800'
                              }`}
                            >
                              {preset}%
                            </button>
                          ))}
                        </div>
                        <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Custom Rate</span>
                            <span className="font-black text-amber-300 font-mono tabular-nums">{selectedVal}%</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={selectedVal}
                            onChange={(e) =>
                              setAdminDiscountInputs((prev) => ({
                                ...prev,
                                [adm.id]: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-[11px] font-mono border-t border-slate-800 pt-1.5 tabular-nums">
                            <span className="text-slate-400">₱100/k rate</span>
                            <span className="text-emerald-400 font-black">₱{discountedRate.toFixed(2)}/k</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (onUpdateUserDiscount) {
                              soundManager.playPop();
                              const ok = await onUpdateUserDiscount(adm.id, selectedVal);
                              if (ok) soundManager.playSuccessChime();
                            }
                          }}
                          className="w-full py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save {selectedVal}% for @{adm.username}</span>
                        </button>
                      </>
                    ) : (
                      <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs flex items-center justify-between font-mono tabular-nums">
                        <span className="text-slate-400">₱100/k wholesale:</span>
                        <span className="text-emerald-400 font-black">₱{discountedRate.toFixed(2)}/k</span>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 8: ANALYTICS & REPORTS
         ========================================== */}
      {activeAdminTab === 'analytics' && (
        !analytics ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 animate-pulse space-y-2">
                <div className="h-3 w-24 bg-slate-800 rounded" />
                <div className="h-7 w-32 bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        ) : (() => {
          const maxDaily = Math.max(1, ...analytics.dailyRevenue.map((d) => d.amount || 0));
          const sortedPlatforms = Object.entries(analytics.platformSales || {}).sort(
            (a, b) => Number(b[1] || 0) - Number(a[1] || 0)
          );
          const maxPlatform = Math.max(1, ...sortedPlatforms.map((p) => Number(p[1] || 0)));

          return (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
                <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-3xl space-y-1">
                  <div className="text-xs text-slate-400 font-bold uppercase">Order Revenue</div>
                  <div className="text-2xl font-black text-emerald-400 font-mono">
                    ₱{(analytics.totalRevenue || 0).toFixed(2)}
                  </div>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-3xl space-y-1">
                  <div className="text-xs text-slate-400 font-bold uppercase">Total Orders</div>
                  <div className="text-2xl font-black text-pink-400 font-mono">{analytics.totalOrders}</div>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-3xl space-y-1">
                  <div className="text-xs text-slate-400 font-bold uppercase">Registered Members</div>
                  <div className="text-2xl font-black text-cyan-400 font-mono">{analytics.totalUsers}</div>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-3xl space-y-1">
                  <div className="text-xs text-slate-400 font-bold uppercase">Active Services</div>
                  <div className="text-2xl font-black text-purple-400 font-mono">
                    {analytics.activeServicesCount}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    7-Day Sales Trend
                  </h3>
                  <div className="space-y-2.5 tabular-nums">
                    {analytics.dailyRevenue.map((d) => {
                      const pct = Math.min(100, Math.round(((d.amount || 0) / maxDaily) * 100));
                      return (
                        <div key={d.date} className="space-y-1 text-xs font-mono">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-300">{d.date}</span>
                            <span className="text-slate-400">{d.ordersCount} orders</span>
                            <span className="text-emerald-400 font-black">₱{d.amount.toFixed(2)}</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-pink-500 to-emerald-400 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    Order Status & Platform Share
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    {Object.entries(analytics.statusDistribution || {}).map(([status, count]) => (
                      <div key={status} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                        <div className="text-[10px] text-slate-400 font-bold truncate">{status}</div>
                        <div className="text-base font-black text-white font-mono">{count}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-slate-800 tabular-nums">
                    {sortedPlatforms.slice(0, 6).map(([plat, amt]) => {
                      const numAmt = Number(amt || 0);
                      const pct = Math.min(100, Math.round((numAmt / maxPlatform) * 100));
                      return (
                        <div key={plat} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="uppercase font-bold text-slate-300 text-[11px]">{plat}</span>
                            <span className="font-mono text-cyan-300 font-black">₱{numAmt.toFixed(2)}</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* ==========================================
          TAB 9: BROADCAST PUSH NOTIFICATIONS
         ========================================== */}
      {activeAdminTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Send className="w-4 h-4 text-pink-400" />
              <span>Send Global Push Notification</span>
            </h3>
            <form onSubmit={handleBroadcast} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Notification Title</label>
                <input
                  type="text"
                  placeholder="e.g. Weekend Bonus on GCash Cash-In"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">Message Content</label>
                <textarea
                  rows={3}
                  placeholder="Type announcement message..."
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Category</label>
                  <select
                    value={notifCategory}
                    onChange={(e) => setNotifCategory(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100"
                  >
                    <option value="promo">Promo</option>
                    <option value="service_update">Service Update</option>
                    <option value="system">System Alert</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Badge Tag</label>
                  <input
                    type="text"
                    value={notifBadge}
                    onChange={(e) => setNotifBadge(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-100"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={!notifTitle.trim() || !notifMsg.trim()}
                className="w-full py-3 bg-pink-600 hover:bg-pink-500 text-white font-extrabold rounded-xl transition cursor-pointer disabled:opacity-45"
              >
                Broadcast Push Alert
              </button>
            </form>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 space-y-3">
            <div className="text-xs font-black text-slate-400 uppercase tracking-wider">Live Alert Preview</div>
            <div className="bg-slate-950 border border-pink-500/30 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-white text-sm">
                  {notifTitle.trim() || 'Notification Title Preview'}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-pink-500/20 border border-pink-500/35 text-pink-300 text-[10px] font-black uppercase">
                  {notifBadge.trim() || 'PROMO'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {notifMsg.trim() || 'Your broadcast message body will appear here for all logged-in members.'}
              </p>
              <div className="text-[10px] text-slate-500 font-mono uppercase">Category: {notifCategory}</div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 10: AUDIT LOGS
         ========================================== */}
      {activeAdminTab === 'logs' && (() => {
        const filteredLogs = logs.filter((l) => {
          if (logTagFilter !== 'all' && (l.tag || 'SYSTEM') !== logTagFilter) return false;
          if (!logSearch.trim()) return true;
          const q = logSearch.toLowerCase();
          return (
            l.adminUsername.toLowerCase().includes(q) ||
            l.action.toLowerCase().includes(q) ||
            l.details.toLowerCase().includes(q) ||
            (l.targetUser || '').toLowerCase().includes(q)
          );
        });

        return (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <span>Admin Activity Audit Logs ({filteredLogs.length})</span>
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={logTagFilter}
                  onChange={(e) => setLogTagFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 cursor-pointer"
                >
                  <option value="all">All Tags</option>
                  <option value="WALLET_MOD">WALLET_MOD</option>
                  <option value="SYSTEM">SYSTEM</option>
                  <option value="PROMOTE">PROMOTE</option>
                  <option value="DEMOTE">DEMOTE</option>
                  <option value="DISCOUNT_CHANGE">DISCOUNT_CHANGE</option>
                  <option value="DELETE_USER">DELETE_USER</option>
                </select>
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter logs..."
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-8 pr-3 text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                No audit log entries match your filter.
              </div>
            ) : (
              <div className="space-y-2 max-h-[30rem] overflow-y-auto pr-1 font-mono text-xs tabular-nums">
                {filteredLogs.map((l) => (
                  <div
                    key={l.id}
                    className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-300">[@{l.adminUsername}]</span>
                        <span className="text-slate-200 font-semibold">{l.action}</span>
                        {l.tag && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300">
                            {l.tag}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px]">{new Date(l.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-300 font-sans text-xs">{l.details}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};

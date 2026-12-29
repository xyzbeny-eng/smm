import React, { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  SMMService,
  SMMOrder,
  Deposit,
  PushNotification,
  Ticket,
  AdminActivityLog,
  AnalyticsReport,
  ApiProvider,
  SiteConfig,
  SavedApiEndpoint,
  ServiceInsights,
} from './types';
import { LandingIntroView } from './components/LandingIntroView';
import { soundManager } from './utils/audio';

interface CustomThemeState {
  bgHex: string;
  cardBgHex: string;
  cardBorderHex: string;
  accentBorderHex: string;
  accentTextHex: string;
  gradientFromHex: string;
  gradientToHex: string;
  badgeBgHex: string;
  borderRadius: number;
  blurStrength: number;
  customCss: string;
  themeName: string;
}
import { SiteTheme, THEMES } from './utils/theme';
import { parseApiResponse } from './utils/apiHelper';
import { readCachedCatalog, writeCachedCatalog } from './utils/catalogCache';
import { Sparkles, Bell, Shield, X, ArrowLeft, LogIn, UserPlus } from 'lucide-react';

const Header = lazy(() =>
  import('./components/Header').then((m) => ({ default: m.Header }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const FloatingFooterNav = lazy(() =>
  import('./components/FloatingFooterNav').then((m) => ({ default: m.FloatingFooterNav }))
);
const ChibiAvatar = lazy(() =>
  import('./components/ChibiAvatars').then((m) => ({ default: m.ChibiAvatar }))
);
const NewOrderView = lazy(() =>
  import('./components/NewOrderView').then((m) => ({ default: m.NewOrderView }))
);
const MassOrderView = lazy(() =>
  import('./components/MassOrderView').then((m) => ({ default: m.MassOrderView }))
);
const OrdersView = lazy(() =>
  import('./components/OrdersView').then((m) => ({ default: m.OrdersView }))
);
const AddFundsView = lazy(() =>
  import('./components/AddFundsView').then((m) => ({ default: m.AddFundsView }))
);
const ServicesView = lazy(() =>
  import('./components/ServicesView').then((m) => ({ default: m.ServicesView }))
);
const ApiProviderView = lazy(() =>
  import('./components/ApiProviderView').then((m) => ({ default: m.ApiProviderView }))
);
const TicketsView = lazy(() =>
  import('./components/TicketsView').then((m) => ({ default: m.TicketsView }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const ChatWorldView = lazy(() =>
  import('./components/ChatWorldView').then((m) => ({ default: m.ChatWorldView }))
);
const AvatarEditorModal = lazy(() =>
  import('./components/AvatarEditorModal').then((m) => ({ default: m.AvatarEditorModal }))
);
const AvatarPreviewModal = lazy(() =>
  import('./components/AvatarPreviewModal').then((m) => ({ default: m.AvatarPreviewModal }))
);

export default function App() {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('chibi_session_token')
  );
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string>('new-order');
  const [preselectedServiceId, setPreselectedServiceId] = useState<number | null>(null);
  const [theme, setTheme] = useState<SiteTheme>(
    (localStorage.getItem('chibi_site_theme') as SiteTheme) || 'amethyst'
  );
  const [isAvatarEditorOpen, setIsAvatarEditorOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{
    username: string;
    avatarChibi?: string;
    role?: string;
    isOnline?: boolean;
  } | null>(null);

  const [customTheme, setCustomTheme] = useState<CustomThemeState>(() => {
    try {
      const saved = localStorage.getItem('chibi_site_custom_design_studio');
      if (saved) return JSON.parse(saved);
      const oldAiColors = localStorage.getItem('chibi_ai_custom_colors');
      if (oldAiColors) {
        const parsed = JSON.parse(oldAiColors);
        return {
          ...parsed,
          borderRadius: 16,
          blurStrength: 12,
          customCss: '',
        };
      }
    } catch (e) {
      console.error(e);
    }
    return {
      bgHex: '#070b19',
      cardBgHex: 'rgba(15, 23, 42, 0.95)',
      cardBorderHex: 'rgba(30, 41, 59, 0.95)',
      accentBorderHex: 'rgba(99, 102, 241, 0.3)',
      accentTextHex: '#818cf8',
      gradientFromHex: '#6366f1',
      gradientToHex: '#a855f7',
      badgeBgHex: 'rgba(99, 102, 241, 0.15)',
      borderRadius: 16,
      blurStrength: 12,
      customCss: '',
      themeName: 'Custom Aura Studio',
    };
  });

  const handleUpdateCustomTheme = (updated: Partial<CustomThemeState>) => {
    setCustomTheme((prev) => {
      const merged = { ...prev, ...updated };
      localStorage.setItem('chibi_site_custom_design_studio', JSON.stringify(merged));
      localStorage.setItem('chibi_ai_custom_colors', JSON.stringify(merged));
      return merged;
    });
  };

  const handleSelectTheme = (newTheme: SiteTheme) => {
    localStorage.setItem('chibi_site_theme', newTheme);
    setTheme(newTheme);
    const themeDisplayName = newTheme === 'ai_custom' ? customTheme.themeName : THEMES[newTheme].name;
    showToast(`Applied ${themeDisplayName} theme.`);
  };

  const currentTheme = THEMES[theme] || THEMES.amethyst;
  const activeColors = theme === 'ai_custom' ? {
    ...currentTheme,
    isLight: false,
    bgHex: customTheme.bgHex,
    cardBgHex: customTheme.cardBgHex,
    cardBorderHex: customTheme.cardBorderHex,
    accentBorderHex: customTheme.accentBorderHex,
    accentTextHex: customTheme.accentTextHex,
    gradientFromHex: customTheme.gradientFromHex,
    gradientToHex: customTheme.gradientToHex,
    badgeBgHex: customTheme.badgeBgHex,
    name: customTheme.themeName,
  } : {
    ...currentTheme,
    isLight: currentTheme.isLight || false,
    bgHex: currentTheme.bgHex || '#06040a',
    cardBgHex: currentTheme.cardBgHex || 'rgba(14, 8, 26, 0.92)',
    cardBorderHex: currentTheme.cardBorderHex || 'rgba(147, 51, 234, 0.28)',
    accentBorderHex: currentTheme.accentBorderHex || 'rgba(168, 85, 247, 0.45)',
    accentTextHex: currentTheme.accentTextHex || '#c084fc',
    gradientFromHex: currentTheme.gradientFromHex || '#9333ea',
    gradientToHex: currentTheme.gradientToHex || '#6366f1',
    badgeBgHex: currentTheme.badgeBgHex || 'rgba(147, 51, 234, 0.18)',
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', !activeColors.isLight);
  }, [activeColors.isLight]);

  // System Data (seeded immediately from session meta cache so refreshes paint zero-flicker)
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(() => {
    try {
      const cached = sessionStorage.getItem('chibi_boot_meta');
      return cached ? JSON.parse(cached).config || null : null;
    } catch {
      return null;
    }
  });
  const [services, setServices] = useState<SMMService[]>([]);
  const [serviceInsights, setServiceInsights] = useState<ServiceInsights | null>(() => {
    try {
      const cached = sessionStorage.getItem('chibi_boot_meta');
      return cached ? JSON.parse(cached).insights || null : null;
    } catch {
      return null;
    }
  });
  const [orders, setOrders] = useState<SMMOrder[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [notifications, setNotifications] = useState<PushNotification[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);

  // Admin Data
  const [adminAnalytics, setAdminAnalytics] = useState<AnalyticsReport | null>(null);
  const [adminLogs, setAdminLogs] = useState<AdminActivityLog[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [adminProviders, setAdminProviders] = useState<ApiProvider[]>([]);
  const [savedUrls, setSavedUrls] = useState<SavedApiEndpoint[]>([]);

  // UI Modals & Intro Gate
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [guestPreviewMode, setGuestPreviewMode] = useState<boolean>(false);
  const [authChecked, setAuthChecked] = useState<boolean>(
    () => !localStorage.getItem('chibi_session_token')
  );
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('chibi_read_notifs_guest');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const openAuthWithMode = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthInitialMode(mode);
    setIsAuthOpen(true);
  }, []);

  // Auto close notification push alert tray after 4 seconds
  useEffect(() => {
    if (isNotifOpen) {
      const timer = setTimeout(() => {
        setIsNotifOpen(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [isNotifOpen]);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMsg({ type, text });
    toastTimeoutRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2800);
  }, []);

  const tokenRef = useRef<string | null>(token);
  tokenRef.current = token;
  const rateLimitedUntilRef = useRef<number>(0);

  // Helper fetch with Authorization header and 429 cooldown tracking
  const authFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const activeToken = tokenRef.current;
    const headers = {
      'Content-Type': 'application/json',
      ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      ...options.headers,
    };
    const res = await fetch(url, { ...options, headers });
    if (res.status === 429) {
      rateLimitedUntilRef.current = Date.now() + 25_000;
    }
    return res;
  }, []);

  const safeJson = async <T = any>(res: Response): Promise<T | null> => {
    const parsed = await parseApiResponse<T>(res);
    return parsed.data || null;
  };

  const servicesLoadedRef = useRef<boolean>(false);
  const catalogVersionRef = useRef<number>(0);
  const bootstrapInFlightRef = useRef<Promise<void> | null>(null);

  // Unified Single-Request Bootstrap with IndexedDB catalogVersion delta skipping
  const loadData = useCallback(
    async (forceFullCatalog = false) => {
      if (!forceFullCatalog && Date.now() < rateLimitedUntilRef.current) {
        return;
      }
      if (bootstrapInFlightRef.current) {
        return bootstrapInFlightRef.current;
      }

      const task = (async () => {
        try {
          if (!forceFullCatalog && catalogVersionRef.current === 0) {
            const cached = await readCachedCatalog();
            if (cached && cached.services.length > 0) {
              setServices(cached.services);
              if (cached.insights) setServiceInsights(cached.insights);
              catalogVersionRef.current = cached.version;
              servicesLoadedRef.current = true;
            }
          }

          const params = new URLSearchParams();
          if (!forceFullCatalog && servicesLoadedRef.current) {
            params.set('skipServices', '1');
          }
          if (!forceFullCatalog && catalogVersionRef.current > 0) {
            params.set('catalogVersion', String(catalogVersionRef.current));
          }
          const qs = params.toString();
          const url = qs ? `/api/bootstrap?${qs}` : '/api/bootstrap';

          const res = await authFetch(url);
          const { ok, data } = await parseApiResponse<{
            config?: SiteConfig;
            services?: SMMService[];
            insights?: ServiceInsights;
            catalogVersion?: number;
            catalogUnchanged?: boolean;
            notifications?: PushNotification[];
            user?: User | null;
            authStatus?: 'authenticated' | 'guest' | 'invalid' | 'blocked';
            orders?: SMMOrder[];
            deposits?: Deposit[];
            tickets?: Ticket[];
          }>(res);

          if (!ok || !data) {
            return;
          }

          if (data.config) setSiteConfig(data.config);
          if (data.insights) setServiceInsights(data.insights);
          if (typeof data.catalogVersion === 'number' && data.catalogVersion > 0) {
            catalogVersionRef.current = data.catalogVersion;
          }
          if (Array.isArray(data.services)) {
            setServices(data.services);
            servicesLoadedRef.current = data.services.length > 0;
            void writeCachedCatalog({
              version: data.catalogVersion || catalogVersionRef.current || 1,
              services: data.services,
              insights: data.insights || null,
              savedAt: Date.now(),
            });
          }
          if (Array.isArray(data.notifications)) setNotifications(data.notifications);

          if (data.config || data.insights) {
            try {
              sessionStorage.setItem(
                'chibi_boot_meta',
                JSON.stringify({
                  config: data.config || null,
                  insights: data.insights || serviceInsights || null,
                })
              );
            } catch {
              // ignore storage quota errors
            }
          }

          if (tokenRef.current) {
            if (data.user) {
              setUser(data.user);
            } else if (data.authStatus === 'invalid' || data.authStatus === 'blocked') {
              localStorage.removeItem('chibi_session_token');
              tokenRef.current = null;
              setToken(null);
              setUser(null);
            }
          } else {
            setUser(null);
          }

          if (Array.isArray(data.orders)) setOrders(data.orders);
          if (Array.isArray(data.deposits)) setDeposits(data.deposits);
          if (Array.isArray(data.tickets)) setTickets(data.tickets);
        } catch (e) {
          console.error('Bootstrap loading error:', e);
        } finally {
          setAuthChecked(true);
          bootstrapInFlightRef.current = null;
        }
      })();

      bootstrapInFlightRef.current = task;
      return task;
    },
    [authFetch]
  );

  const userId = user?.id;
  const userRole = user?.role;
  const isLoadingAdminRef = useRef(false);
  const lastAdminFetchAtRef = useRef(0);
  const isPollingOrdersRef = useRef(false);
  const ordersRef = useRef<SMMOrder[]>(orders);
  ordersRef.current = orders;

  // Load Admin Data in a single compressed bootstrap request (instead of 5 parallel API calls)
  const loadAdminData = useCallback(async (force = true) => {
    if (!userId || userRole !== 'admin' || isLoadingAdminRef.current) return;
    if (Date.now() < rateLimitedUntilRef.current) return;
    if (!force && Date.now() - lastAdminFetchAtRef.current < 15_000) return;
    isLoadingAdminRef.current = true;
    lastAdminFetchAtRef.current = Date.now();
    try {
      const res = await authFetch('/api/admin/bootstrap');
      if (res.ok) {
        const data = await safeJson<{
          report?: AnalyticsReport;
          logs?: AdminActivityLog[];
          users?: User[];
          providers?: ApiProvider[];
          urls?: SavedApiEndpoint[];
          deposits?: Deposit[];
          orders?: SMMOrder[];
        }>(res);
        if (data?.report) setAdminAnalytics(data.report);
        if (Array.isArray(data?.logs)) setAdminLogs(data.logs);
        if (Array.isArray(data?.users)) setAdminUsers(data.users);
        if (Array.isArray(data?.providers)) setAdminProviders(data.providers);
        if (Array.isArray(data?.urls)) setSavedUrls(data.urls);
        if (Array.isArray(data?.deposits)) setDeposits(data.deposits);
        if (Array.isArray(data?.orders)) setOrders(data.orders);
      }
    } catch (e) {
      console.error('Admin fetch error:', e);
    } finally {
      isLoadingAdminRef.current = false;
    }
  }, [userId, userRole, authFetch]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (userRole === 'admin') {
      void loadAdminData(false);
    }
  }, [userId, userRole, loadAdminData]);

  useEffect(() => {
    if (userRole === 'admin' && (activeTab === 'admin' || activeTab === 'api' || activeTab === 'api-provider')) {
      void loadAdminData(false);
    }
  }, [activeTab, userRole, loadAdminData]);

  // Lightweight session heartbeat every 120s when logged in & tab visible
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Date.now() < rateLimitedUntilRef.current) return;
      authFetch('/api/auth/heartbeat', { method: 'POST' }).catch(() => {});
    }, 120_000);
    return () => clearInterval(interval);
  }, [token, authFetch]);

  // Adaptive, visibility-aware live orders polling (only polls when active orders exist or viewing orders tab)
  useEffect(() => {
    if (!token) return;
    const pollOrders = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Date.now() < rateLimitedUntilRef.current) return;
      if (isPollingOrdersRef.current) return;

      const hasActiveOrder = ordersRef.current.some(
        (o) => o.status === 'Pending' || o.status === 'Processing' || o.status === 'In Progress'
      );
      if (!hasActiveOrder && activeTab !== 'orders') return;

      isPollingOrdersRef.current = true;
      try {
        const ordRes = await authFetch('/api/orders');
        if (ordRes.ok) {
          const oData = await safeJson<{ orders: SMMOrder[] }>(ordRes);
          if (oData?.orders) {
            setOrders(oData.orders);
          }
        }
      } catch {
        // silent polling
      } finally {
        isPollingOrdersRef.current = false;
      }
    };

    const interval = setInterval(pollOrders, 45_000);
    return () => clearInterval(interval);
  }, [token, activeTab, authFetch]);

  // Single consolidated Admin polling loop every 60s while Admin/API view is visible (no duplicate bursts)
  useEffect(() => {
    if (!token || userRole !== 'admin') return;
    const interval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (Date.now() < rateLimitedUntilRef.current) return;
      if (activeTab !== 'admin' && activeTab !== 'api' && activeTab !== 'api-provider') return;
      await loadAdminData(false);
    }, 60_000);
    return () => clearInterval(interval);
  }, [token, userRole, activeTab, loadAdminData]);

  // Auth Handlers
  const handleLogin = async (username: string, pass: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: pass }),
      });
      const { ok, data, error } = await parseApiResponse<{ token?: string; user?: User; error?: string }>(res);
      if (ok && data?.token && data?.user) {
        localStorage.setItem('chibi_session_token', data.token);
        tokenRef.current = data.token;
        setToken(data.token);
        setUser(data.user);
        setGuestPreviewMode(false);
        setAuthChecked(true);
        setIsAuthOpen(false);
        showToast(`Welcome back, ${data.user.username}! ✨`);
        void loadData(false);
        return { success: true };
      }
      return { success: false, error: data?.error || error || 'Login failed' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Connection error' };
    }
  };

  const handleRegister = async (username: string, pass: string, avatarChibi?: string) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: pass, avatarChibi }),
      });
      const { ok, data, error } = await parseApiResponse<{ token?: string; user?: User; error?: string }>(res);
      if (ok && data?.token && data?.user) {
        localStorage.setItem('chibi_session_token', data.token);
        tokenRef.current = data.token;
        setToken(data.token);
        setUser(data.user);
        setGuestPreviewMode(false);
        setAuthChecked(true);
        setIsAuthOpen(false);
        showToast(`🎉 Account created! Welcome ${data.user.username}`);
        void loadData(false);
        return { success: true };
      }
      return { success: false, error: data?.error || error || 'Registration failed' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Connection error' };
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('chibi_session_token');
    tokenRef.current = null;
    setToken(null);
    setUser(null);
    setOrders([]);
    setDeposits([]);
    setTickets([]);
    setAdminAnalytics(null);
    setAdminLogs([]);
    setAdminUsers([]);
    setAdminProviders([]);
    setGuestPreviewMode(false);
    setAuthChecked(true);
    showToast('Logged out successfully.');
  };

  const handleSelectAvatar = async (avatarValue: string) => {
    try {
      const res = await authFetch('/api/auth/avatar', {
        method: 'POST',
        body: JSON.stringify({ avatarChibi: avatarValue }),
      });
      const { ok, data, error } = await parseApiResponse<{ user?: User; error?: string }>(res);
      if (ok && data?.user) {
        setUser(data.user);
        showToast('Avatar updated! ✨');
      } else {
        const msg = data?.error || error || 'Failed to update avatar';
        showToast(msg, 'error');
        throw new Error(msg);
      }
    } catch (e: any) {
      if (!e?.message?.includes('Invalid avatar')) {
        showToast(e?.message || 'Failed to update avatar', 'error');
      }
      throw e;
    }
  };

  // Place single order (returns actual created SMMOrder on success, null on failure)
  const handlePlaceOrder = async (serviceId: number, link: string, quantity: number): Promise<SMMOrder | null> => {
    if (!token) {
      setIsAuthOpen(true);
      return null;
    }
    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ serviceId, link, quantity }),
      });
      const { ok, data, error } = await parseApiResponse<{ order?: SMMOrder; user?: User; error?: string }>(res);
      if (ok && data?.order && data?.user) {
        showToast(`Order #${data.order.id} placed (${data.order.status}).`);
        setUser(data.user);
        loadData(false);
        return data.order;
      } else {
        showToast(data?.error || error || 'Failed to place order', 'error');
        return null;
      }
    } catch (err: any) {
      showToast(err.message || 'Error processing order', 'error');
      return null;
    }
  };

  // Place mass bulk order
  const handlePlaceMassOrders = async (
    items: { serviceId: number; link: string; quantity: number }[]
  ) => {
    if (!token) {
      setIsAuthOpen(true);
      return false;
    }
    try {
      const res = await authFetch('/api/orders/mass', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      const { ok, data, error } = await parseApiResponse<{ totalCharge: number; user?: User; error?: string }>(res);
      if (ok && data?.user) {
        showToast(`🎉 Bulk orders submitted! Total charge: ₱${(data.totalCharge || 0).toFixed(2)}`);
        setUser(data.user);
        loadData(false);
        return true;
      } else {
        showToast(data?.error || error || 'Failed bulk submission', 'error');
        return false;
      }
    } catch (err: any) {
      showToast(err.message || 'Error executing mass order', 'error');
      return false;
    }
  };

  // Verify target username exists
  const handleVerifyUsername = async (username: string) => {
    try {
      const res = await authFetch(`/api/users/verify?username=${encodeURIComponent(username.trim())}`);
      const { ok, data, error } = await parseApiResponse<{
        exists?: boolean;
        user?: { id: string; username: string; avatarChibi?: string };
        error?: string;
      }>(res);
      if (ok && data?.exists && data.user) {
        return { exists: true, user: data.user };
      }
      return { exists: false, error: data?.error || error || `Account "@${username}" not found.` };
    } catch (err: any) {
      return { exists: false, error: err.message || 'Verification failed' };
    }
  };

  // Deposit funds
  const handleCreateDeposit = async (
    amount: number,
    paymentMethod: Deposit['method'],
    referenceNumber: string,
    targetUsername?: string
  ) => {
    if (!token) {
      setIsAuthOpen(true);
      return false;
    }
    try {
      const res = await authFetch('/api/deposits', {
        method: 'POST',
        body: JSON.stringify({
          amount,
          paymentMethod,
          referenceNumber,
          targetUsername: targetUsername?.trim() || undefined,
        }),
      });
      const { ok, data, error } = await parseApiResponse<{
        deposit?: Deposit;
        user?: User;
        message?: string;
        error?: string;
      }>(res);
      if (ok && data?.user) {
        showToast(data.message || `Payment request submitted! Ref #${referenceNumber}`);
        setUser(data.user);
        loadData(false);
        return data.deposit || true;
      } else {
        showToast(data?.error || error || 'Deposit failed', 'error');
        return false;
      }
    } catch (err: any) {
      showToast(err.message || 'Deposit error', 'error');
      return false;
    }
  };

  // Order Actions
  const handleRefillOrder = async (orderId: string): Promise<boolean> => {
    try {
      const res = await authFetch(`/api/orders/${orderId}/refill`, {
        method: 'POST',
      });
      const data = await safeJson(res);
      if (res.ok) {
        showToast(`Refill request for Order #${orderId} sent! ⚡`);
        loadData(false);
        return true;
      } else {
        showToast(data?.error || 'Failed to submit refill', 'error');
        return false;
      }
    } catch {
      showToast('Network error during refill request', 'error');
      return false;
    }
  };

  const handleCancelOrder = async (orderId: string): Promise<boolean> => {
    try {
      const res = await authFetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
      });
      const data = await safeJson(res);
      if (res.ok) {
        showToast(`Order #${orderId} canceled and refunded! 🌸`);
        if (data?.user) {
          setUser(data.user);
        }
        loadData(false);
        return true;
      } else {
        showToast(data?.error || 'Failed to cancel order', 'error');
        return false;
      }
    } catch {
      showToast('Network error during order cancellation', 'error');
      return false;
    }
  };

  const handleRefreshOrders = async (): Promise<void> => {
    try {
      const res = await authFetch('/api/orders/sync', { method: 'POST' });
      if (res.ok) {
        const oData = await safeJson<{ orders: SMMOrder[]; user?: User }>(res);
        if (oData?.orders) {
          setOrders(oData.orders);
        }
        if (oData?.user) {
          setUser(oData.user);
        }
      } else {
        throw new Error('Failed response from server');
      }
    } catch (e: any) {
      console.error(e);
      throw e;
    }
  };

  const handleTrackOrder = async (orderId: string) => {
    const res = await authFetch(`/api/orders/${orderId}/track`);
    const data = await safeJson<any>(res);
    if (!res.ok || !data?.order) {
      throw new Error(data?.error || 'Unable to fetch order live timeline');
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    return data;
  };

  // Tickets
  const handleCreateTicket = async (
    subject: string,
    category: Ticket['category'],
    message: string,
    orderId?: string
  ) => {
    if (!token) {
      setIsAuthOpen(true);
      return false;
    }
    try {
      const res = await authFetch('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, category, message, orderId }),
      });
      const { ok, data, error } = await parseApiResponse<{ error?: string }>(res);
      if (ok) {
        showToast('Ticket created! Support team will respond shortly.');
        loadData(false);
        return true;
      } else {
        showToast(data?.error || error || 'Failed to open ticket', 'error');
        return false;
      }
    } catch (err: any) {
      showToast(err.message || 'Ticket error', 'error');
      return false;
    }
  };

  const handleReplyTicket = async (ticketId: string, message: string) => {
    try {
      const res = await authFetch(`/api/tickets/${ticketId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      if (res.ok) {
        showToast('Reply sent!');
        loadData(false);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // API Key Regenerate
  const handleRegenerateKey = async (): Promise<string> => {
    try {
      const res = await authFetch('/api/regen-key', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.apiKey) {
        setUser((prev) => (prev ? { ...prev, apiKey: data.apiKey } : prev));
        showToast('New API key generated!');
        return data.apiKey;
      }
    } catch (err: any) {
      showToast('Key generation failed', 'error');
    }
    return '';
  };

  // Admin Actions
  const handleAdminAdjustBalance = async (userId: string, amount: number) => {
    try {
      const res = await authFetch('/api/admin/users/adjust-balance', {
        method: 'POST',
        body: JSON.stringify({ userId, amount }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast('Member balance adjusted!');
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Failed to adjust balance', 'error');
    } catch {
      showToast('Failed to adjust balance', 'error');
    }
    return false;
  };

  const handleAdminToggleBlock = async (userId: string, isBlocked: boolean) => {
    try {
      const res = await authFetch('/api/admin/users/block', {
        method: 'POST',
        body: JSON.stringify({ userId, isBlocked }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(isBlocked ? 'User blocked' : 'User unblocked');
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Block update failed', 'error');
    } catch {
      showToast('Block error', 'error');
    }
    return false;
  };

  const handleAdminAddProvider = async (
    name: string,
    apiUrl: string,
    apiKey: string,
    marginPercent: number
  ) => {
    try {
      const res = await authFetch('/api/admin/providers', {
        method: 'POST',
        body: JSON.stringify({ name, apiUrl, apiKey, marginPercent }),
      });
      if (res.ok) {
        showToast('API Provider added!');
        loadAdminData();
        return true;
      }
    } catch (e) {
      showToast('Provider creation error', 'error');
    }
    return false;
  };

  const handleAdminSaveAndSyncProvider = async (params: {
    providerId?: string;
    name: string;
    apiUrl: string;
    apiKey: string;
    marginPercent: number;
    replaceExistingServices?: boolean;
  }) => {
    try {
      const res = await authFetch('/api/admin/providers/save-and-sync', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await safeJson<any>(res);
      if (res.ok && data?.success) {
        showToast(data.message || `Connected! Synced ${data.syncedCount || 0} real services!`);
        if (data.services && Array.isArray(data.services)) {
          setServices(data.services);
        }
        await loadData();
        await loadAdminData();
        return {
          success: true,
          balance: data.balance,
          currency: data.currency,
          syncedCount: data.syncedCount,
        };
      } else {
        const errorMsg = data?.error || `Failed to connect (HTTP ${res.status})`;
        showToast(errorMsg, 'error');
        return { success: false, error: errorMsg };
      }
    } catch (e: any) {
      showToast(e.message || 'Network error connecting to API', 'error');
      return { success: false, error: e.message };
    }
  };

  const handleAdminDeleteProvider = async (providerId: string) => {
    try {
      const res = await authFetch(`/api/admin/providers/${providerId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Provider removed');
        loadAdminData();
        return true;
      }
    } catch (e) {
      showToast('Delete error', 'error');
    }
    return false;
  };

  const handleAdminSyncProvider = async (providerId: string) => {
    try {
      const res = await authFetch('/api/admin/providers/sync', {
        method: 'POST',
        body: JSON.stringify({ providerId }),
      });
      const data = await safeJson<any>(res);
      if (res.ok && data?.success) {
        showToast(data.message || `Synced ${data.syncedCount} services from provider!`);
        if (data.services && Array.isArray(data.services)) {
          setServices(data.services);
        }
        await loadData();
        await loadAdminData();
        return true;
      } else {
        showToast(data?.error || 'Sync error', 'error');
      }
    } catch (e) {
      showToast('Sync error', 'error');
    }
    return false;
  };

  const handleAddSavedUrl = async (url: string, name?: string, key?: string) => {
    try {
      const res = await authFetch('/api/admin/saved-urls', {
        method: 'POST',
        body: JSON.stringify({ url, name, key }),
      });
      if (res.ok) {
        showToast('API URL saved!');
        loadAdminData();
        return true;
      }
    } catch (e) {
      showToast('Failed to save URL', 'error');
    }
    return false;
  };

  const handleDeleteSavedUrl = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/saved-urls/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Saved URL removed');
        loadAdminData();
        return true;
      }
    } catch (e) {
      showToast('Failed to delete URL', 'error');
    }
    return false;
  };

  const handleAdminUpdateOrderStatus = async (orderId: string, status: any) => {
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(`Order #${orderId} set to ${status}`);
        loadData(false);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Order update failed', 'error');
    } catch {
      showToast('Order update failed', 'error');
    }
    return false;
  };

  const handleAdminSyncOrders = async () => {
    try {
      const res = await authFetch('/api/orders/sync', { method: 'POST' });
      const data = await safeJson<{ success?: boolean; updatedCount?: number; orders?: SMMOrder[]; user?: User; error?: string }>(res);
      if (res.ok && data?.success) {
        if (Array.isArray(data.orders)) setOrders(data.orders);
        if (data.user) setUser(data.user);
        showToast(`Synced active orders (${data.updatedCount || 0} updated)`);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Order sync failed', 'error');
    } catch {
      showToast('Order sync failed', 'error');
    }
    return false;
  };

  const handleAdminSyncAllBalances = async () => {
    try {
      const res = await authFetch('/api/admin/sync-balance', { method: 'POST' });
      const data = await safeJson<{ success?: boolean; providers?: { id: string; name: string; balance: string; currency: string }[]; error?: string }>(res);
      if (res.ok && data?.success) {
        showToast('Provider balances refreshed!');
        loadAdminData();
        return { success: true, providers: data.providers || [] };
      }
      const errMsg = data?.error || 'Failed to sync provider balances';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    } catch (e: any) {
      const errMsg = e?.message || 'Network error syncing provider balances';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const handleAdminTestProvider = async (params: { providerId?: string; apiUrl: string; apiKey: string }) => {
    try {
      const res = await authFetch('/api/admin/providers/test', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await safeJson<{ success?: boolean; balance?: string; currency?: string; message?: string; error?: string }>(res);
      if (res.ok && data?.success) {
        showToast(data.message || 'Provider API key verified!');
        return { success: true, balance: data.balance, currency: data.currency, message: data.message };
      }
      const errMsg = data?.error || 'Provider verification failed';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    } catch (e: any) {
      const errMsg = e?.message || 'Provider verification failed';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const handleAdminBroadcastNotif = async (
    title: string,
    message: string,
    category: string,
    badgeText?: string
  ) => {
    try {
      const res = await authFetch('/api/admin/broadcast-notification', {
        method: 'POST',
        body: JSON.stringify({ title, message, category, badgeText }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast('Push alert broadcasted to all members!');
        loadData(false);
        return true;
      }
      showToast(data?.error || 'Broadcast failed', 'error');
    } catch {
      showToast('Broadcast failed', 'error');
    }
    return false;
  };

  const handleAdminAddService = async (sData: Partial<SMMService>) => {
    try {
      const res = await authFetch('/api/admin/services', {
        method: 'POST',
        body: JSON.stringify(sData),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast('Custom SMM service created!');
        loadData();
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Service creation failed', 'error');
    } catch {
      showToast('Service creation failed', 'error');
    }
    return false;
  };

  const handleAdminUpdateService = async (serviceId: number, updates: Partial<SMMService>) => {
    try {
      const res = await authFetch(`/api/admin/services/${serviceId}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(`Service #${serviceId} updated!`);
        loadData(false);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Service update failed', 'error');
    } catch {
      showToast('Service update failed', 'error');
    }
    return false;
  };

  const handleAdminUpdateSiteConfig = async (newConfig: Partial<SiteConfig>) => {
    try {
      const res = await authFetch('/api/admin/site-config', {
        method: 'POST',
        body: JSON.stringify(newConfig),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast('Super Admin Site Config updated!');
        loadData(false);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Config update failed', 'error');
    } catch {
      showToast('Config update failed', 'error');
    }
    return false;
  };

  const handleAdminDeleteService = async (serviceId: number) => {
    try {
      const res = await authFetch(`/api/admin/services/${serviceId}`, {
        method: 'DELETE',
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(`Service #${serviceId} deleted!`);
        loadData();
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Delete service failed', 'error');
    } catch {
      showToast('Delete service failed', 'error');
    }
    return false;
  };

  const handleAdminChangeUserRole = async (userId: string, role: 'user' | 'admin') => {
    try {
      const res = await authFetch('/api/admin/users/role', {
        method: 'POST',
        body: JSON.stringify({ userId, role }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(`User role updated to ${role.toUpperCase()}!`);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Role update failed', 'error');
    } catch {
      showToast('Role update failed', 'error');
    }
    return false;
  };

  const handleAdminCreateAdmin = async (username: string, password: string) => {
    try {
      const res = await authFetch('/api/admin/users/create-admin', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      const data = await safeJson<{ user?: User; error?: string }>(res);
      if (res.ok && data?.user) {
        showToast(`Staff Admin @${data.user.username} created/promoted!`);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Failed to create staff admin', 'error');
    } catch {
      showToast('Failed to create staff admin', 'error');
    }
    return false;
  };

  const handleAdminUpdateUserDiscount = async (userId: string, discountPercent: number) => {
    try {
      const res = await authFetch('/api/admin/users/discount', {
        method: 'POST',
        body: JSON.stringify({ userId, discountPercent }),
      });
      const data = await safeJson<{ error?: string }>(res);
      if (res.ok) {
        showToast(`Discount updated to ${discountPercent}%!`);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Discount update failed', 'error');
    } catch {
      showToast('Discount update failed', 'error');
    }
    return false;
  };

  const handleAdminSetGlobalDiscount = async (rate: number) => {
    try {
      const res = await authFetch('/api/admin/discount', {
        method: 'POST',
        body: JSON.stringify({ rate }),
      });
      const data = await safeJson<{ rate?: number; error?: string }>(res);
      if (res.ok) {
        showToast(`Global Admin Wholesale Discount set to ${data?.rate ?? rate}%!`);
        loadData(false);
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Global discount update failed', 'error');
    } catch {
      showToast('Global discount update failed', 'error');
    }
    return false;
  };

  const handleAdminBulkUpdatePrices = async (multiplier: number) => {
    try {
      const res = await authFetch('/api/admin/services/bulk-price', {
        method: 'POST',
        body: JSON.stringify({ multiplier }),
      });
      const data = await safeJson<{ count?: number; error?: string }>(res);
      if (res.ok) {
        showToast(`Updated ${data?.count || 0} service prices by ${multiplier}x!`);
        loadData();
        loadAdminData();
        return true;
      }
      showToast(data?.error || 'Bulk price update failed', 'error');
    } catch {
      showToast('Bulk price update failed', 'error');
    }
    return false;
  };

  const handleAdminApproveDeposit = async (depositId: string, verifiedAmount?: number) => {
    try {
      const res = await authFetch(`/api/admin/deposits/${depositId}/approve`, {
        method: 'POST',
        body: JSON.stringify(
          verifiedAmount !== undefined ? { amount: verifiedAmount } : {}
        ),
      });
      const data = await safeJson<{ message?: string; error?: string }>(res);
      if (res.ok) {
        showToast(data?.message || `Deposit #${depositId} approved and credited!`);
        loadData(false);
        loadAdminData();
        return true;
      } else {
        showToast(data?.error || 'Failed to approve deposit', 'error');
        return false;
      }
    } catch {
      showToast('Error approving deposit', 'error');
      return false;
    }
  };

  const handleAdminDirectCreditDeposit = async (params: {
    username: string;
    amount: number;
    method: 'gcash' | 'paymaya';
    referenceNo?: string;
  }) => {
    try {
      const res = await authFetch('/api/admin/deposits/direct-credit', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await safeJson<{ message?: string; error?: string }>(res);
      if (res.ok) {
        showToast(data?.message || `Verified @${params.username} & credited ₱${params.amount.toFixed(2)}`);
        loadData(false);
        loadAdminData();
        return true;
      } else {
        showToast(data?.error || 'Failed to verify and credit deposit', 'error');
        return false;
      }
    } catch {
      showToast('Error crediting deposit', 'error');
      return false;
    }
  };

  const handleAdminRejectDeposit = async (depositId: string) => {
    try {
      const res = await authFetch(`/api/admin/deposits/${depositId}/reject`, {
        method: 'POST',
      });
      const data = await safeJson<{ message?: string; error?: string }>(res);
      if (res.ok) {
        showToast(data?.message || `Deposit #${depositId} marked as Rejected`);
        loadData(false);
        loadAdminData();
        return true;
      } else {
        showToast(data?.error || 'Failed to reject deposit', 'error');
        return false;
      }
    } catch {
      showToast('Error rejecting deposit', 'error');
      return false;
    }
  };

  const handleAdminDeleteUser = async (userId: string) => {
    try {
      const res = await authFetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });
      const data = await safeJson<{ success?: boolean; deletedUsername?: string; error?: string }>(res);
      if (res.ok && data?.success) {
        showToast(`User @${data.deletedUsername || userId} deleted permanently. 🗑️`);
        loadAdminData();
        return true;
      } else {
        showToast(data?.error || 'Failed to delete user', 'error');
        return false;
      }
    } catch {
      showToast('Error deleting user', 'error');
      return false;
    }
  };

  const selectServiceForNewOrder = (sId: number) => {
    setPreselectedServiceId(sId);
    setActiveTab('new-order');
  };

  const notifStorageKey = `chibi_read_notifs_${user?.id || 'guest'}`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(notifStorageKey);
      setReadNotifIds(saved ? JSON.parse(saved) : []);
    } catch {
      setReadNotifIds([]);
    }
  }, [notifStorageKey]);

  const mergedNotifications = useMemo(
    () =>
      (notifications || []).map((n) => ({
        ...n,
        isRead: Boolean(n.isRead || readNotifIds.includes(n.id)),
      })),
    [notifications, readNotifIds]
  );

  const unreadNotifsCount = mergedNotifications.filter((n) => !n.isRead).length;

  const markNotificationsAsRead = useCallback(
    async (ids?: string[]) => {
      const targetIds =
        ids && ids.length > 0 ? ids : (notifications || []).map((n) => n.id);
      if (targetIds.length === 0) return;

      setReadNotifIds((prev) => {
        const merged = Array.from(new Set([...prev, ...targetIds]));
        try {
          localStorage.setItem(notifStorageKey, JSON.stringify(merged));
        } catch {
          // ignore storage quota errors
        }
        return merged;
      });

      setNotifications((prev) =>
        (prev || []).map((n) =>
          targetIds.includes(n.id) ? { ...n, isRead: true } : n
        )
      );

      if (tokenRef.current) {
        try {
          const res = await authFetch('/api/notifications/mark-read', {
            method: 'POST',
            body: JSON.stringify({ ids: targetIds }),
          });
          if (res.ok) {
            const data = await safeJson<{ notifications?: PushNotification[] }>(res);
            if (Array.isArray(data?.notifications)) {
              setNotifications(data.notifications);
            }
          }
        } catch {
          // local state already updated
        }
      }
    },
    [notifications, notifStorageKey, authFetch]
  );

  const handleToggleNotifTray = useCallback(() => {
    setIsNotifOpen((wasOpen) => {
      const nextOpen = !wasOpen;
      if (nextOpen) {
        void markNotificationsAsRead();
      }
      return nextOpen;
    });
  }, [markNotificationsAsRead]);

  const isSuperAdmin = Boolean(user && ['anon', 'owner'].includes(user.username.toLowerCase()));
  const isAdmin = Boolean(user && (user.role === 'admin' || isSuperAdmin));

  return (
    <div className={`min-h-screen w-full max-w-full overflow-x-hidden ${currentTheme.bg} text-slate-100 font-sans ${currentTheme.selection} pb-28 sm:pb-24 relative transition-colors duration-500`}>
      <style dangerouslySetInnerHTML={{ __html: `
        /* Dynamic Hex Overrides injected dynamically by AI Aura Designer */
        body, .bg-slate-950, .bg-\\[\\#0b0c15\\], .bg-\\[\\#05070f\\], .bg-\\[\\#0c0b08\\], .bg-\\[\\#060a08\\], .bg-\\[\\#0a0712\\], .bg-black {
          background-color: ${activeColors.bgHex} !important;
        }
        
        /* Card Background */
        .bg-slate-900, 
        .bg-slate-900\\/80, 
        .bg-slate-900\\/60, 
        .bg-slate-900\\/95, 
        .bg-slate-900\\/90, 
        .bg-slate-900\\/50,
        .bg-slate-800,
        .bg-slate-800\\/60,
        .bg-slate-800\\/70,
        .bg-slate-800\\/80,
        .bg-slate-800\\/90,
        .bg-slate-800\\/95,
        .bg-\\[\\#1e293b\\],
        .bg-\\[\\#14120e\\]\\/90,
        .bg-\\[\\#0c1411\\]\\/90,
        .bg-\\[\\#110d21\\]\\/90,
        .bg-\\[\\#090d1a\\]\\/90,
        .bg-slate-950\\/40 {
          background-color: ${activeColors.cardBgHex} !important;
        }
        
        /* Card Borders */
        .border-slate-800,
        .border-slate-800\\/80,
        .border-slate-800\\/60,
        .border-slate-700,
        .border-slate-700\\/50,
        .border-slate-900,
        .border-slate-950 {
          border-color: ${activeColors.cardBorderHex} !important;
        }
        
        /* Accent Border Highlights */
        .border-pink-500\\/30,
        .border-pink-500\\/40,
        .border-pink-500\\/20,
        .border-pink-500\\/10,
        .border-pink-500,
        .border-cyan-500\\/30,
        .border-amber-500\\/30,
        .border-emerald-500\\/30,
        .border-purple-500\\/30 {
          border-color: ${activeColors.accentBorderHex} !important;
        }
        
        /* Accent Text Colors */
        .text-pink-500,
        .text-pink-400,
        .text-pink-300,
        .text-cyan-400,
        .text-amber-400,
        .text-emerald-400,
        .text-purple-400 {
          color: ${activeColors.accentTextHex} !important;
        }
        
        /* Hover Border Color */
        .hover\\:border-pink-500:hover {
          border-color: ${activeColors.accentTextHex} !important;
        }
        
        /* Inputs & Textareas Focus Highlights */
        .focus\\:border-pink-500:focus,
        .focus\\:border-pink-400:focus,
        .focus\\:border-cyan-400:focus,
        .focus\\:border-amber-400:focus {
          border-color: ${activeColors.accentTextHex} !important;
          box-shadow: 0 0 0 2px ${activeColors.accentBorderHex} !important;
        }
        
        /* Gradients starting color */
        .from-pink-500,
        .from-cyan-500,
        .from-amber-500,
        .from-emerald-500,
        .from-purple-600 {
          --tw-gradient-from: ${activeColors.gradientFromHex} !important;
          --tw-gradient-to: ${activeColors.gradientToHex} !important;
          --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to) !important;
        }
        
        /* Gradients ending color */
        .to-purple-600,
        .to-purple-500,
        .to-fuchsia-500,
        .to-yellow-600,
        .to-teal-600,
        .to-indigo-600 {
          --tw-gradient-to: ${activeColors.gradientToHex} !important;
        }
        
        /* Accent Badges background and text */
        .bg-pink-500\\/20,
        .bg-pink-500\\/10,
        .bg-pink-500\\/5,
        .bg-cyan-500\\/20,
        .bg-amber-500\\/20,
        .bg-emerald-500\\/20,
        .bg-purple-500\\/20 {
          background-color: ${activeColors.badgeBgHex} !important;
          color: ${activeColors.accentTextHex} !important;
          border-color: ${activeColors.accentBorderHex} !important;
        }
        
        /* Hover background overrides */
        .hover\\:bg-pink-600:hover,
        .hover\\:from-pink-400:hover {
          background-color: ${activeColors.gradientFromHex} !important;
          opacity: 0.95 !important;
        }

        /* Dynamic Layout & Glassmorphism Controls */
        :root {
          --glass-blur: ${Math.max(12, Math.min(24, customTheme.blurStrength || 18))}px;
        }

        .rounded-2xl, .rounded-3xl {
          border-radius: ${customTheme.borderRadius || 16}px !important;
        }
        
        .backdrop-blur-xl, .backdrop-blur-md, .backdrop-blur-2xl {
          backdrop-filter: blur(${Math.max(10, Math.min(24, customTheme.blurStrength || 16))}px) saturate(165%) !important;
          -webkit-backdrop-filter: blur(${Math.max(10, Math.min(24, customTheme.blurStrength || 16))}px) saturate(165%) !important;
        }

        ${activeColors.isLight ? `
        /* Light Pink High-Contrast Typography & Accessibility */
        body, .min-h-screen {
          color: #1e1b4b !important;
        }
        
        h1, h2, h3, h4, h5, h6,
        .text-slate-100,
        .text-slate-200 {
          color: #0f172a !important;
        }
        
        .text-slate-300 {
          color: #1e293b !important;
        }
        
        .text-slate-400 {
          color: #475569 !important;
        }
        
        .text-slate-500 {
          color: #64748b !important;
        }

        .text-white {
          color: #020617 !important;
        }
        
        /* Retain crisp white text on buttons, active badges, and colorful gradient backgrounds */
        button.bg-gradient-to-r,
        button.bg-pink-500,
        button.bg-pink-600,
        button.bg-rose-500,
        button.bg-rose-600,
        button.bg-emerald-500,
        button.bg-purple-600,
        button.bg-slate-950,
        button[type="submit"],
        .bg-pink-500,
        .bg-pink-500 *,
        .bg-pink-600,
        .bg-pink-600 *,
        .bg-rose-500,
        .bg-rose-500 *,
        .bg-emerald-500,
        .bg-emerald-500 *,
        .text-white-force,
        .text-white-force * {
          color: #ffffff !important;
        }

        /* Inputs and Select boxes */
        input:not([type="checkbox"]):not([type="radio"]), select, textarea {
          background-color: #ffffff !important;
          color: #0f172a !important;
          border-color: rgba(244, 114, 182, 0.45) !important;
        }
        input::placeholder, textarea::placeholder {
          color: #94a3b8 !important;
        }

        /* Floating Nav & Modals */
        nav.bg-slate-900\\/90,
        nav.bg-slate-950\\/90,
        nav.bg-slate-900\\/95,
        nav.bg-slate-950\\/95 {
          background-color: rgba(255, 255, 255, 0.95) !important;
          border-color: rgba(244, 114, 182, 0.5) !important;
          box-shadow: 0 12px 36px -4px rgba(244, 114, 182, 0.3) !important;
        }

        /* Soft luminous glow for card depth */
        .bg-slate-900, 
        .bg-slate-900\\/80, 
        .bg-slate-900\\/90, 
        .bg-slate-900\\/95, 
        .bg-slate-800,
        .bg-slate-800\\/60 {
          box-shadow: 0 6px 24px -3px rgba(244, 114, 182, 0.18), 0 2px 8px -2px rgba(0, 0, 0, 0.04) !important;
        }

        /* Modal backdrop overlay */
        .bg-slate-950\\/80,
        .bg-slate-950\\/85,
        .bg-slate-950\\/90 {
          background-color: rgba(255, 240, 246, 0.8) !important;
        }
        ` : ''}

        /* Live Injected Custom CSS from Design Studio */
        ${customTheme.customCss || ''}
      ` }} />
      {/* Ambient Royal Amethyst Neon Glow & Floating Anime Elements */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div
          className="absolute top-[-14%] left-[-10%] w-[56vw] h-[56vw] rounded-full opacity-70"
          style={{
            background: activeColors.isLight
              ? 'radial-gradient(circle, rgba(244,114,182,0.34) 0%, rgba(192,132,252,0.16) 45%, transparent 74%)'
              : 'radial-gradient(circle, rgba(147,51,234,0.44) 0%, rgba(126,34,206,0.16) 44%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[22%] right-[-10%] w-[50vw] h-[50vw] rounded-full opacity-65"
          style={{
            background: activeColors.isLight
              ? 'radial-gradient(circle, rgba(192,132,252,0.28) 0%, rgba(251,113,133,0.12) 45%, transparent 74%)'
              : 'radial-gradient(circle, rgba(6,182,212,0.32) 0%, rgba(56,189,248,0.12) 44%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[52%] left-[24%] w-[44vw] h-[44vw] rounded-full opacity-45"
          style={{
            background: activeColors.isLight
              ? 'radial-gradient(circle, rgba(249,168,212,0.26) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(99,102,241,0.26) 0%, rgba(168,85,247,0.08) 46%, transparent 72%)',
          }}
        />
        <div
          className="absolute bottom-[-14%] left-[12%] w-[50vw] h-[50vw] rounded-full opacity-60"
          style={{
            background: activeColors.isLight
              ? 'radial-gradient(circle, rgba(244,63,94,0.22) 0%, transparent 72%)'
              : 'radial-gradient(circle, rgba(217,70,239,0.3) 0%, rgba(168,85,247,0.1) 44%, transparent 72%)',
          }}
        />
        {!activeColors.isLight && <div className="absolute inset-0 glass-mesh-grid" />}

        {!activeColors.isLight && (
          <>
            <svg viewBox="0 0 48 48" className="hidden md:block absolute top-28 right-[7%] w-10 h-10 text-purple-400/65 butterfly-float drop-shadow-[0_0_14px_rgba(168,85,247,0.85)]" aria-hidden="true">
              <g className="butterfly-wing" fill="currentColor">
                <path d="M24 23C19 13 8 8 6 16c-1.5 6 5 10 14 9-7 3-10 10-4 14 4 2.5 8-3 8-12 0 9 4 14.5 8 12 6-4 3-11-4-14 9 1 15.5-3 14-9-2-8-13-3-18 7z" />
              </g>
            </svg>
            <svg viewBox="0 0 48 48" className="hidden md:block absolute top-[55%] right-[14%] w-7 h-7 text-cyan-400/50 butterfly-float drop-shadow-[0_0_12px_rgba(34,211,238,0.7)]" style={{ animationDelay: '1.3s' }} aria-hidden="true">
              <g className="butterfly-wing" fill="currentColor">
                <path d="M24 23C19 13 8 8 6 16c-1.5 6 5 10 14 9-7 3-10 10-4 14 4 2.5 8-3 8-12 0 9 4 14.5 8 12 6-4 3-11-4-14 9 1 15.5-3 14-9-2-8-13-3-18 7z" />
              </g>
            </svg>
            <svg viewBox="0 0 48 48" className="hidden md:block absolute bottom-32 left-[5%] w-8 h-8 text-fuchsia-400/50 butterfly-float drop-shadow-[0_0_12px_rgba(217,70,239,0.7)]" style={{ animationDelay: '2.4s' }} aria-hidden="true">
              <g className="butterfly-wing" fill="currentColor">
                <path d="M24 23C19 13 8 8 6 16c-1.5 6 5 10 14 9-7 3-10 10-4 14 4 2.5 8-3 8-12 0 9 4 14.5 8 12 6-4 3-11-4-14 9 1 15.5-3 14-9-2-8-13-3-18 7z" />
              </g>
            </svg>

            {/* Drifting Neon Anime Cyber-Petals / Energy Sparks */}
            <div className="hidden sm:block absolute bottom-24 left-[18%] w-2 h-2 rotate-45 rounded-xs bg-purple-400/75 anime-spark drop-shadow-[0_0_8px_rgba(192,132,252,0.9)]" style={{ animationDelay: '0s' }} />
            <div className="hidden sm:block absolute bottom-36 left-[42%] w-1.5 h-1.5 rotate-45 rounded-xs bg-cyan-300/75 anime-spark drop-shadow-[0_0_8px_rgba(34,211,238,0.9)]" style={{ animationDelay: '2.1s' }} />
            <div className="hidden sm:block absolute bottom-20 right-[26%] w-2 h-2 rotate-45 rounded-xs bg-fuchsia-400/70 anime-spark drop-shadow-[0_0_8px_rgba(232,121,249,0.9)]" style={{ animationDelay: '3.7s' }} />
            <div className="hidden sm:block absolute top-[45%] left-[12%] w-1.5 h-1.5 rotate-45 rounded-xs bg-violet-300/70 anime-spark drop-shadow-[0_0_8px_rgba(167,139,250,0.9)]" style={{ animationDelay: '4.9s' }} />
          </>
        )}
      </div>
      {/* Toast Notification Container */}
      {toastMsg && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 animate-in slide-in-from-bottom-5 duration-300">
          <div
            className={`px-4 py-3 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-xs font-bold ${
              activeColors.isLight ? 'glass-card-light' : 'glass-card'
            } ${
              toastMsg.type === 'success'
                ? 'border-purple-400/50 text-purple-100'
                : 'border-rose-400/50 text-rose-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
            <span>{toastMsg.text}</span>
            <button
              onClick={() => {
                setToastMsg(null);
                if (toastTimeoutRef.current) {
                  clearTimeout(toastTimeoutRef.current);
                  toastTimeoutRef.current = null;
                }
              }}
              className="ml-1.5 p-0.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer flex items-center justify-center"
              title="Close Notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!authChecked ? (
          <motion.div
            key="auth-boot"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 min-h-screen flex items-center justify-center p-6"
          >
            <div className="flex flex-col items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center shadow-[0_0_28px_rgba(147,51,234,0.6)] animate-pulse">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-xs font-bold tracking-widest uppercase text-purple-200/80">
                Loading {siteConfig?.siteName || 'BOOSTCORE'}
              </span>
            </div>
          </motion.div>
        ) : !user && !guestPreviewMode ? (
          <LandingIntroView
            key="landing-intro"
            siteConfig={siteConfig}
            services={services}
            insights={serviceInsights}
            onOpenAuth={openAuthWithMode}
            onExploreGuest={() => {
              soundManager.playPop();
              setGuestPreviewMode(true);
            }}
            isLight={activeColors.isLight}
          />
        ) : (
          <motion.div
            key="panel-dashboard"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10"
          >
            {/* Top Header (hidden in ChatWorld for full-height chatroom view) */}
            {activeTab !== 'chatworld' && (
              <Suspense fallback={<div className="h-16" />}>
                <Header
                  user={user}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  onOpenAuth={() => openAuthWithMode('login')}
                  onLogout={handleLogout}
                  notifications={mergedNotifications}
                  unreadCount={unreadNotifsCount}
                  onToggleNotifTray={handleToggleNotifTray}
                  onSelectAvatar={handleSelectAvatar}
                  onOpenAvatarEditor={() => setIsAvatarEditorOpen(true)}
                  onPreviewUser={(target) => setPreviewTarget(target)}
                  siteConfig={siteConfig}
                  themeConfig={activeColors}
                />
              </Suspense>
            )}

            {/* Push Notification Tray Dropdown */}
            {isNotifOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsNotifOpen(false)}
                />
                <div
                  className={`fixed right-4 top-20 z-50 max-w-sm w-full border rounded-3xl p-4 shadow-2xl space-y-3 ${
                    activeColors.isLight
                      ? 'glass-popover-light border-pink-300/75'
                      : 'glass-popover border-purple-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-purple-500/20 pb-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-purple-400" />
                      <span>Notifications</span>
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-purple-300 tabular-nums">
                        {unreadNotifsCount} New
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsNotifOpen(false)}
                        aria-label="Close notifications"
                        className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {mergedNotifications.length === 0 ? (
                      <p className="text-center py-6 text-xs text-slate-500">No push notifications yet.</p>
                    ) : (
                      mergedNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            void markNotificationsAsRead([n.id]);
                            setIsNotifOpen(false);
                          }}
                          className="w-full text-left bg-slate-900/75 hover:bg-slate-800/80 p-3 rounded-2xl border border-purple-500/20 space-y-1 text-xs transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-100 truncate">
                              {n.badgeText ? `${n.badgeText} · ${n.title}` : n.title}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0">
                              {n.createdAt
                                ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                : ''}
                            </span>
                          </div>
                          <p className="text-slate-300 text-[11px] leading-relaxed">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Main Content Area */}
            <main
              className={
                activeTab === 'chatworld'
                  ? 'relative max-w-5xl mx-auto px-1.5 sm:px-4 pt-1.5 sm:pt-2 pb-20'
                  : 'relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28'
              }
            >
              {!user && guestPreviewMode && activeTab !== 'chatworld' && (
                <div
                  className={`mb-4 rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${
                    activeColors.isLight
                      ? 'glass-card-light border-pink-300/60'
                      : 'glass-card border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setGuestPreviewMode(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-purple-200 font-bold transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Intro</span>
                    </button>
                    <span className="hidden sm:inline text-slate-300">
                      Previewing live rates & delivery speeds. Sign in or register to place orders.
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAuthWithMode('login')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/30 text-xs font-bold text-white transition cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Sign In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthWithMode('register')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:brightness-110 text-xs font-black text-white shadow-md transition cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Sign Up</span>
                    </button>
                  </div>
                </div>
              )}

              <Suspense
                fallback={
                  <div className="min-h-[45vh] flex items-center justify-center p-8">
                    <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
                  </div>
                }
              >
                {activeTab === 'new-order' && (
                  <NewOrderView
                    services={services}
                    insights={serviceInsights}
                    user={user}
                    siteConfig={siteConfig}
                    preselectedServiceId={preselectedServiceId}
                    onPlaceOrder={handlePlaceOrder}
                    onOpenAuth={() => openAuthWithMode('login')}
                    onOpenAddFunds={() => setActiveTab('add-funds')}
                    onOpenOrders={() => setActiveTab('orders')}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'mass-order' && (
                  <MassOrderView
                    services={services}
                    user={user}
                    onPlaceMassOrders={handlePlaceMassOrders}
                    onOpenAuth={() => openAuthWithMode('login')}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'orders' && (
                  <OrdersView
                    orders={orders}
                    insights={serviceInsights}
                    onRefillOrder={handleRefillOrder}
                    onCancelOrder={handleCancelOrder}
                    onRefreshOrders={handleRefreshOrders}
                    onTrackOrder={handleTrackOrder}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'add-funds' && (
                  <AddFundsView
                    user={user}
                    deposits={deposits}
                    siteConfig={siteConfig}
                    onCreateDeposit={handleCreateDeposit}
                    onVerifyUsername={handleVerifyUsername}
                    onOpenAuth={() => openAuthWithMode('login')}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'services' && (
                  <ServicesView
                    services={services}
                    insights={serviceInsights}
                    onSelectServiceForOrder={selectServiceForNewOrder}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'chatworld' && (
                  <ChatWorldView
                    user={user}
                    token={token}
                    onOpenAuth={() => openAuthWithMode('login')}
                    onPreviewUser={(target) => setPreviewTarget(target)}
                  />
                )}

                {(activeTab === 'api' || activeTab === 'api-provider') && isSuperAdmin && (
                  <ApiProviderView
                    user={user}
                    providers={adminProviders}
                    savedUrls={savedUrls}
                    onConnectProvider={handleAdminSaveAndSyncProvider}
                    onSyncProvider={handleAdminSyncProvider}
                    onAddSavedUrl={handleAddSavedUrl}
                    onDeleteSavedUrl={handleDeleteSavedUrl}
                    onDeleteProvider={handleAdminDeleteProvider}
                    onOpenAdminPanel={() => setActiveTab('admin')}
                  />
                )}

                {activeTab === 'tickets' && (
                  <TicketsView
                    user={user}
                    tickets={tickets}
                    onCreateTicket={handleCreateTicket}
                    onReplyTicket={handleReplyTicket}
                    themeConfig={activeColors}
                  />
                )}

                {activeTab === 'admin' && isAdmin && (
                  <AdminPanel
                    currentUser={user}
                    analytics={adminAnalytics}
                    logs={adminLogs}
                    users={adminUsers}
                    orders={orders}
                    providers={adminProviders}
                    services={services}
                    siteConfig={siteConfig}
                    savedUrls={savedUrls}
                    deposits={deposits}
                    onRefreshDeposits={loadAdminData}
                    onApproveDeposit={handleAdminApproveDeposit}
                    onDirectCreditDeposit={handleAdminDirectCreditDeposit}
                    onRejectDeposit={handleAdminRejectDeposit}
                    onAdjustBalance={handleAdminAdjustBalance}
                    onToggleBlockUser={handleAdminToggleBlock}
                    onAddProvider={handleAdminAddProvider}
                    onSaveAndSyncProvider={handleAdminSaveAndSyncProvider}
                    onSyncProvider={handleAdminSyncProvider}
                    onTestProvider={handleAdminTestProvider}
                    onSyncAllBalances={handleAdminSyncAllBalances}
                    onDeleteProvider={handleAdminDeleteProvider}
                    onAddSavedUrl={handleAddSavedUrl}
                    onDeleteSavedUrl={handleDeleteSavedUrl}
                    onUpdateOrderStatus={handleAdminUpdateOrderStatus}
                    onSyncOrders={handleAdminSyncOrders}
                    onBroadcastNotif={handleAdminBroadcastNotif}
                    onAddService={handleAdminAddService}
                    onUpdateService={handleAdminUpdateService}
                    onUpdateSiteConfig={handleAdminUpdateSiteConfig}
                    onDeleteService={handleAdminDeleteService}
                    onChangeUserRole={handleAdminChangeUserRole}
                    onCreateAdmin={handleAdminCreateAdmin}
                    onUpdateUserDiscount={handleAdminUpdateUserDiscount}
                    onSetGlobalDiscount={handleAdminSetGlobalDiscount}
                    onBulkUpdatePrices={handleAdminBulkUpdatePrices}
                    onDeleteUser={handleAdminDeleteUser}
                    onPreviewUser={(target) => setPreviewTarget(target)}
                  />
                )}
              </Suspense>

              {(((activeTab === 'api' || activeTab === 'api-provider') && !isSuperAdmin) || (activeTab === 'admin' && !isAdmin)) && (
                <div className="bg-slate-900/90 border border-rose-500/30 rounded-3xl p-8 max-w-lg mx-auto text-center space-y-4 shadow-2xl">
                  <Shield className="w-12 h-12 text-rose-500 mx-auto" />
                  <h2 className="text-lg font-black text-white">Access Restricted</h2>
                  <p className="text-xs text-slate-400">
                    Only authorized administrators have access to this control terminal.
                  </p>
                  <button
                    onClick={() => setActiveTab('new-order')}
                    className="px-6 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-xl text-xs font-black shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    Return to New Order
                  </button>
                </div>
              )}

              {activeTab === 'terms' && (
                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-8 max-w-3xl mx-auto space-y-4 text-xs text-slate-300 leading-relaxed shadow-2xl">
                  <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                    <Suspense fallback={<div className="w-12 h-12 rounded-2xl bg-purple-500/20" />}>
                      <ChibiAvatar type="sakura" size="lg" />
                    </Suspense>
                    <div>
                      <h1 className="text-2xl font-black text-white">Terms of Service & Refund Policy</h1>
                      <p className="text-slate-400">ChibiBoost Social Media Boosting Platform</p>
                    </div>
                  </div>

                  <h3 className="text-sm font-extrabold text-pink-400">1. General Terms</h3>
                  <p>
                    By placing an order on ChibiBoost, you automatically agree to all terms of service listed below whether you read them or not.
                  </p>

                  <h3 className="text-sm font-extrabold text-pink-400">2. Refund & Payment Policy</h3>
                  <p>
                    No refunds will be made to your payment method. After a deposit has been completed, there is no way to reverse it. You must use your balance on orders from ChibiBoost.
                  </p>

                  <h3 className="text-sm font-extrabold text-pink-400">3. Service Guarantees</h3>
                  <p>
                    We guarantee delivery of requested quantities. If an order experiences a drop, services tagged with 30d Auto Refill qualify for automated refill via support tickets.
                  </p>
                </div>
              )}
            </main>

            {/* Floating Bottom Navigation Bar */}
            <Suspense fallback={null}>
              <FloatingFooterNav
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                user={user}
                onOpenAuth={() => openAuthWithMode('login')}
                onLogout={handleLogout}
                onSelectAvatar={handleSelectAvatar}
                onOpenAvatarEditor={() => setIsAvatarEditorOpen(true)}
                onPreviewUser={(target) => setPreviewTarget(target)}
                selectedTheme={theme}
                onSelectTheme={handleSelectTheme}
                onApplyAiCustomColors={(newColors) => {
                  handleUpdateCustomTheme(newColors);
                  handleSelectTheme('ai_custom');
                }}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Authentication Modal (Portal overlay shared by Intro & Guest Dashboard) */}
      {isAuthOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthOpen}
            initialMode={authInitialMode}
            onClose={() => setIsAuthOpen(false)}
            onLogin={handleLogin}
            onRegister={handleRegister}
          />
        </Suspense>
      )}

      {/* Avatar Upload / GIF / URL Editor Modal */}
      {isAvatarEditorOpen && user && (
        <Suspense fallback={null}>
          <AvatarEditorModal
            isOpen={isAvatarEditorOpen}
            currentAvatar={user.avatarChibi || 'neko'}
            username={user.username}
            token={token}
            onClose={() => setIsAvatarEditorOpen(false)}
            onSaveAvatar={handleSelectAvatar}
            onOpenPreview={(avatarVal) =>
              setPreviewTarget({
                username: user.username,
                avatarChibi: avatarVal,
                role: user.role,
                isOnline: true,
              })
            }
          />
        </Suspense>
      )}

      {/* Public Avatar & Profile Preview Modal */}
      {previewTarget && (
        <Suspense fallback={null}>
          <AvatarPreviewModal
            isOpen={!!previewTarget}
            target={previewTarget}
            currentUsername={user?.username}
            onClose={() => setPreviewTarget(null)}
            onEditOwnAvatar={user ? () => setIsAvatarEditorOpen(true) : undefined}
          />
        </Suspense>
      )}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Wallet,
  Bell,
  UserCheck,
  Shield,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Palette,
  Lock,
  Crown,
  Upload,
  Eye,
  MessageCircle,
} from 'lucide-react';
import { User, PushNotification, SiteConfig, ThemeConfig } from '../types';
import { ChibiAvatar, CHIBI_CHARACTERS } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface HeaderProps {
  user: User | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  unreadCount?: number;
  onToggleNotifTray?: () => void;
  notifications?: PushNotification[];
  onOpenNotifications?: () => void;
  onSelectAvatar?: (avatar: string) => void;
  onOpenAvatarEditor?: () => void;
  onPreviewUser?: (target: { username: string; avatarChibi?: string; role?: string }) => void;
  siteConfig?: SiteConfig | null;
  onOpenThemeStudio?: () => void;
  themeConfig?: ThemeConfig;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  setActiveTab,
  onOpenAuth,
  onLogout,
  unreadCount: unreadCountProp,
  onToggleNotifTray,
  notifications = [],
  onOpenNotifications,
  onSelectAvatar,
  onOpenAvatarEditor,
  onPreviewUser,
  siteConfig,
  onOpenThemeStudio,
  themeConfig,
}) => {
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLight = themeConfig?.isLight ?? false;
  const isSuperAdmin = ['anon', 'owner'].includes(user?.username?.toLowerCase() || '');
  const isAdmin = user?.role === 'admin' || isSuperAdmin;

  const navItems: { id: string; label: string }[] = [
    { id: 'new-order', label: 'Rate List & Order' },
    { id: 'services', label: 'Services' },
    { id: 'mass-order', label: 'Bulk Order' },
    { id: 'orders', label: 'Track Orders' },
    { id: 'add-funds', label: 'Add Funds' },
    { id: 'chatworld', label: 'ChatWorld' },
    { id: 'tickets', label: 'Support' },
  ];

  if (isSuperAdmin) {
    navItems.push({ id: 'api', label: 'API Provider' });
    navItems.push({ id: 'admin', label: 'Admin' });
  } else if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin' });
  }

  const unreadCount = unreadCountProp ?? (notifications || []).filter((n) => !n.isRead).length;
  const handleToggleNotif = onToggleNotifTray || onOpenNotifications || (() => {});
  const displaySiteName = siteConfig?.siteName || 'ChibiBoost';
  const displayAnnouncement =
    siteConfig?.announcementText ||
    'Get +10% Extra Bonus on GCash & PayMaya cash-ins ₱500 above. Real-time API order sync active.';

  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('chibi_notice_dismissed') === displayAnnouncement;
    } catch {
      return false;
    }
  });

  const dismissNotice = useCallback(() => {
    setNoticeDismissed(true);
    try {
      sessionStorage.setItem('chibi_notice_dismissed', displayAnnouncement);
    } catch {
      // ignore storage quota
    }
  }, [displayAnnouncement]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('chibi_notice_dismissed') === displayAnnouncement) {
        setNoticeDismissed(true);
        return;
      }
    } catch {
      // ignore
    }
    setNoticeDismissed(false);
    const timer = setTimeout(() => {
      dismissNotice();
    }, 5000);
    return () => clearTimeout(timer);
  }, [displayAnnouncement, dismissNotice]);

  return (
    <header
      className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-colors ${
        isLight
          ? 'bg-white/90 border-pink-200 shadow-sm'
          : 'bg-[#080510]/90 border-purple-500/25 shadow-lg shadow-purple-950/30'
      }`}
    >
      {/* Top Announcement Strip (Tap or auto-hides quickly) */}
      {!noticeDismissed && (
        <div
          onClick={dismissNotice}
          className="bg-gradient-to-r from-[#240b4c] via-[#4c1d95] to-[#2e1065] text-purple-100 text-[11px] py-1.5 px-4 border-b border-purple-400/20 cursor-pointer"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <p className="truncate font-medium">
              <span className="font-bold text-purple-200">Notice</span>
              <span className="mx-2 text-purple-400">·</span>
              <span>{displayAnnouncement}</span>
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="hidden md:inline-block text-[11px] text-purple-200/90 font-semibold whitespace-nowrap">
                Grow · Engage · Boost
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissNotice();
                }}
                aria-label="Dismiss notice"
                className="p-0.5 rounded-md hover:bg-purple-400/20 text-purple-200 hover:text-white transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Single-Row 3-Zone Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 sm:gap-8 h-16">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              soundManager.playPop();
              setActiveTab('new-order');
            }}
            className="flex items-center gap-2.5 cursor-pointer group whitespace-nowrap shrink-0 focus:outline-none"
          >
            <Crown className="w-5 h-5 text-purple-400 shrink-0 transition-transform group-hover:-translate-y-0.5" />
            <span
              className={`font-display font-bold text-lg sm:text-xl tracking-wide bg-gradient-to-r ${
                isLight
                  ? 'from-purple-700 via-fuchsia-600 to-indigo-700'
                  : 'from-white via-purple-200 to-violet-400'
              } bg-clip-text text-transparent`}
            >
              {displaySiteName}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setActiveTab(item.id);
                  }}
                  className={`relative py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? isLight
                        ? 'text-purple-700'
                        : 'text-purple-300'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-gradient-to-r from-purple-400 to-fuchsia-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Wallet / Primary Account Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundManager.playBell();
                handleToggleNotif();
              }}
              aria-label="Notifications"
              className="relative p-2 rounded-xl bg-slate-900/75 hover:bg-slate-800 text-slate-300 hover:text-purple-300 transition border border-purple-500/25 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-purple-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setActiveTab('add-funds');
                  }}
                  className="flex items-center gap-1.5 bg-purple-500/15 border border-purple-400/35 hover:border-purple-300 px-3 py-1.5 rounded-xl transition whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                  <span className="text-xs font-extrabold text-purple-100 font-mono tabular-nums">
                    ₱{user.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowAvatarMenu(!showAvatarMenu)}
                    className="flex items-center gap-1.5 bg-slate-900/80 hover:bg-slate-800 p-1.5 rounded-xl border border-purple-500/25 transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ChibiAvatar type={user.avatarChibi || 'neko'} size="sm" />
                    <span className="hidden sm:inline text-xs font-bold text-slate-100 max-w-[110px] truncate">
                      {user.username}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {showAvatarMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowAvatarMenu(false)}
                      />
                      <div className="absolute right-0 mt-2 w-[min(92vw,320px)] bg-[#0e081a] border border-purple-500/35 rounded-2xl shadow-2xl p-3.5 z-50 space-y-3">
                        <div className="bg-slate-950/80 p-3 rounded-xl border border-purple-500/20 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setShowAvatarMenu(false);
                                if (onPreviewUser) {
                                  onPreviewUser({
                                    username: user.username,
                                    avatarChibi: user.avatarChibi,
                                    role: user.role,
                                  });
                                }
                              }}
                              title="Preview avatar"
                              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition cursor-pointer"
                            >
                              <ChibiAvatar type={user.avatarChibi || 'neko'} size="md" />
                              <div className="min-w-0">
                                <div className="text-xs font-black text-white truncate">@{user.username}</div>
                                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                                  Bal: ₱{(user.balance || 0).toFixed(2)}
                                </div>
                              </div>
                            </button>
                            <span className="text-[10px] font-bold text-purple-300 uppercase shrink-0 whitespace-nowrap">
                              {isSuperAdmin ? 'Super Admin' : user.role === 'admin' ? 'Staff' : 'Member'}
                            </span>
                          </div>

                          {user.role === 'admin' ? (
                            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 text-left space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-amber-300">Admin Wholesale Rate</span>
                                <span className="text-xs font-black text-amber-400 font-mono tabular-nums">
                                  {user.customDiscount !== undefined
                                    ? user.customDiscount
                                    : siteConfig?.adminDiscountRate || 15}
                                  % OFF
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                <span>Configured by Super Admin</span>
                              </div>
                            </div>
                          ) : (user.customDiscount || 0) > 0 ? (
                            <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-2 flex items-center justify-between">
                              <span className="text-[10px] font-bold text-purple-300">VIP Custom Discount</span>
                              <span className="text-xs font-black text-purple-300 font-mono tabular-nums">
                                {user.customDiscount}% OFF
                              </span>
                            </div>
                          ) : null}
                        </div>

                        <div className="space-y-2">
                          <div className="text-xs font-bold text-slate-300 px-0.5 flex items-center justify-between gap-2">
                            <span className="whitespace-nowrap">Choose Avatar</span>
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setShowAvatarMenu(false);
                                if (onOpenAvatarEditor) onOpenAvatarEditor();
                              }}
                              className="text-[10px] font-bold text-purple-300 hover:text-purple-200 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Upload / GIF / URL
                            </button>
                          </div>
                          <div className="grid grid-cols-5 gap-1.5">
                            {CHIBI_CHARACTERS.map((char) => (
                              <button
                                key={char.id}
                                type="button"
                                onClick={() => {
                                  soundManager.playPop();
                                  if (onSelectAvatar) onSelectAvatar(char.id);
                                  setShowAvatarMenu(false);
                                }}
                                title={`${char.name} - ${char.title}`}
                                className={`p-1 rounded-xl transition flex flex-col items-center justify-center border cursor-pointer ${
                                  user.avatarChibi === char.id
                                    ? 'bg-purple-500/20 border-purple-400'
                                    : 'bg-slate-900 border-slate-800 hover:bg-slate-800'
                                }`}
                              >
                                <ChibiAvatar type={char.id} size="sm" />
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setShowAvatarMenu(false);
                                if (onOpenAvatarEditor) onOpenAvatarEditor();
                              }}
                              className="py-2 px-2.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-[11px] font-bold text-purple-100 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload / GIF</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setShowAvatarMenu(false);
                                if (onPreviewUser) {
                                  onPreviewUser({
                                    username: user.username,
                                    avatarChibi: user.avatarChibi,
                                    role: user.role,
                                  });
                                }
                              }}
                              className="py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-purple-500/25 text-[11px] font-bold text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>
                          </div>
                        </div>

                        <div className="border-t border-purple-500/20 pt-2 space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowAvatarMenu(false);
                              setActiveTab('chatworld');
                            }}
                            className="w-full text-left px-2 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/10 rounded-lg flex items-center gap-2 transition cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Open ChatWorld Room</span>
                          </button>
                        {onOpenThemeStudio && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAvatarMenu(false);
                              onOpenThemeStudio();
                            }}
                            className="w-full text-left px-2 py-1.5 text-xs font-bold text-purple-300 hover:bg-purple-500/15 rounded-lg flex items-center gap-2 transition cursor-pointer"
                          >
                            <Palette className="w-3.5 h-3.5 text-purple-400" />
                            <span>Site Design & CSS Studio</span>
                          </button>
                        )}
                        {isSuperAdmin ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAvatarMenu(false);
                                setActiveTab('api');
                              }}
                              className="w-full text-left px-2 py-1.5 text-xs font-bold text-purple-300 hover:bg-purple-500/15 rounded-lg flex items-center gap-2 transition cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                              <span>API Provider Settings</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowAvatarMenu(false);
                                setActiveTab('admin');
                              }}
                              className="w-full text-left px-2 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/10 rounded-lg flex items-center gap-2 transition cursor-pointer"
                            >
                              <Shield className="w-3.5 h-3.5 text-amber-400" />
                              <span>Super Admin Control Panel</span>
                            </button>
                          </>
                        ) : user.role === 'admin' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAvatarMenu(false);
                              setActiveTab('admin');
                            }}
                            className="w-full text-left px-2 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/10 rounded-lg flex items-center gap-2 transition cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5 text-amber-400" />
                            <span>Admin Panel (Staff View)</span>
                          </button>
                        ) : null}
                        <div className="text-[11px] text-slate-400 px-2 py-1 flex items-center justify-between">
                          <span>API Key</span>
                          <span className="font-mono text-purple-300 font-bold">
                            {user.apiKey.substring(0, 10)}...
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAvatarMenu(false);
                            onLogout();
                          }}
                          className="w-full text-left px-2 py-1.5 text-xs font-bold text-rose-400 hover:bg-rose-500/10 rounded-lg flex items-center gap-2 transition cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Logout Account</span>
                        </button>
                      </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  onOpenAuth();
                }}
                className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-purple-600/25 transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-xl bg-slate-900 text-slate-300 hover:text-white border border-purple-500/25 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0b0716]/95 border-b border-purple-500/25 px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundManager.playPop();
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition whitespace-nowrap ${
                activeTab === item.id
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );
};

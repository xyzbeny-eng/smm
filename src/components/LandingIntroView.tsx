import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Crown,
  Sparkles,
  Zap,
  ShieldCheck,
  Clock,
  ArrowRight,
  LogIn,
  UserPlus,
  TrendingUp,
  Headphones,
  Wallet,
  ChevronDown,
  Layers,
  CheckCircle2,
  Eye,
  X,
  Menu,
} from 'lucide-react';
import { SMMService, ServiceInsights, SiteConfig, Platform } from '../types';
import { PlatformIcon } from './PlatformLogos';
import { AnimeMotionBanner } from './AnimeMotionBanner';
import { soundManager } from '../utils/audio';

interface LandingIntroViewProps {
  siteConfig?: SiteConfig | null;
  services: SMMService[];
  insights?: ServiceInsights | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onExploreGuest: () => void;
  isLight?: boolean;
}

const POSTER_IMAGE_URL = '/assets/aistudio/bb19f684-ebc2-4f33-9bf6-cad8a970a680_87bf516f.png';

const NeonButterfly: React.FC<{ className?: string; delay?: string }> = ({
  className = '',
  delay = '0s',
}) => (
  <svg
    viewBox="0 0 48 48"
    className={`pointer-events-none butterfly-float ${className}`}
    style={{ animationDelay: delay }}
    aria-hidden="true"
  >
    <g className="butterfly-wing" fill="currentColor">
      <path d="M24 23C19 13 8 8 6 16c-1.5 6 5 10 14 9-7 3-10 10-4 14 4 2.5 8-3 8-12 0 9 4 14.5 8 12 6-4 3-11-4-14 9 1 15.5-3 14-9-2-8-13-3-18 7z" />
    </g>
  </svg>
);

const FAQ_ITEMS = [
  {
    q: 'How fast do orders start after placing them?',
    a: 'Instant-flagged servers start within minutes, while each service displays its exact measured speed or API start window before you submit.',
  },
  {
    q: 'How do I add balance and start boosting?',
    a: 'Sign up for a free account, top up via GCash or Maya inside Add Funds, pick any platform service, paste your public URL, and track live delivery.',
  },
  {
    q: 'What happens if an order drops or fails to complete?',
    a: 'Auto-Refill services cover drops within their guarantee period, and any canceled or failed orders are refunded automatically back to your wallet balance.',
  },
  {
    q: 'Can I preview prices and average completion times before signing in?',
    a: 'Yes. Tap Preview Live Catalog anytime to inspect real rates, start delays, and recommended servers before logging in.',
  },
];

export const LandingIntroView: React.FC<LandingIntroViewProps> = ({
  siteConfig,
  services = [],
  insights,
  onOpenAuth,
  onExploreGuest,
  isLight = false,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const brandName = siteConfig?.siteName || 'BOOSTCORE';
  const announcement =
    siteConfig?.announcementText ||
    'Automated API dispatch, real-time speed telemetry, and GCash / Maya instant wallet top-ups.';

  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('chibi_intro_notice_dismissed') === announcement;
    } catch {
      return false;
    }
  });

  const dismissNotice = useCallback(() => {
    setNoticeDismissed(true);
    try {
      sessionStorage.setItem('chibi_intro_notice_dismissed', announcement);
    } catch {
      // ignore storage quota errors
    }
  }, [announcement]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('chibi_intro_notice_dismissed') === announcement) {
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
  }, [announcement, dismissNotice]);

  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);

  const lowestRate = useMemo(() => {
    if (activeServices.length === 0) return 0.5;
    return Math.min(...activeServices.map((s) => s.ratePer1000));
  }, [activeServices]);

  const platformShowcase = useMemo(() => {
    if (insights?.platformRates && insights.platformRates.length > 0) {
      return insights.platformRates;
    }
    const defaults: { platform: Platform; label: string; cheapestRate: number; totalServices: number }[] = [
      { platform: 'facebook', label: 'Facebook', cheapestRate: 1.5, totalServices: 100 },
      { platform: 'tiktok', label: 'TikTok', cheapestRate: 1.0, totalServices: 100 },
      { platform: 'instagram', label: 'Instagram', cheapestRate: 1.0, totalServices: 100 },
      { platform: 'youtube', label: 'YouTube', cheapestRate: 4.5, totalServices: 80 },
      { platform: 'telegram', label: 'Telegram', cheapestRate: 2.0, totalServices: 60 },
      { platform: 'twitter', label: 'Twitter / X', cheapestRate: 3.0, totalServices: 40 },
    ];
    return defaults;
  }, [insights]);

  const featuredServices = useMemo(() => {
    const rec = activeServices.filter((s) => s.isRecommended);
    if (rec.length > 0) {
      const picked: SMMService[] = [];
      const seenPlat = new Set<Platform>();
      for (const r of rec) {
        if (picked.length >= 6) break;
        if (!seenPlat.has(r.platform)) {
          seenPlat.add(r.platform);
          picked.push(r);
        }
      }
      for (const r of rec) {
        if (picked.length >= 6) break;
        if (!picked.some((p) => p.id === r.id)) picked.push(r);
      }
      return picked;
    }
    const fast = [...activeServices]
      .filter((s) => s.avgSource === 'api_specs' || s.avgSource === 'telemetry' || s.avgSource === 'provider_api')
      .sort((a, b) => (a.estimatedMinutes ?? 999) - (b.estimatedMinutes ?? 999));
    return fast.slice(0, 6);
  }, [activeServices]);

  const scrollToSection = (id: string) => {
    soundManager.playPop();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const glassBar = isLight ? 'glass-bar-light border-pink-200/80' : 'glass-bar border-white/15';
  const glassSurface = isLight ? 'glass-surface-light border-pink-300/60' : 'glass-surface border-white/15';
  const glassCard = isLight ? 'glass-card-light border-pink-200/80' : 'glass-card border-white/15';
  const glassTile = isLight ? 'glass-tile-light border-pink-200/75' : 'glass-tile border-white/12';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`min-h-screen relative overflow-x-hidden ${
        isLight ? 'bg-[#fcf6ff] text-slate-900' : 'bg-[#05030b] text-slate-100'
      }`}
    >
      {/* Ambient Cyber-Anime Backdrop Behind Frosted Glass */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div
          className="absolute -top-36 -left-24 w-[580px] h-[580px] rounded-full"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(244,114,182,0.34) 0%, rgba(192,132,252,0.16) 45%, transparent 74%)'
              : 'radial-gradient(circle, rgba(147,51,234,0.44) 0%, rgba(126,34,206,0.15) 45%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(168,85,247,0.26) 0%, rgba(251,113,133,0.12) 45%, transparent 74%)'
              : 'radial-gradient(circle, rgba(6,182,212,0.32) 0%, rgba(34,211,238,0.11) 45%, transparent 74%)',
          }}
        />
        <div
          className="absolute top-[55%] left-[32%] w-[420px] h-[420px] rounded-full"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(249,168,212,0.25) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(99,102,241,0.26) 0%, rgba(168,85,247,0.08) 46%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 left-1/4 w-[520px] h-[520px] rounded-full"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(244,63,94,0.2) 0%, transparent 72%)'
              : 'radial-gradient(circle, rgba(217,70,239,0.3) 0%, rgba(168,85,247,0.1) 45%, transparent 72%)',
          }}
        />
        {!isLight && <div className="absolute inset-0 glass-mesh-grid" />}
        <NeonButterfly className="hidden md:block absolute top-32 right-[8%] w-9 h-9 text-purple-400/70" />
        <NeonButterfly className="hidden md:block absolute bottom-28 left-[7%] w-7 h-7 text-cyan-400/60" delay="1.8s" />
      </div>

      {/* Sticky Glass Intro Navbar */}
      <header className={`sticky top-0 z-40 border-b transition-colors ${glassBar}`}>
        {!noticeDismissed && (
          <div
            onClick={dismissNotice}
            className="bg-gradient-to-r from-[#240b4c]/90 via-[#4c1d95]/85 to-[#1e1b4b]/90 text-[11px] text-purple-100 py-1.5 px-4 border-b border-white/10 cursor-pointer"
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <p className="truncate font-medium">
                <span className="font-bold text-cyan-300">Live Panel</span>
                <span className="mx-2 text-purple-400">·</span>
                <span>{announcement}</span>
              </p>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="hidden sm:inline font-mono text-purple-200/90 whitespace-nowrap tabular-nums">
                  {activeServices.length.toLocaleString()} Active Services
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissNotice();
                  }}
                  aria-label="Dismiss notice"
                  className="p-0.5 rounded-md hover:bg-white/15 text-purple-200 hover:text-white transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 cursor-pointer group min-w-0 flex-1 md:flex-initial text-left"
          >
            <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400 -rotate-12 group-hover:text-cyan-300 transition shrink-0" />
            <span
              className={`font-display font-bold text-base sm:text-xl tracking-wide truncate bg-gradient-to-r ${
                isLight
                  ? 'from-purple-700 via-fuchsia-600 to-indigo-700'
                  : 'from-white via-purple-200 to-cyan-300'
              } bg-clip-text text-transparent`}
            >
              {brandName}
            </span>
          </button>

          <nav
            className={`hidden md:flex items-center gap-6 text-xs font-bold ${
              isLight ? 'text-slate-700' : 'text-slate-300'
            }`}
          >
            <button type="button" onClick={() => scrollToSection('intro-features')} className="hover:text-cyan-300 transition cursor-pointer">
              Features
            </button>
            <button type="button" onClick={() => scrollToSection('intro-steps')} className="hover:text-cyan-300 transition cursor-pointer">
              How It Works
            </button>
            <button type="button" onClick={() => scrollToSection('intro-rates')} className="hover:text-cyan-300 transition cursor-pointer">
              Live Rates
            </button>
            <button type="button" onClick={() => scrollToSection('intro-faq')} className="hover:text-cyan-300 transition cursor-pointer">
              FAQ
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundManager.playPop();
                onOpenAuth('login');
              }}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border text-[11px] sm:text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                isLight
                  ? `${glassTile} text-slate-800 hover:border-purple-400`
                  : `${glassTile} hover:border-cyan-400/60 text-purple-100`
              }`}
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-400" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playPop();
                onOpenAuth('register');
              }}
              className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-[11px] sm:text-xs font-black neon-cta-glow transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-cyan-200" />
              <span>Sign Up</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundManager.playPop();
                setMobileNavOpen((prev) => !prev);
              }}
              aria-label="Toggle Menu"
              className={`md:hidden p-2 rounded-xl border cursor-pointer shrink-0 transition ${
                isLight
                  ? `${glassTile} text-slate-800 hover:border-purple-400`
                  : `${glassTile} border-purple-400/45 text-white hover:border-cyan-400/75`
              }`}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileNavOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="md:hidden fixed inset-0 z-[120]">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside
              className={`fixed top-0 right-0 bottom-0 w-[min(84vw,300px)] border-l p-4 flex flex-col justify-between gap-4 overflow-y-auto ${
                isLight
                  ? 'glass-popover-light border-pink-300/80 text-slate-900'
                  : 'glass-popover border-purple-400/40 text-slate-100'
              }`}
            >
              <div className="space-y-4">
                <div className={`flex items-center justify-between gap-2 pb-3 border-b ${isLight ? 'border-pink-200/80' : 'border-white/12'}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <Crown className="w-4 h-4 text-purple-400 shrink-0" />
                    <span className="font-display font-bold text-base truncate">{brandName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Close Menu"
                    className={`p-1.5 rounded-xl border cursor-pointer ${
                      isLight ? 'border-pink-200 bg-white/80 text-slate-700' : 'border-white/15 bg-white/10 text-white'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav className="space-y-1.5">
                  {[
                    { id: 'intro-features', label: 'Features' },
                    { id: 'intro-steps', label: 'How It Works' },
                    { id: 'intro-rates', label: 'Live Rates' },
                    { id: 'intro-faq', label: 'FAQ' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMobileNavOpen(false);
                        scrollToSection(item.id);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        isLight
                          ? 'text-slate-800 hover:bg-purple-100/75'
                          : 'text-slate-200 bg-white/[0.04] hover:bg-white/10 border border-white/8'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setMobileNavOpen(false);
                      onExploreGuest();
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                      isLight
                        ? 'text-cyan-700 bg-cyan-50/80 border border-cyan-300/60'
                        : 'text-cyan-300 bg-cyan-500/10 border border-cyan-400/30'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Browse Live Catalog</span>
                  </button>
                </nav>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setMobileNavOpen(false);
                    onOpenAuth('login');
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                    isLight ? 'border-pink-300 bg-white text-slate-800' : 'border-white/15 bg-white/[0.06] text-white'
                  }`}
                >
                  <LogIn className="w-4 h-4 text-cyan-400" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setMobileNavOpen(false);
                    onOpenAuth('register');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-cyan-200" />
                  <span>Create Free Account</span>
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        {/* BENTO ROW 1: TOP ANIMATED COVER + MARQUEE (8 COLS) | HERO LAUNCH & METRICS (4 COLS) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`lg:col-span-8 flex flex-col justify-between rounded-2xl sm:rounded-3xl overflow-hidden border neon-frame-glow ${glassSurface}`}
          >
            <div className="relative w-full aspect-[8/3] overflow-hidden">
              {!posterFailed ? (
                <AnimeMotionBanner
                  src={POSTER_IMAGE_URL}
                  alt="Boostingsservices Animated Anime Cover"
                  scenePreset="wide_cover"
                  intensity={1.2}
                  onError={() => setPosterFailed(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#240b4c]/80 via-[#0e081a]/70 to-[#06030d]/80" />
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#090412]/75 via-[#090412]/25 to-transparent" />
              {/* Frosted Corner Glass HUD Chip */}
              <div className="hidden sm:flex items-center gap-2 absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-black/35 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white/95 shadow-lg">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span className="font-mono tabular-nums">{activeServices.length.toLocaleString()} Active Servers</span>
              </div>
              <NeonButterfly className="hidden sm:block absolute top-3 right-5 w-7 h-7 text-purple-300/90 drop-shadow-[0_0_14px_rgba(192,132,252,0.9)]" />
              <NeonButterfly className="hidden sm:block absolute bottom-4 left-4 w-5 h-5 text-cyan-300/85 drop-shadow-[0_0_12px_rgba(34,211,238,0.9)]" delay="1.2s" />
            </div>

            {/* Integrated Supported Networks Frosted Glass Marquee Strip */}
            <div
              className={`relative overflow-hidden border-t py-2.5 ${
                isLight ? 'border-pink-200/75 bg-white/40' : 'border-white/12 bg-white/[0.03]'
              }`}
            >
              <div
                className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${
                  isLight ? 'from-white/80' : 'from-[#0d081d]/85'
                } to-transparent z-10`}
              />
              <div
                className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l ${
                  isLight ? 'from-white/80' : 'from-[#0d081d]/85'
                } to-transparent z-10`}
              />

              <div className="animate-marquee flex items-center gap-2 px-3">
                {[...platformShowcase, ...platformShowcase].map((p, idx) => (
                  <button
                    key={`${p.platform}-${idx}`}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      onExploreGuest();
                    }}
                    className={`chamfer-panel border hover:border-cyan-400/75 px-3 py-1.5 flex items-center gap-2 shrink-0 cursor-pointer transition ${glassTile}`}
                  >
                    <PlatformIcon platform={p.platform} size={16} />
                    <span className={`text-[11px] font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {p.label}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-emerald-400 font-bold">
                      ₱{p.cheapestRate.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right Hero Auth & Metrics Frosted Crystal Tile */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className={`lg:col-span-4 chamfer-panel rounded-2xl sm:rounded-3xl border neon-frame-glow p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${glassSurface}`}
          >
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                <span>Next-Gen Anime SMM Panel</span>
              </div>

              <h1
                className={`font-display text-2xl sm:text-3xl font-black tracking-tight leading-[1.1] text-balance ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                Scale Social Channels With{' '}
                <span className="bg-gradient-to-r from-purple-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent">
                  Instant Neon Speed
                </span>
              </h1>

              <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Direct API routing for Facebook, TikTok, Instagram, YouTube & Telegram with GCash / Maya credits and automatic refunds.
              </p>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  onOpenAuth('register');
                }}
                className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-xs sm:text-sm font-black neon-cta-glow transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-cyan-200" />
                <span>Create Free Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    onOpenAuth('login');
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    isLight
                      ? `${glassTile} text-slate-800 hover:border-purple-400`
                      : `${glassTile} hover:border-cyan-400/70 text-purple-100`
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    onExploreGuest();
                  }}
                  className={`px-3 py-2 rounded-xl border text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    isLight
                      ? `${glassTile} border-cyan-500/40 hover:border-cyan-600 text-cyan-700`
                      : `${glassTile} border-cyan-400/35 hover:border-cyan-300 text-cyan-300`
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Live Catalog</span>
                </button>
              </div>
            </div>

            <div className={`grid grid-cols-3 gap-2 pt-2 border-t ${isLight ? 'border-pink-200/75' : 'border-white/12'}`}>
              <div className={`border rounded-xl p-2 text-center ${glassTile}`}>
                <div className="text-[10px] text-slate-400">Services</div>
                <div className={`text-sm font-black font-mono tabular-nums ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {activeServices.length.toLocaleString()}
                </div>
              </div>
              <div className={`border rounded-xl p-2 text-center ${glassTile}`}>
                <div className="text-[10px] text-slate-400">From</div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-400">
                  ₱{lowestRate.toFixed(2)}
                </div>
              </div>
              <div className={`border rounded-xl p-2 text-center ${glassTile}`}>
                <div className="text-[10px] text-slate-400">Networks</div>
                <div className="text-sm font-black font-mono tabular-nums text-cyan-300">
                  {platformShowcase.length}+
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* BENTO ROW 2: FEATURES 2x2 + 3-STEP BAR (7 COLS) | LIVE DISPATCH ENGINE (5 COLS) */}
        <section id="intro-features" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch scroll-mt-20">
          <div className="lg:col-span-7 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              {[
                {
                  icon: Clock,
                  title: 'True Speed Telemetry',
                  desc: 'Live order completion averages and verified start windows per server.',
                  tone: 'text-cyan-300 border-cyan-400/45 bg-cyan-500/15',
                },
                {
                  icon: TrendingUp,
                  title: 'Wholesale Rates',
                  desc: 'Compare Best Pick, Cheapest, and Fastest servers in one visual picker.',
                  tone: 'text-emerald-300 border-emerald-400/45 bg-emerald-500/15',
                },
                {
                  icon: ShieldCheck,
                  title: 'Auto Balance Refunds',
                  desc: 'Failed or canceled jobs credit back to your wallet automatically.',
                  tone: 'text-purple-300 border-purple-400/45 bg-purple-500/15',
                },
                {
                  icon: Headphones,
                  title: 'Refill & Support Queue',
                  desc: 'Protected servers include automated drop refills and ticket tracking.',
                  tone: 'text-fuchsia-300 border-fuchsia-400/45 bg-fuchsia-500/15',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className={`chamfer-panel border hover:border-cyan-400/60 p-3.5 space-y-1.5 transition hover:-translate-y-0.5 ${glassCard}`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-7 h-7 rounded-lg border backdrop-blur-md flex items-center justify-center shrink-0 ${feat.tone}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <h3 className={`text-xs sm:text-sm font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {feat.title}
                      </h3>
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300/85'}`}>
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* 3-Step Bento Strip */}
            <div id="intro-steps" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 scroll-mt-20">
              {[
                {
                  num: '01',
                  icon: UserPlus,
                  title: 'Sign Up Free',
                  actionLabel: 'Register',
                  onClick: () => onOpenAuth('register'),
                },
                {
                  num: '02',
                  icon: Wallet,
                  title: 'Load Wallet',
                  actionLabel: 'GCash / Maya',
                  onClick: () => onOpenAuth('login'),
                },
                {
                  num: '03',
                  icon: Layers,
                  title: 'Pick & Boost',
                  actionLabel: 'Browse Rates',
                  onClick: onExploreGuest,
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      step.onClick();
                    }}
                    className={`chamfer-panel text-left border hover:border-cyan-400/70 p-3 flex items-center justify-between gap-2 cursor-pointer transition hover:-translate-y-0.5 group ${glassCard}`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-black text-cyan-300">STEP {step.num}</div>
                      <div className={`text-xs font-black truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {step.title}
                      </div>
                      <div className="text-[10px] text-purple-300 group-hover:text-cyan-200">{step.actionLabel} →</div>
                    </div>
                    <Icon className="w-4 h-4 text-purple-400 shrink-0 group-hover:text-cyan-300 transition" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Live Dispatch Engine Frosted Card */}
          <div className={`lg:col-span-5 chamfer-panel rounded-2xl border p-4 flex flex-col justify-between gap-3 ${glassSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${glassTile}`}>
                  <Zap className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <div className={`text-xs sm:text-sm font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    Live API Dispatch Engine
                  </div>
                  <div className="text-[10px] text-slate-400">Starting provider rates per platform</div>
                </div>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 font-bold whitespace-nowrap">24/7 Sync</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
              {platformShowcase.slice(0, 4).map((p) => (
                <div
                  key={p.platform}
                  className={`border rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${glassTile}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PlatformIcon platform={p.platform} size={17} />
                    <span className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {p.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-[11px]">
                    <span className="text-slate-400">{p.totalServices} svcs</span>
                    <span className="font-extrabold text-emerald-400">₱{p.cheapestRate.toFixed(2)}/1K</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className={`border rounded-xl p-2.5 ${glassTile}`}>
                <div className="text-[10px] text-slate-400">Top-Up Channels</div>
                <div className={`font-black ${isLight ? 'text-purple-700' : 'text-purple-200'}`}>GCash & Maya</div>
              </div>
              <div className={`border rounded-xl p-2.5 ${glassTile}`}>
                <div className="text-[10px] text-slate-400">Balance Guard</div>
                <div className="font-black text-cyan-300">Auto Refunds</div>
              </div>
            </div>
          </div>
        </section>

        {/* BENTO ROW 3: FEATURED RATES GRID (7 COLS) | FAQ + READY CTA (5 COLS) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {featuredServices.length > 0 && (
            <div id="intro-rates" className="lg:col-span-7 space-y-2.5 scroll-mt-20">
              <div className="flex items-center justify-between gap-2">
                <h2 className={`font-display text-base sm:text-lg font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Recommended & Fast-Dispatch Rates
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    onExploreGuest();
                  }}
                  className="text-xs font-extrabold text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Full {activeServices.length.toLocaleString()} List</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {featuredServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      onOpenAuth('register');
                    }}
                    className={`chamfer-panel text-left border hover:border-cyan-400/70 hover:-translate-y-0.5 p-3 flex flex-col justify-between gap-2 cursor-pointer transition group ${glassCard}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <PlatformIcon platform={svc.platform} size={15} />
                        <span className="text-[10px] font-mono text-purple-300 uppercase truncate">
                          #{svc.id}
                        </span>
                      </div>
                      <span className="text-[11px] font-black font-mono tabular-nums text-emerald-400 shrink-0">
                        ₱{svc.ratePer1000.toFixed(2)}
                      </span>
                    </div>

                    <div
                      className={`text-xs font-bold line-clamp-2 ${
                        isLight ? 'text-slate-900' : 'text-white group-hover:text-cyan-100'
                      }`}
                    >
                      {svc.name}
                    </div>

                    <div
                      className={`flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1.5 border-t ${
                        isLight ? 'border-pink-200/75' : 'border-white/10'
                      }`}
                    >
                      <span className="text-cyan-300 font-bold truncate">
                        {svc.avgCompletionText || svc.averageTime}
                      </span>
                      {svc.refillAvailable && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Right Column: Compact Frosted Glass FAQ */}
          <div
            id="intro-faq"
            className={`${featuredServices.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-2.5 scroll-mt-20`}
          >
            <div className="grid grid-cols-1 gap-2">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className={`chamfer-panel border rounded-xl overflow-hidden transition ${glassCard}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setOpenFaqIdx(open ? null : idx);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className={`text-xs font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-cyan-300 shrink-0 transition-transform duration-200 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div
                            className={`px-3.5 pb-2.5 text-[11px] leading-relaxed border-t pt-2 ${
                              isLight
                                ? 'text-slate-600 border-pink-200/75'
                                : 'text-slate-300 border-white/10'
                            }`}
                          >
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </motion.div>
  );
};

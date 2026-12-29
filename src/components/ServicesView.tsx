import React, { useState, useMemo, useDeferredValue } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Sparkles,
  Zap,
  ShieldCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
  Crown,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { SMMService, Platform, ServiceInsights } from '../types';
import { ThemeConfig } from '../utils/theme';
import { ChibiAvatar } from './ChibiAvatars';
import { PlatformIcon } from './PlatformLogos';
import { soundManager } from '../utils/audio';

type CatalogFilterMode = 'all' | 'recommended' | 'cheapest' | 'fastest';

interface ServicesViewProps {
  services: SMMService[];
  insights?: ServiceInsights | null;
  onSelectServiceForOrder: (serviceId: number) => void;
  themeConfig?: ThemeConfig;
}

const getSimplifiedCategory = (cat: string): string => {
  if (!cat) return 'Other';
  const c = cat.toLowerCase();
  if (c.includes('comment')) return 'Comments';
  if (c.includes('follower')) return 'Followers';
  if (c.includes('reaction') || c.includes('like') || c.includes('heart') || c.includes('love') || c.includes('react'))
    return 'Reactions';
  if (c.includes('view') || c.includes('watch') || c.includes('stream') || c.includes('play')) return 'Views';
  if (c.includes('share') || c.includes('retweet') || c.includes('repost')) return 'Shares';
  if (c.includes('member') || c.includes('subscriber') || c.includes('group') || c.includes('channel') || c.includes('join'))
    return 'Members';
  return 'Other';
};

const cleanServiceText = (text?: string): string => {
  if (!text) return '';
  return text
    .replace(/&amp;amp;/gi, '&')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
};

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  insights,
  onSelectServiceForOrder,
  themeConfig,
}) => {
  const isLight = themeConfig?.isLight ?? false;
  const [catalogMode, setCatalogMode] = useState<CatalogFilterMode>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [visibleCount, setVisibleCount] = useState<number>(12);

  const staticPlatforms: { id: Platform | 'all'; name: string }[] = [
    { id: 'all', name: 'All Platforms' },
    { id: 'facebook', name: 'Facebook' },
    { id: 'tiktok', name: 'TikTok' },
    { id: 'instagram', name: 'Instagram' },
    { id: 'youtube', name: 'YouTube' },
    { id: 'telegram', name: 'Telegram' },
    { id: 'twitter', name: 'Twitter / X' },
    { id: 'spotify', name: 'Spotify' },
    { id: 'twitch', name: 'Twitch' },
    { id: 'discord', name: 'Discord' },
    { id: 'shopee', name: 'Shopee' },
    { id: 'lazada', name: 'Lazada' },
    { id: 'kick', name: 'Kick' },
    { id: 'rumble', name: 'Rumble' },
  ];

  const platforms = useMemo(() => {
    return staticPlatforms.filter((p) => {
      if (p.id === 'all') return true;
      return (services || []).some((s) => s.isActive && s.platform === p.id);
    });
  }, [services]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    (services || []).forEach((s) => {
      if (!s.isActive) return;
      if (selectedPlatform === 'all' || s.platform === selectedPlatform) {
        const simplified = getSimplifiedCategory(s.category);
        counts.set(simplified, (counts.get(simplified) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [services, selectedPlatform]);

  const filteredServices = useMemo(() => {
    let list = (services || []).filter((s) => {
      if (!s.isActive) return false;
      const cleanName = (s.name || '').trim();
      if (!/[a-zA-Z0-9]/.test(cleanName) || /^[-=_*~.\s]{3,}$/.test(cleanName)) return false;
      if (selectedPlatform !== 'all' && s.platform !== selectedPlatform) return false;
      if (selectedCategory !== 'all' && getSimplifiedCategory(s.category) !== selectedCategory) return false;
      if (catalogMode === 'recommended' && !s.isRecommended) return false;
      if (deferredSearch.trim()) {
        const q = deferredSearch.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.id.toString().includes(q) ||
          (s.description && s.description.toLowerCase().includes(q))
        );
      }
      return true;
    });

    if (catalogMode === 'cheapest') {
      list = [...list].sort((a, b) => a.ratePer1000 - b.ratePer1000);
    } else if (catalogMode === 'fastest') {
      const sortMins = (s: SMMService) => {
        if (s.avgCompletionMinutes !== undefined) return s.avgCompletionMinutes;
        if (s.avgSource === 'pending') return 99999;
        if (s.avgSource === 'manual') return 50000;
        return s.estimatedMinutes ?? 99999;
      };
      list = [...list].sort((a, b) => sortMins(a) - sortMins(b));
    } else if (catalogMode === 'recommended') {
      list = [...list].sort(
        (a, b) => (b.totalOrdersCount ?? 0) - (a.totalOrdersCount ?? 0) || a.ratePer1000 - b.ratePer1000
      );
    }

    return list;
  }, [services, selectedPlatform, selectedCategory, catalogMode, deferredSearch]);

  const handleFilterChange = (platform: Platform | 'all') => {
    soundManager.playPop();
    setSelectedPlatform(platform);
    setSelectedCategory('all');
    setVisibleCount(12);
  };

  const visibleServices = useMemo(() => {
    return filteredServices.slice(0, visibleCount);
  }, [filteredServices, visibleCount]);

  const hasMore = visibleCount < filteredServices.length;

  const surfaceCls = isLight
    ? 'bg-white/95 border-purple-200 text-slate-900'
    : 'bg-[#0e081a]/95 border-purple-500/35 text-slate-100';

  return (
    <div className="space-y-5 max-w-7xl mx-auto px-1 sm:px-0">
      {/* Showcase Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className={`relative overflow-hidden chamfer-panel neon-frame-glow border p-5 sm:p-6 shadow-2xl ${
          isLight
            ? 'bg-gradient-to-br from-purple-50 via-white to-violet-100 border-purple-200 text-slate-900'
            : 'bg-gradient-to-br from-[#0e081a] via-[#150a28] to-[#080410] border-purple-500/40 text-white'
        }`}
      >
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ChibiAvatar type="sakura" size="md" animated />
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-purple-300 mb-1">
                <Crown className="w-3.5 h-3.5 text-purple-400" />
                <span>SMM Rate Catalog</span>
                {insights?.globalAvgMinutes != null && (
                  <>
                    <span className="text-purple-500">·</span>
                    <span className="tabular-nums text-emerald-400">
                      Avg Speed {Math.round(insights.globalAvgMinutes)} mins
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <h1 className={`font-display text-xl sm:text-2xl font-black tracking-wide ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Services & Live Rates ({filteredServices.length.toLocaleString()})
                </h1>
                <span className="slash-accent hidden sm:inline-block" aria-hidden="true" />
              </div>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Curated per-platform picks, measured average minutes, and direct refill routing.
              </p>
            </div>
          </div>

          {/* 4-Mode Catalog Selector */}
          <div className={`grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-2xl border w-full lg:w-auto ${
            isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#07040e]/90 border-purple-500/30'
          }`}>
            {[
              { id: 'all' as const, label: 'All Services', icon: Sparkles },
              { id: 'recommended' as const, label: 'Recommended', icon: TrendingUp },
              { id: 'cheapest' as const, label: 'Cheapest', icon: Tag },
              { id: 'fastest' as const, label: 'Fastest Avg', icon: Zap },
            ].map((mode) => {
              const Icon = mode.icon;
              const active = catalogMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setCatalogMode(mode.id);
                    setVisibleCount(12);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white shadow-md shadow-purple-600/30'
                      : isLight
                        ? 'text-slate-700 hover:bg-purple-100'
                        : 'text-slate-300 hover:text-white hover:bg-purple-500/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Filter Controls Bar (Zero Native Select Dialogs) */}
      <div className={`${surfaceCls} border rounded-3xl p-4 shadow-xl space-y-3`}>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {platforms.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleFilterChange(p.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 border cursor-pointer ${
                selectedPlatform === p.id
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white border-cyan-300/60 shadow-md'
                  : isLight
                    ? 'bg-purple-50/80 border-purple-100 text-slate-700 hover:bg-purple-100'
                    : 'bg-[#140c26] border-purple-500/20 text-slate-300 hover:border-purple-400/50 hover:text-white'
              }`}
            >
              {p.id !== 'all' && <PlatformIcon platform={p.id} size={14} />}
              <span>{p.name}</span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-purple-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search service name, category, or ID #..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(12);
            }}
            className={`w-full ${
              isLight
                ? 'bg-purple-50/50 border-purple-200 text-slate-900 placeholder-slate-400'
                : 'bg-[#080511] border-purple-500/30 text-slate-100 placeholder-slate-500'
            } border rounded-2xl pl-10 pr-3 py-2.5 text-xs focus:outline-none focus:border-cyan-400`}
          />
        </div>

        {availableCategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              type="button"
              onClick={() => {
                soundManager.playPop();
                setSelectedCategory('all');
                setVisibleCount(12);
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                  : isLight
                    ? 'bg-purple-50 border-purple-200 text-slate-700 hover:bg-purple-100'
                    : 'bg-[#080511] border-purple-500/25 text-slate-300 hover:border-purple-400/50'
              }`}
            >
              All Types
            </button>
            {availableCategories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setSelectedCategory(cat.name);
                  setVisibleCount(12);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                    : isLight
                      ? 'bg-purple-50 border-purple-200 text-slate-700 hover:bg-purple-100'
                      : 'bg-[#080511] border-purple-500/25 text-slate-300 hover:border-purple-400/50'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Services List */}
      <div className="space-y-3">
        {visibleServices.length === 0 ? (
          <div className={`${surfaceCls} border rounded-3xl p-10 text-center space-y-3`}>
            <ChibiAvatar type="neko" size="lg" animated />
            <div className={`text-sm font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>No Services Found</div>
            <p className={`text-xs max-w-sm mx-auto ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              Adjust your search query, choose another platform, or reset filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedPlatform('all');
                setSelectedCategory('all');
                setSearchQuery('');
                setCatalogMode('all');
                setVisibleCount(12);
              }}
              className="px-4 py-2 bg-purple-600/20 text-purple-300 border border-purple-500/40 rounded-xl text-xs font-bold hover:bg-purple-600 hover:text-white transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleServices.map((s) => (
              <div
                key={s.id}
                className={`chamfer-panel border p-4 sm:p-5 shadow-lg transition-colors ${
                  s.isRecommended
                    ? isLight
                      ? 'bg-white border-amber-300 hover:border-purple-400 text-slate-900'
                      : 'bg-[#100920] border-purple-400/45 hover:border-cyan-400/70 text-slate-100'
                    : isLight
                      ? 'bg-white/95 border-purple-200 hover:border-purple-400 text-slate-900'
                      : 'bg-[#0e081a]/95 border-purple-500/25 hover:border-cyan-400/60 text-slate-100'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {/* Info Block */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold">
                      <span className="font-mono text-cyan-300 tabular-nums">#{s.id}</span>
                      <span className="text-purple-600">·</span>
                      <span className="uppercase tracking-wider flex items-center gap-1.5">
                        <PlatformIcon platform={s.platform} size={13} />
                        <span>{s.platform}</span>
                      </span>
                      <span className="text-purple-600">·</span>
                      <span className="flex items-center gap-1 text-cyan-300 tabular-nums">
                        <Clock className="w-3 h-3 text-cyan-400" />
                        <span>{s.avgCompletionText || s.averageTime || `~${s.estimatedMinutes ?? 15} mins`}</span>
                      </span>
                      {s.refillAvailable && (
                        <>
                          <span className="text-purple-600">·</span>
                          <span className="flex items-center gap-1 text-emerald-400">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Auto Refill</span>
                          </span>
                        </>
                      )}
                      {s.isRecommended && (
                        <>
                          <span className="text-purple-600">·</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px]">
                            {s.recommendReason || 'Recommended'}
                          </span>
                        </>
                      )}
                      {s.isCheapest && (
                        <>
                          <span className="text-purple-600">·</span>
                          <span className="text-emerald-300">Lowest Rate</span>
                        </>
                      )}
                      {s.isFastest && (
                        <>
                          <span className="text-purple-600">·</span>
                          <span className="text-purple-300">Fastest Avg</span>
                        </>
                      )}
                    </div>

                    <h3 className={`font-black text-sm break-words leading-snug ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {cleanServiceText(s.name)}
                    </h3>

                    <div className={`flex flex-wrap items-center gap-x-2 text-[11px] font-medium ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {s.category && <span>{cleanServiceText(s.category)}</span>}
                      {typeof s.completedSamples === 'number' && s.completedSamples > 0 && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">{s.completedSamples} measured runs</span>
                        </>
                      )}
                      {typeof s.successRate === 'number' && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums text-emerald-400">{s.successRate}% success</span>
                        </>
                      )}
                    </div>

                    {s.description && (
                      <p
                        className={`text-[11px] leading-relaxed p-2.5 rounded-xl border mt-1.5 ${
                          isLight
                            ? 'bg-purple-50/50 border-purple-100 text-slate-700'
                            : 'bg-[#080511]/80 border-purple-500/20 text-slate-300'
                        }`}
                      >
                        {cleanServiceText(s.description)}
                      </p>
                    )}
                  </div>

                  {/* Pricing & Action */}
                  <div
                    className={`flex sm:flex-col items-center sm:items-end justify-between sm:justify-center pt-2.5 sm:pt-0 border-t sm:border-t-0 ${
                      isLight ? 'border-purple-100' : 'border-purple-500/20'
                    } shrink-0 gap-2`}
                  >
                    <div className="text-left sm:text-right">
                      <div className={`text-[10px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-purple-300/80'}`}>
                        Rate / 1K
                      </div>
                      <div className="text-lg sm:text-xl font-black text-emerald-400 font-mono tabular-nums">
                        ₱{s.ratePer1000.toFixed(2)}
                      </div>
                      <div className={`text-[10px] font-mono tabular-nums ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        Min {s.min.toLocaleString()} · Max {s.max.toLocaleString()}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        onSelectServiceForOrder(s.id);
                      }}
                      className="px-4 py-2.5 bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white font-black text-xs rounded-xl shadow-lg shadow-purple-600/25 transition-all flex items-center gap-1.5 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer neon-cta-glow"
                    >
                      <Zap className="w-3.5 h-3.5 text-cyan-200" />
                      <span>Order Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className={`${surfaceCls} border rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3`}>
          <div className={`text-xs font-medium tabular-nums ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
            Showing <strong className="text-purple-400">{visibleServices.length}</strong> of{' '}
            <strong className={isLight ? 'text-slate-900' : 'text-white'}>{filteredServices.length}</strong> active services
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {hasMore && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setVisibleCount((prev) => prev + 12);
                  }}
                  className="flex-1 sm:flex-initial px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-lg shadow-purple-600/25 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>View More (+12 Services)</span>
                </button>

                {filteredServices.length > 24 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setVisibleCount(filteredServices.length);
                    }}
                    className={`px-4 py-2.5 ${
                      isLight
                        ? 'bg-purple-50 hover:bg-purple-100 text-slate-800 border-purple-200'
                        : 'bg-[#140c26] hover:bg-purple-500/20 text-slate-200 border-purple-500/30'
                    } border font-bold text-xs rounded-xl transition whitespace-nowrap shrink-0 cursor-pointer`}
                  >
                    Show All
                  </button>
                )}
              </>
            )}

            {!hasMore && filteredServices.length > 12 && (
              <div className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>All {filteredServices.length} services loaded</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

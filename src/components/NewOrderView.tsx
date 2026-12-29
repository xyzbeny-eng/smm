import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Zap,
  Info,
  Clock,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Copy,
  Flame,
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  TrendingUp,
  UserCheck,
  X,
  Search,
  Check,
  MessageSquare,
  Heart,
  Eye,
  Share2,
  Users,
  UserPlus,
  Crown,
  Headphones,
  Gem,
  Star,
  Award,
  Timer,
  MousePointerClick,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SMMService, Platform, User, SMMOrder, ServiceInsights, SiteConfig } from '../types';
import { PlatformIcon } from './PlatformLogos';
import { AnimeMotionBanner } from './AnimeMotionBanner';
import { soundManager } from '../utils/audio';
import { ThemeConfig } from '../utils/theme';

interface NewOrderViewProps {
  services: SMMService[];
  insights?: ServiceInsights | null;
  user: User | null;
  siteConfig?: SiteConfig | null;
  preselectedServiceId?: number | null;
  onSubmitOrder?: (serviceId: number, link: string, quantity: number) => Promise<SMMOrder | boolean | null>;
  onPlaceOrder?: (serviceId: number, link: string, quantity: number) => Promise<SMMOrder | boolean | null>;
  onNavigateAddFunds?: () => void;
  onOpenAddFunds?: () => void;
  onOpenOrders?: () => void;
  onOpenAuth?: () => void;
  themeConfig?: ThemeConfig;
}

const POSTER_IMAGE_URL = '/assets/aistudio/bb19f684-ebc2-4f33-9bf6-cad8a970a680_87bf516f.png';

const VioletButterfly: React.FC<{ className?: string; delay?: string }> = ({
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

const cleanDesc = (text?: string): string => {
  if (!text) return '';
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const formatAvgSpeedLabel = (svc?: SMMService): string => {
  if (!svc) return 'Select service';
  if (svc.avgCompletionText) return svc.avgCompletionText;
  if (svc.averageTime) return svc.averageTime;
  const mins = svc.avgCompletionMinutes ?? svc.estimatedMinutes;
  if (typeof mins === 'number' && mins > 0) {
    if (mins < 60) return `~${Math.round(mins)} mins / 1K`;
    if (mins < 1440) return `~${parseFloat((mins / 60).toFixed(1))} hrs / 1K`;
    return `~${parseFloat((mins / 1440).toFixed(1))} days`;
  }
  return 'Awaiting order avg';
};

const getAvgSourceBadge = (svc?: SMMService): string => {
  if (!svc) return '';
  if (svc.avgSource === 'telemetry') return 'Live Orders';
  if (svc.avgSource === 'provider_api') return 'Provider API';
  if (svc.avgSource === 'api_specs') return svc.specSpeedLabel || 'From API Specs';
  if (svc.avgSource === 'manual') return 'Manual Queue';
  if (svc.avgSource === 'pending') return 'API N/A (Needs Orders)';
  return svc.specSpeedLabel || 'API Specs';
};

const getSortableSpeedMinutes = (svc: SMMService): number => {
  if (svc.avgCompletionMinutes !== undefined) return svc.avgCompletionMinutes;
  if (svc.avgSource === 'pending') return 99999;
  if (svc.avgSource === 'manual') return 50000;
  return svc.estimatedMinutes ?? 99999;
};

const computeBestPickScore = (svc: SMMService): number => {
  const mins = getSortableSpeedMinutes(svc);
  const speedScore =
    svc.avgSource === 'pending'
      ? -15
      : svc.avgSource === 'manual'
      ? -5
      : Math.max(0, 45 - Math.min(45, mins * 0.45));
  const recBonus = svc.isRecommended ? 35 : 0;
  const refillBonus = svc.refillAvailable ? 22 : 0;
  const priceScore = Math.max(0, 22 - Math.log10(Math.max(1, svc.ratePer1000)) * 7);
  return recBonus + speedScore + refillBonus + priceScore;
};

const formatQuantityEtaLabel = (svc: SMMService, qty: number): string | null => {
  if (!qty || qty <= 0) return null;
  if (svc.avgSource === 'manual') return 'Manual queue (1–6 hrs)';
  if (svc.avgSource === 'pending') return 'Awaiting live order telemetry';
  if (svc.avgCompletionMinutes !== undefined) {
    const m = Math.max(1, Math.round(svc.avgCompletionMinutes));
    return `~${m} mins (real order avg)`;
  }
  const baseBench = svc.estimatedMinutes;
  const benchQty = svc.avgBenchmarkQty || 1000;
  if (!baseBench || baseBench <= 0) return null;
  if ((svc.specSpeedLabel || '').toLowerCase().includes('live stream')) {
    return svc.avgCompletionText || null;
  }
  // Scale delivery duration accurately relative to catalog benchmark (100 vs 1K)
  const scaled = Math.max(1, Math.round((baseBench * qty) / benchQty));
  if (scaled < 60) return `~${scaled} min${scaled > 1 ? 's' : ''} for ${qty.toLocaleString()}`;
  if (scaled < 1440) {
    const hrs = parseFloat((scaled / 60).toFixed(1));
    return `~${hrs} hr${hrs > 1 ? 's' : ''} for ${qty.toLocaleString()}`;
  }
  const days = parseFloat((scaled / 1440).toFixed(1));
  return `~${days} day${days > 1 ? 's' : ''} for ${qty.toLocaleString()}`;
};

export const NewOrderView: React.FC<NewOrderViewProps> = ({
  services = [],
  insights,
  user,
  siteConfig,
  preselectedServiceId,
  onSubmitOrder,
  onPlaceOrder,
  onNavigateAddFunds,
  onOpenAddFunds,
  onOpenOrders,
  onOpenAuth,
  themeConfig,
}) => {
  const isLight = themeConfig?.isLight || false;
  const submitHandler = onSubmitOrder || onPlaceOrder;
  const addFundsHandler = onNavigateAddFunds || onOpenAddFunds;

  const orderFormRef = useRef<HTMLDivElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);

  const [showcaseMode, setShowcaseMode] = useState<'ratelist' | 'recommended' | 'cheapest' | 'fastest'>('ratelist');
  const [showcasePlatformFilter, setShowcasePlatformFilter] = useState<Platform | 'all'>('all');
  const [showAllPlatformsInRateList, setShowAllPlatformsInRateList] = useState(false);

  const [selectedPlatform, setSelectedPlatform] = useState<Platform | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedServiceId, setSelectedServiceId] = useState<number>(
    preselectedServiceId || (services || [])[0]?.id || 101
  );
  const [link, setLink] = useState('');
  const [quantity, setQuantity] = useState<number | ''>(1000);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successOrder, setSuccessOrder] = useState<SMMOrder | null>(null);
  const [posterImageFailed, setPosterImageFailed] = useState(false);

  // Category & Service Full Interactive Studio Modal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const deferredModalSearch = useDeferredValue(modalSearch);
  const [modalPlatform, setModalPlatform] = useState<Platform | 'all'>('all');
  const [modalCategory, setModalCategory] = useState<string>('all');
  const [modalStep, setModalStep] = useState<'platform' | 'category' | 'service'>('platform');
  const [modalSelectedCategoryName, setModalSelectedCategoryName] = useState<string>('');
  const [modalVisibleCount, setModalVisibleCount] = useState<number>(16);
  const [modalSelectedReaction, setModalSelectedReaction] = useState<string>('all');
  const [modalSortMode, setModalSortMode] = useState<'recommended' | 'best' | 'cheapest' | 'fastest'>('recommended');

  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showServiceDetailModal, setShowServiceDetailModal] = useState(false);

  useEffect(() => {
    if (preselectedServiceId) {
      const target = (services || []).find((s) => s.id === preselectedServiceId);
      if (target) {
        setSelectedPlatform(target.platform);
        setSelectedCategory(target.category);
        setSelectedServiceId(target.id);
        setQuantity(Math.min(target.max, Math.max(target.min || 100, 1000)));
      }
    }
  }, [preselectedServiceId, services]);

  useEffect(() => {
    setModalVisibleCount(16);
    setModalSelectedReaction('all');
  }, [modalPlatform, modalCategory, modalSearch, modalStep, modalSortMode]);

  const activeServices = useMemo(
    () =>
      (services || []).filter((s) => {
        if (!s.isActive) return false;
        const name = (s.name || '').trim();
        return /[a-zA-Z0-9]/.test(name) && !/^[-=_*~.\s]{3,}$/.test(name);
      }),
    [services]
  );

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
    return cat.replace(/\[.*?\]/g, '').replace(/\(.*?\)/g, '').trim();
  };

  const getPlatformServiceCount = (platId: string) => {
    if (platId === 'all') return activeServices.length;
    return activeServices.filter((s) => s.platform === platId).length;
  };

  const formatCount = (count: number): string => {
    if (count >= 1000) return (count / 1000).toFixed(1).replace('.0', '') + 'K';
    return count.toString();
  };

  const staticPlatforms: { id: Platform | 'all'; name: string }[] = [
    { id: 'all', name: 'All Socials' },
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
      return activeServices.some((s) => s.platform === p.id);
    });
  }, [activeServices]);

  const filteredServices = useMemo(() => {
    return activeServices
      .filter((s) => {
        if (selectedPlatform !== 'all' && s.platform !== selectedPlatform) return false;
        if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
        return true;
      })
      .sort((a, b) => a.ratePer1000 - b.ratePer1000);
  }, [activeServices, selectedPlatform, selectedCategory]);

  const categoryDetails = useMemo(() => {
    const map = new Map<string, { category: string; platform: Platform | 'other'; count: number }>();
    activeServices.forEach((s) => {
      if (selectedPlatform !== 'all' && s.platform !== selectedPlatform) return;
      if (!s.category) return;
      const existing = map.get(s.category);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(s.category, { category: s.category, platform: s.platform || 'other', count: 1 });
      }
    });
    return Array.from(map.values());
  }, [activeServices, selectedPlatform]);

  const availableCategories = useMemo(() => categoryDetails.map((c) => c.category), [categoryDetails]);

  const selectedService = useMemo(() => {
    return (
      activeServices.find((s) => s.id === selectedServiceId) ||
      filteredServices[0] ||
      activeServices[0]
    );
  }, [activeServices, selectedServiceId, filteredServices]);

  useEffect(() => {
    if (selectedService && (!quantity || (typeof quantity === 'number' && quantity < selectedService.min))) {
      setQuantity(Math.min(selectedService.max, Math.max(selectedService.min || 100, 1000)));
    }
  }, [selectedService?.id]);

  const isDisplayableService = (s: SMMService) => {
    const name = (s.name || '').trim();
    return /[a-zA-Z0-9]/.test(name) && !/^[-=_*~.\s]{3,}$/.test(name);
  };

  // Poster Rate List Platform Groups (4-card 2x2 mobile / 4-col desktop grid + expandable)
  const posterPlatformGroups = useMemo(() => {
    const preferredOrder: Platform[] = ['facebook', 'tiktok', 'instagram', 'youtube', 'telegram', 'twitter'];
    const platformTitles: Record<string, string> = {
      facebook: 'FACEBOOK',
      tiktok: 'TIKTOK',
      instagram: 'INSTAGRAM',
      youtube: 'YOUTUBE',
      telegram: 'TELEGRAM',
      twitter: 'TWITTER / X',
      spotify: 'SPOTIFY',
      twitch: 'TWITCH',
      discord: 'DISCORD',
      shopee: 'SHOPEE',
      lazada: 'LAZADA',
      kick: 'KICK',
      rumble: 'RUMBLE',
    };

    const grouped: { platform: Platform; title: string; items: SMMService[] }[] = [];
    const availablePlats = Array.from(new Set(activeServices.map((s) => s.platform))) as Platform[];
    const orderedPlats = [
      ...preferredOrder.filter((p) => availablePlats.includes(p)),
      ...availablePlats.filter((p) => !preferredOrder.includes(p)),
    ];

    const visiblePlats = showAllPlatformsInRateList ? orderedPlats : orderedPlats.slice(0, 4);

    visiblePlats.forEach((plat) => {
      const platServices = activeServices.filter((s) => s.platform === plat && isDisplayableService(s));
      const sorted = [...platServices].sort((a, b) => {
        if (Boolean(a.isRecommended) !== Boolean(b.isRecommended)) return a.isRecommended ? -1 : 1;
        return a.ratePer1000 - b.ratePer1000;
      });
      if (sorted.length > 0) {
        grouped.push({
          platform: plat,
          title: platformTitles[plat] || plat.toUpperCase(),
          items: sorted.slice(0, 3),
        });
      }
    });

    return grouped;
  }, [activeServices, showAllPlatformsInRateList]);

  const recommendedList = useMemo(() => {
    const cleanPool = activeServices.filter(
      (s) => isDisplayableService(s) && (showcasePlatformFilter === 'all' || s.platform === showcasePlatformFilter)
    );
    const recs = cleanPool.filter((s) => s.isRecommended);
    if (showcasePlatformFilter !== 'all') {
      if (recs.length >= 6) return recs.slice(0, 6);
      const recIds = new Set(recs.map((r) => r.id));
      const extras = [...cleanPool]
        .filter((s) => !recIds.has(s.id))
        .sort((a, b) => computeBestPickScore(b) - computeBestPickScore(a));
      return [...recs, ...extras].slice(0, 6);
    }
    if (recs.length > 0) {
      // Balanced mix across platforms (up to 6) when viewing All
      const picked: SMMService[] = [];
      const seenPlat = new Set<Platform>();
      for (const r of recs) {
        if (picked.length >= 6) break;
        if (!seenPlat.has(r.platform)) {
          seenPlat.add(r.platform);
          picked.push(r);
        }
      }
      for (const r of recs) {
        if (picked.length >= 6) break;
        if (!picked.some((p) => p.id === r.id)) picked.push(r);
      }
      return picked;
    }
    return [...cleanPool].sort((a, b) => computeBestPickScore(b) - computeBestPickScore(a)).slice(0, 6);
  }, [activeServices, showcasePlatformFilter]);

  const cheapestList = useMemo(() => {
    return activeServices
      .filter((s) => isDisplayableService(s) && (showcasePlatformFilter === 'all' || s.platform === showcasePlatformFilter))
      .sort((a, b) => a.ratePer1000 - b.ratePer1000)
      .slice(0, 6);
  }, [activeServices, showcasePlatformFilter]);

  const fastestList = useMemo(() => {
    return activeServices
      .filter(
        (s) =>
          isDisplayableService(s) &&
          s.avgSource !== 'pending' &&
          s.avgSource !== 'manual' &&
          (showcasePlatformFilter === 'all' || s.platform === showcasePlatformFilter)
      )
      .sort((a, b) => getSortableSpeedMinutes(a) - getSortableSpeedMinutes(b))
      .slice(0, 6);
  }, [activeServices, showcasePlatformFilter]);

  // Quick 1-click best-pick shortcuts for active platform inside Order Form
  const quickBestInPlatform = useMemo(() => {
    const pool = activeServices.filter((s) => selectedPlatform === 'all' || s.platform === selectedPlatform);
    if (pool.length === 0) return null;
    const cheapest = [...pool].sort((a, b) => a.ratePer1000 - b.ratePer1000)[0];
    const fastest = [...pool].sort((a, b) => getSortableSpeedMinutes(a) - getSortableSpeedMinutes(b))[0];
    const recommended = pool.find((s) => s.isRecommended) || cheapest;
    return { cheapest, fastest, recommended };
  }, [activeServices, selectedPlatform]);

  const pickServiceAndFocusOrder = (svc: SMMService) => {
    soundManager.playPop();
    setSelectedPlatform(svc.platform);
    setSelectedCategory(svc.category);
    setSelectedServiceId(svc.id);
    setQuantity(Math.min(svc.max, Math.max(svc.min || 100, 1000)));
    setSuccessOrder(null);
    setErrorMessage('');
    orderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => linkInputRef.current?.focus(), 350);
  };

  const openPickerModal = (startStep: 'platform' | 'category' | 'service' = 'platform') => {
    soundManager.playPop();
    if (startStep === 'platform') {
      setModalPlatform('all');
      setModalSelectedCategoryName('');
    } else {
      const targetPlat = selectedPlatform === 'all' ? selectedService?.platform || 'facebook' : selectedPlatform;
      setModalPlatform(targetPlat);
      setModalSelectedCategoryName(
        startStep === 'category' ? '' : selectedCategory !== 'all' ? getSimplifiedCategory(selectedCategory) : ''
      );
    }
    setModalCategory('all');
    setModalStep(startStep);
    setIsCategoryModalOpen(true);
  };

  // Modal helpers
  const modalCategoriesForPlatform = useMemo(() => {
    if (modalPlatform === 'all') return [];
    const map = new Map<string, { name: string; count: number; minRate: number }>();
    activeServices.forEach((s) => {
      if (s.platform !== modalPlatform) return;
      const simplified = getSimplifiedCategory(s.category);
      const existing = map.get(simplified);
      if (existing) {
        existing.count += 1;
        existing.minRate = Math.min(existing.minRate, s.ratePer1000);
      } else {
        map.set(simplified, { name: simplified, count: 1, minRate: s.ratePer1000 });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [activeServices, modalPlatform]);

  const modalFilteredServices = useMemo(() => {
    let list = activeServices.filter((s) => {
      if (modalPlatform !== 'all' && s.platform !== modalPlatform) return false;
      if (modalCategory !== 'all' && s.category !== modalCategory) return false;
      if (modalSelectedCategoryName && getSimplifiedCategory(s.category) !== modalSelectedCategoryName && modalStep === 'service') {
        return false;
      }
      if (deferredModalSearch.trim() !== '') {
        const q = deferredModalSearch.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.id.toString() === q
        );
      }
      return true;
    });

    if (modalSortMode === 'cheapest') {
      list = [...list].sort((a, b) => a.ratePer1000 - b.ratePer1000);
    } else if (modalSortMode === 'fastest') {
      list = [...list].sort((a, b) => getSortableSpeedMinutes(a) - getSortableSpeedMinutes(b));
    } else if (modalSortMode === 'recommended') {
      list = [...list].sort((a, b) => {
        if (Boolean(a.isRecommended) !== Boolean(b.isRecommended)) return a.isRecommended ? -1 : 1;
        return computeBestPickScore(b) - computeBestPickScore(a);
      });
    } else {
      list = [...list].sort((a, b) => computeBestPickScore(b) - computeBestPickScore(a));
    }

    return list;
  }, [activeServices, modalPlatform, modalCategory, modalSelectedCategoryName, modalStep, deferredModalSearch, modalSortMode]);

  const availableReactionTypes = useMemo(() => {
    if (modalSelectedCategoryName !== 'Reactions') return [];
    const list = [
      { key: 'likes', name: 'Likes', emoji: '👍' },
      { key: 'love', name: 'Love', emoji: '❤️' },
      { key: 'care', name: 'Care', emoji: '🤗' },
      { key: 'haha', name: 'Haha', emoji: '😂' },
      { key: 'wow', name: 'Wow', emoji: '😲' },
      { key: 'sad', name: 'Sad', emoji: '😢' },
      { key: 'angry', name: 'Angry', emoji: '😡' },
    ];
    return list
      .map((item) => {
        const count = modalFilteredServices.filter((s) => {
          const n = s.name.toLowerCase();
          if (item.key === 'likes') return n.includes('👍') || n.includes('like');
          if (item.key === 'love') return n.includes('❤️') || n.includes('love');
          if (item.key === 'care') return n.includes('🤗') || n.includes('care');
          if (item.key === 'haha') return n.includes('😂') || n.includes('😆') || n.includes('haha');
          if (item.key === 'wow') return n.includes('😲') || n.includes('wow');
          if (item.key === 'sad') return n.includes('😢') || n.includes('sad');
          if (item.key === 'angry') return n.includes('😡') || n.includes('angry');
          return false;
        }).length;
        return { ...item, count };
      })
      .filter((item) => item.count > 0);
  }, [modalFilteredServices, modalSelectedCategoryName]);

  const reactionFilteredServices = useMemo(() => {
    if (modalSelectedCategoryName !== 'Reactions' || modalSelectedReaction === 'all') {
      return modalFilteredServices;
    }
    return modalFilteredServices.filter((s) => {
      const n = s.name.toLowerCase();
      if (modalSelectedReaction === 'likes') return n.includes('👍') || n.includes('like');
      if (modalSelectedReaction === 'love') return n.includes('❤️') || n.includes('love');
      if (modalSelectedReaction === 'care') return n.includes('🤗') || n.includes('care');
      if (modalSelectedReaction === 'haha') return n.includes('😂') || n.includes('😆') || n.includes('haha');
      if (modalSelectedReaction === 'wow') return n.includes('😲') || n.includes('wow');
      if (modalSelectedReaction === 'sad') return n.includes('😢') || n.includes('sad');
      if (modalSelectedReaction === 'angry') return n.includes('😡') || n.includes('angry');
      return false;
    });
  }, [modalFilteredServices, modalSelectedReaction, modalSelectedCategoryName]);

  const slicedModalServices = useMemo(
    () => reactionFilteredServices.slice(0, modalVisibleCount),
    [reactionFilteredServices, modalVisibleCount]
  );

  const quickPresets = useMemo(() => {
    const min = selectedService?.min || 100;
    const baseList = [min, 100, 250, 500, 1000, 2500, 5000, 10000, 25000];
    const unique = Array.from(
      new Set(baseList.filter((val) => val >= min && val <= (selectedService?.max || 1000000)))
    ).sort((a, b) => a - b);
    return unique.length > 0 ? unique.slice(0, 7) : [min];
  }, [selectedService]);

  const calculateCharge = () => {
    if (!selectedService) return 0;
    const numQty = typeof quantity === 'number' ? quantity : 0;
    if (numQty <= 0) return 0;
    let rate = selectedService.ratePer1000;
    const discountPercent =
      user?.role === 'admin'
        ? Math.max(user?.customDiscount || 0, siteConfig?.adminDiscountRate || 15)
        : user?.customDiscount || 0;
    if (discountPercent > 0) rate = rate * (1 - discountPercent / 100);
    return (numQty / 1000) * rate;
  };

  const currentCharge = calculateCharge();
  const hasEnoughBalance = user ? user.balance >= currentCharge : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessOrder(null);

    if (!user) {
      if (onOpenAuth) onOpenAuth();
      setErrorMessage('Please sign in or register first to place an order.');
      return;
    }

    if (!link.trim()) {
      setErrorMessage('Target URL or username link is required.');
      linkInputRef.current?.focus();
      return;
    }

    if (!selectedService) {
      setErrorMessage('Please select an active service.');
      return;
    }

    const numQty = typeof quantity === 'number' ? quantity : 0;
    if (!numQty || numQty < selectedService.min || numQty > selectedService.max) {
      setErrorMessage(
        `Quantity must be between ${selectedService.min.toLocaleString()} and ${selectedService.max.toLocaleString()}.`
      );
      return;
    }

    if (!hasEnoughBalance) {
      setErrorMessage(
        `Insufficient balance. Required: ₱${currentCharge.toFixed(2)}, Available: ₱${user.balance.toFixed(2)}.`
      );
      return;
    }

    setLoading(true);
    soundManager.playPop();

    try {
      const res = submitHandler ? await submitHandler(selectedService.id, link.trim(), numQty) : null;
      if (res && typeof res === 'object') {
        soundManager.playSuccessChime();
        setSuccessOrder(res);
        setLink('');
      } else if (res === true) {
        soundManager.playSuccessChime();
        setSuccessOrder({
          id: 'QUEUED',
          userId: user.id,
          username: user.username,
          serviceId: selectedService.id,
          serviceName: selectedService.name,
          platform: selectedService.platform,
          link: link.trim(),
          quantity: numQty,
          charge: currentCharge,
          startCount: 0,
          remains: numQty,
          status: 'Processing',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          estimatedMinutes: selectedService.avgCompletionMinutes ?? selectedService.estimatedMinutes ?? 15,
          mode: 'single',
        });
        setLink('');
      } else {
        setErrorMessage('Order placement failed. Check your balance and target link.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred while submitting the order.');
    } finally {
      setLoading(false);
    }
  };

  const dynamicLinkPlaceholder = useMemo(() => {
    const activePlat = selectedService?.platform || (selectedPlatform !== 'all' ? selectedPlatform : 'other');
    const p = (activePlat || '').toLowerCase();
    if (p === 'tiktok') return 'https://www.tiktok.com/@username/video/1234567890 or @username';
    if (p === 'instagram') return 'https://www.instagram.com/p/C123456789/ or https://instagram.com/username';
    if (p === 'facebook') return 'https://www.facebook.com/username/posts/1234567890 or Page Link';
    if (p === 'youtube') return 'https://www.youtube.com/watch?v=dQw4w9WgXcQ or Channel Link';
    if (p === 'telegram') return 'https://t.me/channel_name/123 or @username';
    if (p === 'twitter') return 'https://x.com/username/status/1234567890';
    return 'https://www.platform.com/your-target-link or Username';
  }, [selectedService?.platform, selectedPlatform]);

  const panelName = siteConfig?.siteName || 'Boostingservices';

  // Derive realistic fast-tier average across active catalog if no completed samples yet
  const panelSpeedDisplay = useMemo(() => {
    if (insights?.globalAvgMinutes != null) {
      return `${Math.round(insights.globalAvgMinutes)} mins real avg`;
    }
    if (fastestList.length > 0) {
      const fastVals = fastestList
        .slice(0, 4)
        .map((s) => s.estimatedMinutes ?? 5)
        .filter((v) => v > 0);
      if (fastVals.length > 0) {
        const fastAvg = Math.max(1, Math.round(fastVals.reduce((a, b) => a + b, 0) / fastVals.length));
        return `From ~${fastAvg} min${fastAvg > 1 ? 's' : ''}`;
      }
    }
    return 'Per-service speed';
  }, [insights?.globalAvgMinutes, fastestList]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ============================================================
          NEON ANIME POSTER HERO & INTERACTIVE RATE LIST SHOWCASE
      ============================================================ */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={`relative overflow-hidden rounded-3xl border neon-frame-glow ${
          isLight
            ? 'bg-gradient-to-br from-white via-purple-50 to-indigo-50 border-purple-200 shadow-xl'
            : 'bg-[#06030c] border-purple-500/45 shadow-[0_28px_90px_-20px_rgba(147,51,234,0.55)]'
        }`}
      >
        {/* Ambient Cyber-Anime Aura inside Hero (radial gradients — zero GPU blur filter cost) */}
        {!isLight && (
          <>
            <div
              className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(147,51,234,0.28) 0%, transparent 70%)' }}
            />
            <div
              className="pointer-events-none absolute bottom-0 right-1/3 w-[420px] h-72 rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.16) 0%, transparent 70%)' }}
            />
          </>
        )}

        {/* BENTO ROW 1: TOP ANIMATED ANIME COVER + GUARANTEES (8 COLS) | BRAND & CONTROLS TILE (4 COLS) */}
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 border-b border-purple-500/25">
          <div className="lg:col-span-8 flex flex-col justify-between bg-[#090412]">
            <div className="relative w-full aspect-[8/3] overflow-hidden border-b border-purple-500/35">
              {!posterImageFailed ? (
                <AnimeMotionBanner
                  src={POSTER_IMAGE_URL}
                  alt="Royal Amethyst Anime Booster Cover"
                  scenePreset="wide_cover"
                  intensity={1.2}
                  onError={() => setPosterImageFailed(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1b0b36] via-[#0d0618] to-[#06040a] flex items-center justify-center p-8 text-center">
                  <div className="space-y-2">
                    <Crown className="w-10 h-10 text-purple-300 mx-auto" />
                    <p className="font-display text-lg font-bold text-purple-100">{panelName}</p>
                  </div>
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#06030c]/75 to-transparent" />
              <VioletButterfly
                className="hidden sm:block absolute top-3 right-5 w-7 h-7 text-purple-300/90 drop-shadow-[0_0_16px_rgba(168,85,247,0.95)]"
                delay="0s"
              />
              <VioletButterfly
                className="hidden sm:block absolute bottom-4 left-4 w-5 h-5 text-cyan-300/90 drop-shadow-[0_0_14px_rgba(34,211,238,0.9)]"
                delay="1.2s"
              />
              <div className="pointer-events-none hidden sm:block absolute bottom-6 right-1/4 w-2 h-2 rotate-45 bg-cyan-300/80 anime-spark" />
            </div>

            {/* 4-Column Guarantee Bar Fused Directly Under Cover */}
            <div
              className={`grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x ${
                isLight
                  ? 'bg-purple-50/70 divide-purple-200 text-slate-800'
                  : 'bg-[#0b0614]/95 divide-purple-500/20 text-purple-100'
              }`}
            >
              {[
                { icon: Zap, title: 'Measured Speed', detail: 'Per-service est.' },
                { icon: ShieldCheck, title: 'Auto Refund', detail: 'Wallet safety' },
                { icon: Headphones, title: '24/7 Support', detail: 'Refill & tickets' },
                { icon: Gem, title: 'Cheapest Rates', detail: 'Direct pricing' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="px-3 py-2 flex items-center justify-center gap-2">
                    <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate font-mono tabular-nums">
                        {item.detail}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Control Tile: Brand, Speed Stats, Picker CTA, Segmented Tabs */}
          <div
            className={`lg:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l ${
              isLight ? 'border-purple-200' : 'border-purple-500/25'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 min-w-0">
                  <Crown className="w-5 h-5 text-purple-300 -rotate-12 shrink-0" />
                  <h1
                    className={`font-display text-xl sm:text-2xl font-extrabold tracking-wide truncate ${
                      isLight
                        ? 'text-slate-900'
                        : 'bg-gradient-to-b from-white via-purple-100 to-purple-400 bg-clip-text text-transparent'
                    }`}
                  >
                    {panelName}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setShowTermsModal(true);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                    isLight
                      ? 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
                      : 'bg-purple-950/60 text-purple-200 border-purple-500/35 hover:border-cyan-400/60'
                  }`}
                >
                  Rules
                </button>
              </div>

              <div
                className={`grid grid-cols-2 gap-2 text-[11px] font-mono tabular-nums p-2 rounded-xl border ${
                  isLight ? 'bg-white border-purple-200 text-slate-700' : 'bg-[#0c0618]/90 border-purple-500/30 text-purple-100'
                }`}
              >
                <div>
                  <div className="text-[10px] text-slate-400 font-sans">Avg Speed</div>
                  <div className="text-cyan-300 font-bold truncate">{panelSpeedDisplay}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 font-sans">Active Catalog</div>
                  <div className="font-bold">{activeServices.length.toLocaleString()}</div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => openPickerModal('platform')}
                className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white text-xs font-black neon-cta-glow transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <MousePointerClick className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>Open Service Picker Popup</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  orderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  setTimeout(() => linkInputRef.current?.focus(), 350);
                }}
                className={`w-full px-4 py-2 rounded-xl border text-xs font-extrabold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isLight
                    ? 'bg-white border-purple-300 text-purple-800 hover:bg-purple-50'
                    : 'bg-[#120923] border-purple-400/45 hover:border-cyan-400/70 text-purple-100'
                }`}
              >
                <span>Jump to Order Form</span>
                <ArrowRight className="w-3.5 h-3.5 text-cyan-300" />
              </button>
            </div>

            {/* 2x2 Grid Switcher */}
            <div
              className={`grid grid-cols-2 gap-1.5 p-1.5 rounded-xl border ${
                isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#0b0616] border-purple-500/35'
              }`}
            >
              {[
                { id: 'ratelist', label: 'Rate List', icon: Sparkles },
                { id: 'recommended', label: 'Recommended', icon: Award },
                { id: 'cheapest', label: 'Cheapest', icon: TrendingUp },
                { id: 'fastest', label: 'Fastest Avg', icon: Timer },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = showcaseMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setShowcaseMode(tab.id as any);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm border border-purple-300/30'
                        : isLight
                          ? 'text-slate-700 hover:bg-white'
                          : 'text-slate-300 hover:text-white hover:bg-purple-950/50'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BENTO ROW 2: RATE SHOWCASE GRID */}
        <div className="relative z-10 p-3 sm:p-5">
            {showcaseMode === 'ratelist' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                  {posterPlatformGroups.map((group) => (
                    <div
                      key={group.platform}
                      className={`chamfer-panel relative p-2.5 sm:p-3 border transition-all flex flex-col justify-between gap-2 ${
                        isLight
                          ? 'bg-white/95 border-purple-200 shadow-sm'
                          : 'bg-[#0d0718]/95 border-purple-500/45 hover:border-cyan-400/50 shadow-[0_0_24px_-8px_rgba(168,85,247,0.4)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 border-b border-purple-500/20 pb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div
                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center border shrink-0 ${
                              isLight
                                ? 'bg-purple-50 border-purple-200'
                                : 'bg-[#160c28] border-purple-400/50'
                            }`}
                          >
                            <PlatformIcon platform={group.platform} size={15} />
                          </div>
                          <h2
                            className={`text-[11px] sm:text-xs font-black tracking-wide italic truncate ${
                              isLight ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            {group.title}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundManager.playPop();
                            setModalPlatform(group.platform);
                            setModalStep('category');
                            setIsCategoryModalOpen(true);
                          }}
                          className="text-[10px] sm:text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          All →
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {group.items.map((svc) => {
                          const isPicked = selectedService?.id === svc.id;
                          return (
                            <button
                              key={svc.id}
                              type="button"
                              onClick={() => pickServiceAndFocusOrder(svc)}
                              className={`w-full text-left px-2 py-1.5 rounded-lg border transition space-y-1 cursor-pointer group ${
                                isPicked
                                  ? 'bg-purple-600/30 border-cyan-400/70 text-white'
                                  : isLight
                                    ? 'border-purple-100/80 hover:bg-purple-50 hover:border-purple-200 text-slate-800'
                                    : 'border-purple-500/15 hover:bg-purple-950/60 hover:border-purple-400/45 text-slate-200'
                              }`}
                            >
                              <div className="text-[11px] font-bold leading-snug line-clamp-2 group-hover:text-white">
                                {svc.name}
                              </div>

                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[10px] text-cyan-300 font-mono tabular-nums truncate">
                                  {formatAvgSpeedLabel(svc)}
                                </span>
                                <span
                                  className={`chamfer-pill px-1.5 py-0.5 text-[10px] font-extrabold font-mono tabular-nums whitespace-nowrap shrink-0 border ${
                                    isPicked
                                      ? 'bg-gradient-to-r from-purple-500 to-cyan-500 text-white border-cyan-300'
                                      : isLight
                                        ? 'bg-purple-100 text-purple-900 border-purple-300'
                                        : 'bg-[#180d2c] text-purple-100 border-purple-400/50 group-hover:border-cyan-400/60'
                                  }`}
                                >
                                  ₱{svc.ratePer1000 < 10 ? svc.ratePer1000.toFixed(2) : svc.ratePer1000.toFixed(0)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {activeServices.some((s) => !['facebook', 'tiktok', 'instagram', 'youtube'].includes(s.platform)) && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] sm:text-[11px] text-slate-400">
                      Tap any service to load into your order form
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playPop();
                        setShowAllPlatformsInRateList(!showAllPlatformsInRateList);
                      }}
                      className="text-[11px] sm:text-xs font-bold text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {showAllPlatformsInRateList ? 'Show Top 4' : 'View More Platforms'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Recommended / Cheapest / Fastest Real Analytics View with Platform Filter */
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {platforms.map((p) => {
                    const active = showcasePlatformFilter === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          soundManager.playPop();
                          setShowcasePlatformFilter(p.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white border-cyan-300/60 shadow-sm'
                            : isLight
                              ? 'bg-purple-50 border-purple-200 text-slate-700 hover:bg-purple-100'
                              : 'bg-[#0e081a] border-purple-500/25 text-slate-300 hover:border-purple-400/60 hover:text-white'
                        }`}
                      >
                        {p.id !== 'all' && <PlatformIcon platform={p.id} size={13} />}
                        <span>{p.id === 'all' ? 'All Platforms' : p.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(showcaseMode === 'recommended'
                    ? recommendedList
                    : showcaseMode === 'cheapest'
                      ? cheapestList
                      : fastestList
                  ).map((svc) => {
                    const isPicked = selectedService?.id === svc.id;
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => pickServiceAndFocusOrder(svc)}
                        className={`chamfer-panel text-left p-3 sm:p-3.5 border transition hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-2 ${
                          isPicked
                            ? 'bg-purple-600/25 border-cyan-400/75 text-white'
                            : isLight
                              ? 'bg-white border-purple-200 hover:border-purple-400 text-slate-900'
                              : 'bg-[#0e081a] border-purple-500/35 hover:border-cyan-400/60 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div className="w-6 h-6 rounded-lg bg-slate-950/80 border border-purple-500/30 flex items-center justify-center shrink-0">
                              <PlatformIcon platform={svc.platform} size={13} />
                            </div>
                            <span className="text-[11px] font-bold text-purple-300 uppercase truncate">
                              {svc.platform} · #{svc.id}
                            </span>
                          </div>
                          <span className="text-xs font-extrabold font-mono tabular-nums text-emerald-400 shrink-0">
                            ₱{svc.ratePer1000.toFixed(2)}
                          </span>
                        </div>

                        <div className="text-xs font-bold leading-snug line-clamp-2">{svc.name}</div>

                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums pt-1.5 border-t border-purple-500/20">
                          <span className="text-cyan-300 font-bold truncate">{formatAvgSpeedLabel(svc)}</span>
                          <span className="shrink-0 text-[10px] font-sans font-semibold text-purple-200/80">
                            {svc.recommendReason ||
                              (showcaseMode === 'cheapest'
                                ? 'Lowest Rate'
                                : showcaseMode === 'fastest'
                                  ? 'Quick Dispatch'
                                  : 'Top Pick')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
        </div>
      </motion.section>

      {/* ============================================================
          ZERO-CONFUSION 3-STEP QUICK ACTIONS GUIDE
      ============================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {[
          {
            step: '01. Choose Platform & Service',
            desc: 'Tap to open the visual selector popup',
            onClick: () => openPickerModal('platform'),
          },
          {
            step: '02. Paste Link & Quantity',
            desc: 'Drop your public post/profile URL below',
            onClick: () => {
              soundManager.playPop();
              orderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              setTimeout(() => linkInputRef.current?.focus(), 350);
            },
          },
          {
            step: '03. Watch Live Minutes',
            desc: 'Track start count and minute delivery',
            onClick: () => {
              soundManager.playPop();
              if (onOpenOrders) onOpenOrders();
            },
          },
        ].map((card) => (
          <button
            key={card.step}
            type="button"
            onClick={card.onClick}
            className={`chamfer-panel text-left px-3.5 py-2.5 border transition cursor-pointer flex items-center justify-between gap-2.5 group ${
              isLight
                ? 'bg-white border-purple-200 hover:border-purple-400 text-slate-900'
                : 'bg-[#0d0719]/92 border-purple-500/30 hover:border-cyan-400/60 text-white'
            }`}
          >
            <div>
              <div className="text-xs font-black text-purple-300 group-hover:text-cyan-300 transition-colors">
                {card.step}
              </div>
              <div className={`text-[10px] ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {card.desc}
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-purple-400 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition shrink-0" />
          </button>
        ))}
      </div>

      {/* ============================================================
          GUIDED 4-STEP ORDER WORKBENCH & LIVE ESTIMATION BREAKDOWN
      ============================================================ */}
      <div id="order-workbench" ref={orderFormRef} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <form
          onSubmit={handleSubmit}
          className={`lg:col-span-8 chamfer-panel border p-4 sm:p-5 shadow-xl space-y-4 ${
            isLight
              ? 'bg-white/95 text-slate-800 border-purple-200'
              : 'bg-[#0e081a]/95 text-slate-100 border-purple-500/35 neon-frame-glow'
          }`}
        >
          {/* STEP 1: Choose Platform */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={`text-xs font-black uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-purple-200'}`}>
                1. Choose Social Media Platform
              </label>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                {platforms.length - 1} active platforms
              </span>
            </div>

            <div
              className={`grid grid-cols-3 sm:grid-cols-6 gap-2 justify-items-center p-2.5 sm:p-3 rounded-2xl border ${
                isLight ? 'bg-purple-50/50 border-purple-200' : 'bg-[#080412]/90 border-purple-500/25'
              }`}
            >
              {platforms.map((p) => {
                const isSelected = selectedPlatform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      setSelectedPlatform(p.id);
                      setSelectedCategory('all');
                      const firstMatch = activeServices.find((s) => p.id === 'all' || s.platform === p.id);
                      if (firstMatch) setSelectedServiceId(firstMatch.id);
                    }}
                    className="flex flex-col items-center gap-1 group cursor-pointer w-full max-w-[76px]"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all border ${
                        isSelected
                          ? 'bg-gradient-to-br from-purple-600 to-cyan-600 border-cyan-300 text-white shadow-lg shadow-purple-500/40 scale-105'
                          : isLight
                            ? 'bg-white border-purple-200 hover:border-purple-400'
                            : 'bg-[#120b22] border-purple-500/25 hover:border-purple-400/60'
                      }`}
                    >
                      {p.id === 'all' ? (
                        <Sparkles className="w-4 h-4 text-purple-300" />
                      ) : (
                        <PlatformIcon platform={p.id} size={20} />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold text-center leading-tight whitespace-nowrap ${
                        isSelected
                          ? 'text-cyan-300'
                          : isLight
                            ? 'text-slate-600'
                            : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    >
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: Sleek Custom Service Trigger Card (replaces raw native OS select popup) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs font-black uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-purple-200'}`}>
                2. Select Category & Service
              </span>

              {/* One-Click Platform Smart Presets */}
              {quickBestInPlatform && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => pickServiceAndFocusOrder(quickBestInPlatform.recommended)}
                    className="px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/35 text-[11px] font-bold text-purple-200 whitespace-nowrap cursor-pointer transition"
                  >
                    Best Pick
                  </button>
                  <button
                    type="button"
                    onClick={() => pickServiceAndFocusOrder(quickBestInPlatform.cheapest)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-bold text-emerald-300 whitespace-nowrap cursor-pointer transition"
                  >
                    Cheapest
                  </button>
                  <button
                    type="button"
                    onClick={() => pickServiceAndFocusOrder(quickBestInPlatform.fastest)}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-bold text-cyan-300 whitespace-nowrap cursor-pointer transition"
                  >
                    Fastest
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openPickerModal(selectedPlatform === 'all' ? 'platform' : 'service')}
              className={`w-full text-left border rounded-2xl p-3 sm:p-3.5 transition flex items-center justify-between gap-3 cursor-pointer group ${
                isLight
                  ? 'bg-white border-purple-200 hover:border-purple-400 text-slate-900 shadow-sm'
                  : 'bg-[#080412] border-purple-500/40 hover:border-cyan-400/75 text-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-purple-50 border-purple-200'
                      : 'bg-[#130a26] border-purple-400/40 group-hover:border-cyan-400/65'
                  }`}
                >
                  {selectedService ? (
                    <PlatformIcon platform={selectedService.platform} size={20} />
                  ) : (
                    <Sparkles className="w-4 h-4 text-purple-300" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-purple-300">
                    <span className="font-bold text-cyan-300">#{selectedService?.id || '—'}</span>
                    <span className="text-slate-500">·</span>
                    <span className="uppercase">{selectedService?.platform || 'Select'}</span>
                    {selectedService && (
                      <>
                        <span className="text-slate-500 sm:hidden">·</span>
                        <span className="font-bold text-emerald-400 sm:hidden">
                          ₱{selectedService.ratePer1000.toFixed(2)}/1K
                        </span>
                      </>
                    )}
                    {selectedService?.refillAvailable && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span className="text-emerald-400 font-sans font-bold">Auto Refill</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold leading-snug line-clamp-2 group-hover:text-cyan-100">
                    {selectedService ? selectedService.name : 'Tap to browse platforms & services'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {selectedService && (
                  <div className="text-right hidden sm:block">
                    <div className="text-xs font-black font-mono tabular-nums text-emerald-400">
                      ₱{selectedService.ratePer1000.toFixed(2)}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">per 1K</div>
                  </div>
                )}
                <span className="px-3 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-black whitespace-nowrap flex items-center gap-1.5 neon-cta-glow">
                  <span>Change</span>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-200" />
                </span>
              </div>
            </button>

            {selectedService && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isLight
                    ? 'bg-purple-50 border-purple-200 text-slate-700'
                    : 'bg-[#080412]/90 border-purple-500/25 text-slate-300'
                }`}
              >
                <span className="font-mono tabular-nums">
                  Rate: <strong className="text-emerald-400">₱{selectedService.ratePer1000.toFixed(2)} / 1K</strong>
                </span>
                <span className="font-mono tabular-nums">
                  Min {selectedService.min.toLocaleString()} · Max {selectedService.max.toLocaleString()}
                </span>
                <span className="font-mono tabular-nums text-cyan-300 font-bold">
                  {formatAvgSpeedLabel(selectedService)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setShowServiceDetailModal(true);
                  }}
                  className="text-purple-300 hover:text-cyan-300 font-bold underline cursor-pointer whitespace-nowrap"
                >
                  Speed & Specs
                </button>
              </div>
            )}
          </div>

          {/* STEP 3 & 4 SIDE-BY-SIDE BENTO GRID: Target Link + Quantity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className={`text-xs font-black uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-purple-200'}`}>
                  3. Target Link / URL
                </label>
                <span className="text-[10px] text-slate-400">Must be public</span>
              </div>
              <div className="relative">
                <input
                  ref={linkInputRef}
                  type="text"
                  placeholder={dynamicLinkPlaceholder}
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className={`w-full border rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm font-mono pr-20 focus:outline-none focus:border-cyan-400 ${
                    isLight
                      ? 'bg-white border-purple-200 text-slate-900 placeholder-slate-400'
                      : 'bg-[#080412] border-purple-500/35 text-slate-100 placeholder-slate-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={async () => {
                    soundManager.playPop();
                    try {
                      const clip = await navigator.clipboard.readText();
                      setLink(clip);
                    } catch {
                      // clipboard blocked
                    }
                  }}
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-2.5 bg-purple-600/30 hover:bg-purple-600/50 text-purple-100 border border-purple-400/35 text-[11px] font-bold rounded-xl transition flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Paste</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className={`text-xs font-black uppercase tracking-wider ${isLight ? 'text-slate-700' : 'text-purple-200'}`}>
                  4. Quantity
                </label>
                {selectedService && (
                  <span className="text-[10px] font-mono tabular-nums text-purple-300">
                    {selectedService.min.toLocaleString()}–{selectedService.max.toLocaleString()}
                  </span>
                )}
              </div>

              <input
                type="number"
                min={selectedService?.min || 10}
                max={selectedService?.max || 1000000}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder={`e.g. ${selectedService?.min || 1000}`}
                className={`w-full border rounded-2xl px-3.5 py-2.5 text-base font-black font-mono tabular-nums focus:outline-none focus:border-cyan-400 ${
                  isLight
                    ? 'bg-white border-purple-200 text-purple-700'
                    : 'bg-[#080412] border-purple-500/35 text-cyan-300'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
            {quickPresets.map((preset) => {
              const isSelected = quantity === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setQuantity(preset);
                  }}
                  className={`px-3 py-1 rounded-xl text-xs font-bold font-mono tabular-nums border transition whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white border-cyan-300 shadow-md'
                      : isLight
                        ? 'bg-white border-purple-200 text-slate-700 hover:bg-purple-50'
                        : 'bg-[#120b22] border-purple-500/30 text-slate-300 hover:border-purple-400'
                  }`}
                >
                  +{preset.toLocaleString()}
                </button>
              );
            })}
          </div>

          {errorMessage && (
            <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs p-3.5 rounded-2xl flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successOrder && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-emerald-500/15 border border-emerald-400/50 text-emerald-100 text-xs p-4 rounded-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-black text-sm text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>Order Placed · #{successOrder.id}</span>
                </div>
                <span className="font-mono text-[11px] font-bold text-emerald-300 uppercase">
                  {successOrder.status}
                </span>
              </div>
              <p className="text-slate-200">
                {successOrder.serviceName} ({successOrder.quantity.toLocaleString()}) · Est. completion{' '}
                <strong className="font-mono text-cyan-300">~{successOrder.estimatedMinutes ?? 15} mins</strong>
              </p>
              {onOpenOrders && (
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer whitespace-nowrap"
                >
                  Track Live Minutes Progress
                </button>
              )}
            </motion.div>
          )}

          {!user ? (
            <button
              type="button"
              onClick={() => {
                soundManager.playPop();
                if (onOpenAuth) onOpenAuth();
              }}
              className="w-full py-4 rounded-2xl font-black text-sm sm:text-base transition flex items-center justify-center gap-2 neon-cta-glow bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white cursor-pointer"
            >
              <UserCheck className="w-5 h-5" />
              <span className="font-mono tabular-nums">Sign In to Place Order (₱{currentCharge.toFixed(2)})</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading || !hasEnoughBalance}
              className={`w-full py-4 rounded-2xl font-black text-sm sm:text-base transition flex items-center justify-center gap-2 ${
                hasEnoughBalance
                  ? 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-cyan-600 hover:brightness-110 text-white neon-cta-glow cursor-pointer'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              }`}
            >
              {loading ? (
                <span>Submitting Order to Server...</span>
              ) : hasEnoughBalance ? (
                <>
                  <Flame className="w-5 h-5" />
                  <span className="font-mono tabular-nums">Place Boost Order (₱{currentCharge.toFixed(2)})</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              ) : (
                <span className="font-mono tabular-nums">Insufficient Balance (Need ₱{currentCharge.toFixed(2)})</span>
              )}
            </button>
          )}
        </form>

        {/* Right 4 Cols: Order Summary & Speed Specs */}
        <div className="lg:col-span-4 space-y-5">
          <div
            className={`chamfer-panel border p-5 sm:p-6 shadow-xl space-y-4 ${
              isLight
                ? 'bg-white/95 border-purple-200 text-slate-900'
                : 'bg-[#0e081a]/94 border-purple-500/35 text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Order Breakdown</span>
              </h3>
              <span className="text-[11px] font-bold font-mono text-purple-300">
                #{selectedService?.id || '—'}
              </span>
            </div>

            {selectedService && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-[11px] uppercase font-bold text-slate-400">Selected Service</div>
                  <div className="font-bold text-sm mt-0.5 leading-snug">{selectedService.name}</div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-purple-500/20">
                  <div className={`${isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#080412] border-purple-500/20'} p-2.5 rounded-xl border`}>
                    <div className="text-[11px] text-slate-400">Rate / 1K</div>
                    <div className="font-black text-sm font-mono tabular-nums text-purple-400">
                      ₱{selectedService.ratePer1000.toFixed(2)}
                    </div>
                  </div>
                  <div className={`${isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#080412] border-purple-500/20'} p-2.5 rounded-xl border`}>
                    <div className="text-[11px] text-slate-400">Quantity</div>
                    <div className={`font-black text-sm font-mono tabular-nums ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {(typeof quantity === 'number' ? quantity : 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className={`${isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#080412] border-purple-500/25'} p-3 rounded-xl border flex items-center justify-between gap-2`}>
                  <div>
                    <div className="text-slate-400">Avg Process Time</div>
                    <div className="text-[10px] text-purple-300/80 font-semibold mt-0.5">
                      Source: {getAvgSourceBadge(selectedService)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold tabular-nums text-cyan-300">
                      {formatAvgSpeedLabel(selectedService)}
                    </div>
                    {typeof quantity === 'number' && quantity > 0 && quantity !== 1000 && (
                      <div className="text-[10px] font-mono text-emerald-300/90 mt-0.5">
                        {formatQuantityEtaLabel(selectedService, quantity)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-gradient-to-r from-purple-950/80 via-[#1b0b36] to-indigo-950/80 border border-purple-400/45 p-4 rounded-2xl">
                  <div className="text-[11px] font-bold uppercase text-purple-200">Total Charge</div>
                  <div className="text-2xl font-black font-mono tabular-nums text-white flex items-baseline justify-between mt-1">
                    <span>₱ {currentCharge.toFixed(2)}</span>
                    <span className="text-xs font-normal text-cyan-300">PHP</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-400">Wallet Balance</span>
                  <span
                    className={`font-black font-mono tabular-nums ${
                      hasEnoughBalance ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    ₱ {user ? user.balance.toFixed(2) : '0.00'}
                  </span>
                </div>

                {!hasEnoughBalance && (
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playPop();
                      if (addFundsHandler) addFundsHandler();
                    }}
                    className="w-full py-2.5 bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/45 text-purple-100 font-extrabold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <TrendingUp className="w-4 h-4 text-cyan-300" />
                    <span>Add Funds (GCash / Maya)</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Clean Service Speed & Description Preview */}
          {selectedService && (
            <div
              className={`chamfer-panel border p-5 space-y-3 text-xs ${
                isLight
                  ? 'bg-white/95 border-purple-200 text-slate-800'
                  : 'bg-[#0e081a]/94 border-purple-500/30 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-purple-300 font-bold text-sm">
                  <Info className="w-4 h-4 text-cyan-400" />
                  <span>Service Specifications</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playPop();
                    setShowServiceDetailModal(true);
                  }}
                  className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  Expand Popup
                </button>
              </div>
              <p className={`${isLight ? 'bg-purple-50 border-purple-200 text-slate-700' : 'bg-[#080412] border-purple-500/20 text-slate-300'} leading-relaxed whitespace-pre-line p-3 rounded-xl border max-h-36 overflow-y-auto`}>
                {cleanDesc(selectedService.description) || 'Direct provider execution with automated tracking.'}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div className={`${isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#080412] border-purple-500/20'} p-2.5 rounded-xl border flex items-center gap-2`}>
                  <Clock className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 font-bold truncate">
                      {getAvgSourceBadge(selectedService)}
                    </div>
                    <div className="font-extrabold font-mono tabular-nums truncate">
                      {formatAvgSpeedLabel(selectedService)}
                    </div>
                  </div>
                </div>

                <div className={`${isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#080412] border-purple-500/20'} p-2.5 rounded-xl border flex items-center gap-2`}>
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 font-bold">Refill Support</div>
                    <div className="font-extrabold text-emerald-300 truncate">
                      {selectedService.refillAvailable ? 'Auto Refill' : 'Standard'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================
          PORTAL POPUPS (Render above fixed Header & FloatingFooterNav)
      ============================================================ */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* ANIMATED NEON POPUP 1: 3-STEP ANIME SERVICE PICKER */}
            <AnimatePresence>
              {isCategoryModalOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="fixed inset-0 z-[120] flex items-center justify-center p-0 sm:p-5 bg-[#04020a]/90 backdrop-blur-md"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 8 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-[#0b0616] sm:border sm:border-purple-400/55 neon-frame-glow text-slate-100 rounded-none sm:rounded-3xl w-full sm:max-w-2xl h-[100dvh] sm:h-[88dvh] flex flex-col shadow-[0_24px_90px_-10px_rgba(168,85,247,0.65)] overflow-hidden"
                  >
                    {/* Compact Modal Top Header + Inline Breadcrumb */}
                    <div className="relative overflow-hidden bg-gradient-to-r from-[#240a4f] via-[#5b1d9c] to-[#171547] px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-purple-400/35">
                      <div className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-cyan-400/15 to-transparent anime-sheen" />
                      <div className="relative flex items-center gap-2 min-w-0 flex-1">
                        {modalStep !== 'platform' ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playPop();
                              setModalStep(modalStep === 'service' ? 'category' : 'platform');
                            }}
                            aria-label="Go back"
                            className="w-8 h-8 rounded-xl bg-black/30 hover:bg-black/50 border border-purple-300/35 text-cyan-300 flex items-center justify-center shrink-0 cursor-pointer transition"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="w-8 h-8 rounded-xl bg-cyan-400/15 border border-cyan-300/45 flex items-center justify-center shrink-0">
                            <Star className="w-4 h-4 text-cyan-300" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-sm sm:text-base font-black text-white leading-tight truncate">
                            Anime Service Picker
                          </h3>
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-purple-200/90 overflow-x-auto scrollbar-none">
                            <button
                              type="button"
                              onClick={() => setModalStep('platform')}
                              className={`cursor-pointer whitespace-nowrap hover:text-cyan-300 transition ${
                                modalStep === 'platform' ? 'text-cyan-300 font-bold' : ''
                              }`}
                            >
                              Platforms
                            </button>
                            {modalStep !== 'platform' && (
                              <>
                                <span className="text-purple-400">›</span>
                                <button
                                  type="button"
                                  onClick={() => setModalStep('category')}
                                  className={`capitalize cursor-pointer whitespace-nowrap hover:text-cyan-300 transition ${
                                    modalStep === 'category' ? 'text-cyan-300 font-bold' : ''
                                  }`}
                                >
                                  {modalPlatform}
                                </button>
                              </>
                            )}
                            {modalStep === 'service' && (
                              <>
                                <span className="text-purple-400">›</span>
                                <span className="text-cyan-300 font-bold truncate">
                                  {modalSelectedCategoryName || 'All Types'} ({reactionFilteredServices.length})
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCategoryModalOpen(false)}
                        aria-label="Close popup"
                        className="relative w-8 h-8 rounded-xl bg-black/30 hover:bg-black/50 border border-white/15 text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Step 1: Platforms */}
                    {modalStep === 'platform' && (
                      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 content-start">
                        {platforms
                          .filter((p) => p.id !== 'all' && getPlatformServiceCount(p.id) > 0)
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setModalPlatform(p.id);
                                setModalStep('category');
                              }}
                              className="chamfer-panel bg-gradient-to-br from-[#140b27] to-[#0c0619] border border-purple-500/30 hover:border-cyan-400/75 hover:scale-[1.01] p-4 flex flex-col items-center justify-center gap-2 text-center relative cursor-pointer transition group"
                            >
                              <div className="w-11 h-11 rounded-2xl bg-[#070310] border border-purple-400/40 group-hover:border-cyan-400/70 flex items-center justify-center shadow-[0_0_16px_rgba(168,85,247,0.3)] transition">
                                <PlatformIcon platform={p.id} size={22} />
                              </div>
                              <span className="text-xs font-extrabold text-white group-hover:text-cyan-200 transition">
                                {p.name}
                              </span>
                              <span className="text-[10px] font-mono tabular-nums text-purple-300/90">
                                {formatCount(getPlatformServiceCount(p.id))} services
                              </span>
                            </button>
                          ))}
                      </div>
                    )}

                    {/* Step 2: Sleek Horizontal Cyber-Neon Category Cards */}
                    {modalStep === 'category' && (
                      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
                        {modalCategoriesForPlatform.map((cat) => {
                          const n = cat.name.toLowerCase();
                          let IconComp = Sparkles;
                          let iconTone = 'from-amber-500/25 to-purple-600/35 border-amber-400/45 text-amber-300';
                          if (n.includes('comment')) {
                            IconComp = MessageSquare;
                            iconTone = 'from-indigo-500/30 to-blue-600/30 border-indigo-400/50 text-indigo-300';
                          } else if (n.includes('follower')) {
                            IconComp = UserPlus;
                            iconTone = 'from-purple-500/35 to-violet-600/35 border-purple-400/55 text-purple-300';
                          } else if (n.includes('reaction') || n.includes('like')) {
                            IconComp = Heart;
                            iconTone = 'from-rose-500/30 to-fuchsia-600/30 border-rose-400/50 text-rose-300';
                          } else if (n.includes('view')) {
                            IconComp = Eye;
                            iconTone = 'from-cyan-500/25 to-sky-600/30 border-cyan-400/50 text-cyan-300';
                          } else if (n.includes('share') || n.includes('repost')) {
                            IconComp = Share2;
                            iconTone = 'from-emerald-500/25 to-teal-600/30 border-emerald-400/50 text-emerald-300';
                          } else if (n.includes('member')) {
                            IconComp = Users;
                            iconTone = 'from-sky-500/25 to-indigo-600/30 border-sky-400/50 text-sky-300';
                          }

                          return (
                            <button
                              key={cat.name}
                              type="button"
                              onClick={() => {
                                soundManager.playPop();
                                setModalSelectedCategoryName(cat.name);
                                setModalStep('service');
                              }}
                              className="chamfer-panel bg-gradient-to-r from-[#130a26] via-[#100820] to-[#0b0516] border border-purple-500/30 hover:border-cyan-400/75 hover:-translate-y-0.5 p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer transition group"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${iconTone} border flex items-center justify-center shrink-0`}>
                                  <IconComp className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-extrabold text-white group-hover:text-cyan-200 truncate transition">
                                    {cat.name}
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                    {formatCount(cat.count)} options
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <div className="text-right">
                                  <div className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                                    From
                                  </div>
                                  <div className="text-xs font-black font-mono tabular-nums text-emerald-400">
                                    ₱{cat.minRate.toFixed(2)}
                                  </div>
                                </div>
                                <ArrowRight className="w-3.5 h-3.5 text-purple-400 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition shrink-0" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Step 3: Slim Sticky Search + Full-Height Scrollable Filters & Compact Cards */}
                    {modalStep === 'service' && (
                      <div className="flex-1 flex flex-col min-h-0">
                        {/* Only Search Bar Stays Fixed for Maximum Vertical Scroll Space */}
                        <div className="px-3 sm:px-4 py-2 shrink-0 bg-[#090513] border-b border-purple-500/20">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-purple-300 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              placeholder="Search service name or ID..."
                              value={modalSearch}
                              onChange={(e) => setModalSearch(e.target.value)}
                              className="w-full bg-[#06030d] border border-purple-500/35 focus:border-cyan-400 rounded-xl pl-8 pr-8 py-1.5 text-xs text-white focus:outline-none"
                            />
                            {modalSearch && (
                              <button
                                type="button"
                                onClick={() => setModalSearch('')}
                                className="absolute right-2.5 top-2 text-slate-400 hover:text-white cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-2.5 space-y-2 overscroll-contain">
                          {/* Scroll-Along Category & Sort Controls (leaves full viewport to cards as you scroll) */}
                          <div className="space-y-1.5 pb-1">
                            {modalPlatform !== 'all' && modalCategoriesForPlatform.length > 0 && (
                              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundManager.playPop();
                                    setModalSelectedCategoryName('');
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition ${
                                    modalSelectedCategoryName === ''
                                      ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                                      : 'bg-[#120a24] text-slate-300 border-purple-500/25 hover:border-purple-400/50'
                                  }`}
                                >
                                  All Types
                                </button>
                                {modalCategoriesForPlatform.map((cat) => (
                                  <button
                                    key={cat.name}
                                    type="button"
                                    onClick={() => {
                                      soundManager.playPop();
                                      setModalSelectedCategoryName(cat.name);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition ${
                                      modalSelectedCategoryName === cat.name
                                        ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                                        : 'bg-[#120a24] text-slate-300 border-purple-500/25 hover:border-purple-400/50'
                                    }`}
                                  >
                                    {cat.name} ({cat.count})
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#06030d] border border-purple-500/25 overflow-x-auto scrollbar-none">
                              {[
                                { id: 'recommended' as const, label: 'Recommended' },
                                { id: 'best' as const, label: 'Best Pick' },
                                { id: 'cheapest' as const, label: 'Cheapest ₱' },
                                { id: 'fastest' as const, label: 'Fastest Avg' },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    soundManager.playPop();
                                    setModalSortMode(opt.id);
                                  }}
                                  className={`flex-1 min-w-fit px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                                    modalSortMode === opt.id
                                      ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white shadow-sm'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            {modalSelectedCategoryName === 'Reactions' && availableReactionTypes.length > 0 && (
                              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                                <button
                                  type="button"
                                  onClick={() => setModalSelectedReaction('all')}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition ${
                                    modalSelectedReaction === 'all'
                                      ? 'bg-purple-600 text-white border-purple-400'
                                      : 'bg-[#130c24] text-slate-300 border-purple-500/25 hover:border-purple-400/50'
                                  }`}
                                >
                                  All ({modalFilteredServices.length})
                                </button>
                                {availableReactionTypes.map((r) => (
                                  <button
                                    key={r.key}
                                    type="button"
                                    onClick={() => setModalSelectedReaction(r.key)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 cursor-pointer transition ${
                                      modalSelectedReaction === r.key
                                        ? 'bg-purple-600 text-white border-purple-400'
                                        : 'bg-[#130c24] text-slate-300 border-purple-500/25 hover:border-purple-400/50'
                                    }`}
                                  >
                                    {r.emoji} {r.name} ({r.count})
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {slicedModalServices.length === 0 ? (
                            <div className="text-center py-10 text-xs text-slate-400 space-y-2">
                              <p>No services match your filter. Try switching category or clearing search.</p>
                              {modalSortMode === 'recommended' && (
                                <button
                                  type="button"
                                  onClick={() => setModalSortMode('best')}
                                  className="px-3 py-1.5 rounded-lg bg-purple-600/25 border border-purple-400/40 text-purple-200 font-bold cursor-pointer"
                                >
                                  Show All Matching Services
                                </button>
                              )}
                            </div>
                          ) : (
                            slicedModalServices.map((s) => {
                              const isPicked = selectedServiceId === s.id;
                              return (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    pickServiceAndFocusOrder(s);
                                    setIsCategoryModalOpen(false);
                                    setModalSearch('');
                                  }}
                                  className={`p-2.5 sm:p-3 rounded-xl border transition cursor-pointer space-y-1.5 group ${
                                    isPicked
                                      ? 'bg-purple-600/25 border-cyan-400 shadow-[0_0_20px_-6px_rgba(34,211,238,0.45)]'
                                      : 'bg-gradient-to-br from-[#130c25] to-[#0c0718] border-purple-500/30 hover:border-cyan-400/70'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0 flex-1 text-[11px] font-mono">
                                      <span className="font-bold text-cyan-300 shrink-0">#{s.id}</span>
                                      {s.isRecommended && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300 font-sans text-[9px] font-bold whitespace-nowrap shrink-0">
                                          Recommended
                                        </span>
                                      )}
                                      <span className="text-purple-300/80 truncate">{s.category}</span>
                                    </div>
                                    <span className="shrink-0 bg-[#070310] border border-emerald-400/35 rounded-lg px-2 py-0.5 text-xs font-black font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                                      ₱{s.ratePer1000.toFixed(2)}/1K
                                    </span>
                                  </div>

                                  <div className="text-xs font-bold text-white leading-snug line-clamp-2 group-hover:text-cyan-100">
                                    {s.name}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 font-mono tabular-nums pt-1 border-t border-purple-500/15">
                                    <span className="text-cyan-300 font-bold flex items-center gap-1 truncate">
                                      <Clock className="w-3 h-3 text-cyan-400 shrink-0" />
                                      <span className="truncate">{formatAvgSpeedLabel(s)}</span>
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span>
                                        {s.min.toLocaleString()}–{formatCount(s.max)}
                                      </span>
                                      {s.refillAvailable && (
                                        <span className="text-emerald-400 flex items-center gap-0.5 font-sans font-bold">
                                          <Check className="w-3 h-3" /> Refill
                                        </span>
                                      )}
                                      <span className="text-purple-300 group-hover:text-cyan-300 font-sans font-extrabold flex items-center gap-0.5">
                                        Pick <ArrowRight className="w-3 h-3" />
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })
                          )}

                          {modalVisibleCount < reactionFilteredServices.length && (
                            <button
                              type="button"
                              onClick={() => setModalVisibleCount((prev) => prev + 16)}
                              className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 text-white font-bold text-xs rounded-xl cursor-pointer"
                            >
                              Load More (+16)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ANIMATED NEON POPUP 2: SERVICE SPEED & SPEC INSPECTOR */}
            <AnimatePresence>
              {showServiceDetailModal && selectedService && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowServiceDetailModal(false)}
                  className="fixed inset-0 z-[125] flex items-center justify-center p-3 sm:p-4 bg-[#04020a]/85 backdrop-blur-md"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 8 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-[#0e081a] border border-purple-400/50 neon-frame-glow rounded-3xl w-full max-w-lg max-h-[85dvh] flex flex-col shadow-2xl overflow-hidden text-slate-100"
                  >
                    <div className="px-5 py-4 border-b border-purple-500/25 flex items-center justify-between bg-[#080412]">
                      <div className="min-w-0 pr-3">
                        <div className="text-[11px] font-mono text-cyan-300">
                          #{selectedService.id} · {selectedService.platform.toUpperCase()}
                        </div>
                        <h3 className="text-sm sm:text-base font-black text-white truncate">{selectedService.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowServiceDetailModal(false)}
                        className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Rate / 1K</div>
                          <div className="text-sm font-black font-mono text-purple-300 mt-0.5">
                            ₱{selectedService.ratePer1000.toFixed(2)}
                          </div>
                        </div>
                        <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">
                            {getAvgSourceBadge(selectedService)}
                          </div>
                          <div className="text-xs sm:text-sm font-black font-mono text-cyan-300 mt-0.5 break-words">
                            {formatAvgSpeedLabel(selectedService)}
                          </div>
                        </div>
                        <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3">
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Limits</div>
                          <div className="text-xs font-black font-mono text-white mt-0.5">
                            {selectedService.min.toLocaleString()}–{formatCount(selectedService.max)}
                          </div>
                        </div>
                      </div>

                      <div className="bg-[#080412] border border-purple-500/25 rounded-2xl p-4 space-y-1.5">
                        <div className="font-bold text-purple-300 uppercase text-[11px]">Provider Notes & Timing</div>
                        <p className="text-slate-200 leading-relaxed whitespace-pre-line">
                          {cleanDesc(selectedService.description) || 'Direct automated SMM delivery active.'}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 py-4 border-t border-purple-500/25 bg-[#080412] flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowServiceDetailModal(false);
                          orderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          setTimeout(() => linkInputRef.current?.focus(), 250);
                        }}
                        className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 text-white font-black text-xs rounded-xl cursor-pointer"
                      >
                        Use This Service
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ANIMATED NEON POPUP 3: TERMS & RULES MODAL */}
            <AnimatePresence>
              {showTermsModal && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowTermsModal(false)}
                  className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4 bg-[#04020a]/85 backdrop-blur-md"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 8 }}
                    transition={{ duration: 0.2 }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-[#0e081a] border border-purple-400/50 neon-frame-glow rounded-3xl w-full max-w-lg max-h-[85dvh] flex flex-col shadow-2xl overflow-hidden"
                  >
                    <div className="px-5 py-4 border-b border-purple-500/20 flex items-center justify-between bg-[#080412]">
                      <div>
                        <h3 className="font-display text-base font-black text-white">Terms & Service Rules</h3>
                        <p className="text-[11px] text-purple-300 font-semibold">{panelName} Order Guidelines</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(false)}
                        className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-xs text-slate-300 leading-relaxed">
                      <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3.5 space-y-1">
                        <h4 className="font-bold text-cyan-300">1. Public Account Requirement</h4>
                        <p>Target accounts and posts must remain public during order processing. Private links cannot receive delivery or automatic refunds.</p>
                      </div>
                      <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3.5 space-y-1">
                        <h4 className="font-bold text-cyan-300">2. Avoid Overlapping Links</h4>
                        <p>Wait until your active order completes before submitting another order for the exact same link so counters track accurately.</p>
                      </div>
                      <div className="bg-[#080412] border border-purple-500/25 rounded-xl p-3.5 space-y-1">
                        <h4 className="font-bold text-cyan-300">3. Automatic Balance Protection</h4>
                        <p>Failed or canceled provider orders are automatically refunded back to your wallet balance immediately.</p>
                      </div>
                    </div>

                    <div className="px-5 py-4 border-t border-purple-500/20 bg-[#080412] flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(false)}
                        className="px-6 py-2 bg-gradient-to-r from-purple-600 to-cyan-600 text-white font-bold text-xs rounded-xl cursor-pointer"
                      >
                        I Understand
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </div>
  );
};

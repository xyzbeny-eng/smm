import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  RefreshCw,
  ExternalLink,
  Copy,
  CheckCircle2,
  Clock,
  Zap,
  XCircle,
  RotateCcw,
  Sparkles,
  Activity,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from 'lucide-react';
import { SMMOrder, OrderStatus, ServiceInsights, OrderTimelineEntry } from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { soundManager } from '../utils/audio';

interface LiveTrackResult {
  success: boolean;
  order: SMMOrder;
  elapsedSeconds: number;
  elapsedMinutes: number;
  estimatedTotalMinutes: number;
  remainingEstimatedMinutes: number;
  deliveredCount: number;
  deliveredPercent: number;
  completionMinutes?: number | null;
  timeline: OrderTimelineEntry[];
}

interface OrdersViewProps {
  orders: SMMOrder[];
  insights?: ServiceInsights | null;
  onRefillOrder: (orderId: string) => Promise<boolean>;
  onCancelOrder: (orderId: string) => Promise<boolean>;
  onRefreshOrders?: () => Promise<void>;
  onTrackOrder?: (orderId: string) => Promise<LiveTrackResult>;
  themeConfig?: any;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  insights,
  onRefillOrder,
  onCancelOrder,
  onRefreshOrders,
  onTrackOrder,
  themeConfig,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [refillingId, setRefillingId] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);
  const [trackCache, setTrackCache] = useState<Record<string, LiveTrackResult>>({});

  const isLight = themeConfig?.isLight ?? false;

  const getCompletionMinutes = (ord: SMMOrder): number | null => {
    if (typeof ord.completionMinutes === 'number' && ord.completionMinutes > 0) {
      return Number(ord.completionMinutes.toFixed(1));
    }
    if (ord.status !== 'Completed') return null;
    const created = new Date(ord.createdAt).getTime();
    const ended = new Date(ord.completedAt || ord.updatedAt).getTime();
    if (isNaN(created) || isNaN(ended) || ended <= created) return null;
    return Math.max(0.5, Number(((ended - created) / 60000).toFixed(1)));
  };

  const getElapsedMinutes = (ord: SMMOrder): number => {
    const created = new Date(ord.createdAt).getTime();
    if (isNaN(created)) return 0;
    const end =
      ord.status === 'Completed' || ord.status === 'Canceled'
        ? new Date(ord.completedAt || ord.updatedAt).getTime()
        : Date.now();
    return Math.max(0, Math.round((Math.max(created, end) - created) / 60000));
  };

  const averageCompletionTime = useMemo(() => {
    const completedOrders = (orders || [])
      .map((o) => getCompletionMinutes(o))
      .filter((v): v is number => v !== null);

    if (completedOrders.length > 0) {
      const avg = completedOrders.reduce((sum, m) => sum + m, 0) / completedOrders.length;
      return Number(avg.toFixed(1));
    }
    return insights?.globalAvgMinutes ?? null;
  }, [orders, insights]);

  const handleManualRefresh = async () => {
    if (isRefreshing) return;
    soundManager.playPop();
    setIsRefreshing(true);
    setActionMessage(null);
    try {
      if (onRefreshOrders) {
        await onRefreshOrders();
      }
      soundManager.playSuccessChime();
      setActionMessage('Live order status, start count, remains, and completion minutes synced from the SMM backend.');
    } catch (e) {
      console.error(e);
      setActionMessage('Failed to sync live order status. Try again shortly.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleToggleTrack = async (orderId: string) => {
    soundManager.playPop();
    if (expandedTrackId === orderId) {
      setExpandedTrackId(null);
      return;
    }
    setExpandedTrackId(orderId);
    if (!onTrackOrder) return;
    setTrackingId(orderId);
    try {
      const data = await onTrackOrder(orderId);
      setTrackCache((prev) => ({ ...prev, [orderId]: data }));
    } catch (err: any) {
      setActionMessage(err?.message || 'Unable to load live order timeline.');
    } finally {
      setTrackingId(null);
    }
  };

  const statuses: (OrderStatus | 'All')[] = [
    'All',
    'Pending',
    'Processing',
    'In Progress',
    'Completed',
    'Partial',
    'Canceled',
  ];

  const filteredOrders = useMemo(() => {
    return (orders || []).filter((o) => {
      if (selectedStatus !== 'All' && o.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          o.id.toLowerCase().includes(q) ||
          o.link.toLowerCase().includes(q) ||
          o.serviceName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, selectedStatus, searchQuery]);

  const handleRefill = async (orderId: string) => {
    soundManager.playPop();
    setRefillingId(orderId);
    setActionMessage(null);
    try {
      const ok = await onRefillOrder(orderId);
      if (ok) {
        soundManager.playSuccessChime();
        setActionMessage(`Refill request for Order #${orderId} submitted.`);
      }
    } finally {
      setRefillingId(null);
    }
  };

  const handleCancel = async (orderId: string) => {
    soundManager.playPop();
    setCancelingId(orderId);
    setActionMessage(null);
    try {
      const ok = await onCancelOrder(orderId);
      if (ok) {
        soundManager.playSuccessChime();
        setActionMessage(`Order #${orderId} canceled and refunded to wallet.`);
      }
    } finally {
      setCancelingId(null);
    }
  };

  const renderStatusText = (status: OrderStatus) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="text-emerald-400 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Completed</span>
          </span>
        );
      case 'In Progress':
        return (
          <span className="text-cyan-300 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <Zap className="w-3.5 h-3.5" />
            <span>In Progress</span>
          </span>
        );
      case 'Processing':
        return (
          <span className="text-purple-300 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 animate-spin" />
            <span>Processing</span>
          </span>
        );
      case 'Pending':
        return (
          <span className="text-amber-300 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" />
            <span>Pending</span>
          </span>
        );
      case 'Partial':
        return (
          <span className="text-amber-400 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Partial</span>
          </span>
        );
      case 'Canceled':
        return (
          <span className="text-rose-400 text-xs font-black flex items-center gap-1 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5" />
            <span>Canceled</span>
          </span>
        );
      default:
        return <span className="text-slate-300 text-xs font-black">{status}</span>;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Showcase Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className={`chamfer-panel border p-5 sm:p-6 shadow-2xl ${
          isLight
            ? 'bg-gradient-to-br from-purple-50 via-white to-violet-100 border-purple-200 text-slate-900'
            : 'bg-gradient-to-br from-[#0e081a] via-[#150a28] to-[#080410] border-purple-500/35 text-white'
        }`}
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ChibiAvatar type="neko" size="hero" animated />
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-purple-300 mb-1">
                <Activity className="w-3.5 h-3.5 text-purple-400" />
                <span>Real-Time Minute Tracking</span>
              </div>
              <div className="flex items-center gap-3">
                <h1 className={`font-display text-2xl sm:text-3xl font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  Orders & Live Progress
                </h1>
                <span className="slash-accent hidden sm:inline-block" aria-hidden="true" />
              </div>
              <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                Exact minute-level completion speed, start counts, auto refunds, and timeline checkpoints.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-black text-xs rounded-xl border border-purple-400/40 transition shadow-lg shadow-purple-600/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing...' : 'Sync Live Status'}</span>
            </button>

            <div
              className={`${
                isLight ? 'bg-white border-purple-200' : 'bg-[#080511] border-purple-500/30'
              } border px-4 py-2.5 rounded-xl text-center min-w-[96px]`}
            >
              <div className={`text-[10px] font-bold uppercase ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Orders
              </div>
              <div className="text-xl font-black text-purple-400 tabular-nums">{orders.length}</div>
            </div>

            {averageCompletionTime !== null && (
              <div
                className={`${
                  isLight ? 'bg-amber-50 border-amber-300' : 'bg-[#150c24] border-purple-400/40'
                } border px-4 py-2.5 rounded-xl text-center min-w-[120px]`}
              >
                <div className={`text-[10px] font-black uppercase tracking-wider ${isLight ? 'text-amber-800' : 'text-purple-300'}`}>
                  Avg Finish Speed
                </div>
                <div className={`text-xl font-black tabular-nums ${isLight ? 'text-amber-600' : 'text-emerald-400'}`}>
                  {averageCompletionTime} mins
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {actionMessage && (
        <div
          className={`${
            isLight ? 'bg-purple-50 border-purple-300 text-purple-900' : 'bg-[#140b25] border-purple-500/40 text-purple-200'
          } text-xs p-3.5 rounded-2xl border flex items-center gap-2`}
        >
          <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div
        className={`${
          isLight ? 'bg-white/95 border-purple-200 text-slate-800' : 'bg-[#0e081a]/90 border-purple-500/25 text-slate-100'
        } border rounded-3xl p-4 shadow-xl`}
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1">
            {statuses.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  soundManager.playPop();
                  setSelectedStatus(st);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 border cursor-pointer ${
                  selectedStatus === st
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400 shadow-md'
                    : isLight
                      ? 'bg-purple-50 border-purple-200 text-slate-700 hover:bg-purple-100'
                      : 'bg-[#140c26] border-purple-500/20 text-slate-300 hover:border-purple-400/50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-purple-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Order ID or Link..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-purple-400 ${
                isLight
                  ? 'bg-white border-purple-200 text-slate-900 placeholder-slate-400'
                  : 'bg-[#080511] border-purple-500/25 text-slate-100 placeholder-slate-500'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div
          className={`${
            isLight ? 'bg-white/95 border-purple-200 text-slate-800' : 'bg-[#0e081a]/90 border-purple-500/25 text-slate-300'
          } border rounded-3xl p-12 text-center space-y-3 shadow-md`}
        >
          <ChibiAvatar type="neko" size="xl" />
          <h3 className={`text-base font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>No Orders Found</h3>
          <p className={`text-xs max-w-sm mx-auto ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
            No orders match this status or search filter yet. Place a boost order from the main rate workbench.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((ord) => {
            const pct =
              ord.quantity > 0
                ? Math.min(100, Math.max(0, Math.round(((ord.quantity - ord.remains) / ord.quantity) * 100)))
                : 0;
            const completionMins = getCompletionMinutes(ord);
            const elapsedMins = getElapsedMinutes(ord);
            const isExpanded = expandedTrackId === ord.id;
            const liveTrack = trackCache[ord.id];
            const timeline: OrderTimelineEntry[] = liveTrack?.timeline || ord.statusHistory || [];

            return (
              <div
                key={ord.id}
                className={`chamfer-panel border p-5 transition-all space-y-4 ${
                  isLight
                    ? 'bg-white/95 border-purple-200 hover:border-purple-400 text-slate-800 shadow-sm'
                    : 'bg-[#0e081a]/95 border-purple-500/25 hover:border-purple-400/55 text-slate-100 shadow-xl'
                }`}
              >
                {/* Top Metadata Row - zero pill clutter */}
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b ${
                    isLight ? 'border-purple-100' : 'border-purple-500/20'
                  } pb-3`}
                >
                  <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap text-xs">
                    <span className="font-mono font-black text-sm text-purple-400">#{ord.id}</span>
                    <span className="text-purple-600">·</span>
                    <span className="uppercase font-bold tracking-wider">{ord.platform}</span>
                    <span className="text-purple-600">·</span>
                    <span className={`font-mono ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {new Date(ord.createdAt).toLocaleString()}
                    </span>
                    <span className="text-purple-600">·</span>
                    {completionMins !== null ? (
                      <span className="text-emerald-400 font-black tabular-nums">
                        Finished in {completionMins} min{completionMins !== 1 ? 's' : ''}
                      </span>
                    ) : (
                      <span className="text-cyan-300 font-bold tabular-nums">
                        Elapsed {elapsedMins}m · Est. ~{ord.estimatedMinutes || 15}m
                      </span>
                    )}
                  </div>
                  <div>{renderStatusText(ord.status)}</div>
                </div>

                {/* Service & Target Link */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-8 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-black text-purple-400">
                        Service #{ord.serviceId}
                      </span>
                      <span className="text-purple-600">·</span>
                      <div className={`text-xs font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {ord.serviceName}
                      </div>
                    </div>
                    <div
                      className={`flex items-center gap-2 text-xs font-mono p-2.5 rounded-xl border overflow-hidden ${
                        isLight
                          ? 'text-purple-700 bg-purple-50/70 border-purple-200'
                          : 'text-cyan-300 bg-[#080511] border-purple-500/20'
                      }`}
                    >
                      <span className="truncate flex-1">{ord.link}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(ord.link);
                          soundManager.playPop();
                        }}
                        title="Copy Link"
                        className="p-1 hover:bg-purple-500/20 rounded text-slate-400 hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={ord.link}
                        target="_blank"
                        rel="noreferrer"
                        title="Open Link"
                        className="p-1 hover:bg-purple-500/20 rounded text-slate-400 hover:text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div
                    className={`md:col-span-4 p-3 rounded-2xl border flex items-center justify-between ${
                      isLight ? 'bg-purple-50/50 border-purple-200' : 'bg-[#080511]/85 border-purple-500/25'
                    }`}
                  >
                    <div>
                      <div className={`text-[10px] font-bold uppercase ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        Quantity
                      </div>
                      <div className={`text-sm font-black tabular-nums ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        {ord.quantity.toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-[10px] font-bold uppercase ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        Charge
                      </div>
                      <div className="text-sm font-black text-purple-400 font-mono tabular-nums">
                        ₱{ord.charge.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress Bar & Counters */}
                <div
                  className={`space-y-2 p-3 rounded-2xl border ${
                    isLight ? 'bg-purple-50/60 border-purple-200/60' : 'bg-[#080511]/75 border-purple-500/20'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                      Start: <span className={isLight ? 'text-slate-900' : 'text-slate-200'}>{ord.startCount}</span>
                    </span>
                    <span className="text-purple-400">{liveTrack?.deliveredPercent ?? pct}% Delivered</span>
                    <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>
                      Remains:{' '}
                      <span className={isLight ? 'text-slate-900' : 'text-slate-200'}>
                        {(liveTrack?.order?.remains ?? ord.remains).toLocaleString()}
                      </span>
                    </span>
                  </div>
                  <div className={`w-full h-2 ${isLight ? 'bg-purple-200/70' : 'bg-[#1a102d]'} rounded-full overflow-hidden`}>
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-cyan-400 transition-all duration-500"
                      style={{ width: `${liveTrack?.deliveredPercent ?? pct}%` }}
                    />
                  </div>
                </div>

                {(ord.providerError || (ord.refundedAmount && ord.refundedAmount > 0)) && (
                  <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 text-xs text-rose-300 flex flex-wrap items-center justify-between gap-2">
                    <span>{ord.providerError || 'Order closed with wallet protection refund.'}</span>
                    {ord.refundedAmount != null && ord.refundedAmount > 0 && (
                      <span className="font-mono font-black text-emerald-300">
                        Refunded ₱{ord.refundedAmount.toFixed(2)}
                      </span>
                    )}
                  </div>
                )}

                {/* Expandable Live Timeline Drawer */}
                {isExpanded && (
                  <div
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isLight ? 'bg-purple-50 border-purple-200' : 'bg-[#07040e] border-purple-500/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/20 pb-2 text-xs">
                      <span className="font-black text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5" />
                        <span>Live Processing Timeline</span>
                      </span>
                      {liveTrack && (
                        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-slate-300">
                          <span>Elapsed: {liveTrack.elapsedMinutes}m</span>
                          <span>·</span>
                          <span>Est. Remaining: {liveTrack.remainingEstimatedMinutes}m</span>
                          <span>·</span>
                          <span className="text-emerald-400">Delivered: {liveTrack.deliveredCount.toLocaleString()}</span>
                        </div>
                      )}
                    </div>

                    {trackingId === ord.id ? (
                      <div className="text-xs text-purple-300 py-2">Querying live backend status...</div>
                    ) : timeline.length === 0 ? (
                      <div className="text-xs text-slate-400">
                        Order queued at {new Date(ord.createdAt).toLocaleString()}.
                      </div>
                    ) : (
                      <div className="space-y-2.5 pl-2">
                        {timeline.map((entry, idx) => (
                          <div key={idx} className="flex items-start gap-3 text-xs">
                            <div className="w-2 h-2 rounded-full bg-purple-400 mt-1.5 shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-black text-purple-300">{entry.status}</span>
                                <span className="font-mono text-[11px] text-slate-400">
                                  {new Date(entry.timestamp).toLocaleString()}
                                </span>
                              </div>
                              {entry.note && <p className="text-slate-300 text-[11px] mt-0.5">{entry.note}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleToggleTrack(ord.id)}
                    className={`px-3.5 py-2 font-bold text-xs rounded-xl border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      isExpanded
                        ? 'bg-purple-600 text-white border-purple-400'
                        : isLight
                          ? 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
                          : 'bg-[#150c26] hover:bg-purple-600/20 text-purple-300 border-purple-500/35'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{isExpanded ? 'Hide Live Timeline' : 'Live Track Timeline'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  <div className="flex items-center gap-2">
                    {(ord.status === 'Pending' || ord.status === 'Processing') && (
                      <button
                        type="button"
                        onClick={() => handleCancel(ord.id)}
                        disabled={cancelingId === ord.id}
                        className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold text-xs rounded-xl border border-rose-500/35 transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{cancelingId === ord.id ? 'Canceling...' : 'Cancel & Refund'}</span>
                      </button>
                    )}

                    {(ord.status === 'Completed' || ord.status === 'In Progress' || ord.status === 'Partial') && (
                      <button
                        type="button"
                        onClick={() => handleRefill(ord.id)}
                        disabled={refillingId === ord.id || ord.refillRequested}
                        className={`px-3.5 py-2 font-bold text-xs rounded-xl border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          ord.refillRequested
                            ? 'bg-slate-800/80 text-slate-500 border-slate-700 cursor-not-allowed'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/35 cursor-pointer'
                        }`}
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${refillingId === ord.id ? 'animate-spin' : ''}`} />
                        <span>
                          {ord.refillRequested
                            ? 'Refill Requested'
                            : refillingId === ord.id
                              ? 'Triggering Refill...'
                              : 'Request Refill'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Send,
  Image as ImageIcon,
  Link as LinkIcon,
  X,
  Reply,
  Trash2,
  Shield,
  MessageCircle,
  Loader2,
  LogIn,
  RefreshCw,
  ArrowDown,
} from 'lucide-react';
import { User, ChatMessage } from '../types';
import { ChibiAvatar } from './ChibiAvatars';
import { uploadImageFile, isValidMediaInputUrl } from '../utils/mediaUpload';
import { parseApiResponse } from '../utils/apiHelper';
import { soundManager } from '../utils/audio';

interface OnlineUser {
  id: string;
  username: string;
  avatarChibi: string;
  role: User['role'];
}

interface ChatWorldViewProps {
  user: User | null;
  token: string | null;
  onOpenAuth: () => void;
  onPreviewUser: (target: { username: string; avatarChibi?: string; role?: string; isOnline?: boolean }) => void;
}

function formatRelativeTime(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (isNaN(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatFullTimestamp(iso: string): string {
  const ts = Date.parse(iso);
  if (isNaN(ts)) return '';
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDividerLabel(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (isNaN(ts)) return '';
  const diffMs = nowMs - ts;
  if (diffMs < 45_000) return 'Just now';
  const date = new Date(ts);
  const today = new Date(nowMs);
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  const timeStr = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today · ${timeStr}`;
  return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${timeStr}`;
}

const ChatMediaImage: React.FC<{
  src: string;
  hasText: boolean;
  onLoad: () => void;
  onOpen: (url: string) => void;
}> = ({ src, hasText, onLoad, onOpen }) => {
  const [resolvedSrc, setResolvedSrc] = useState(src);
  const [triedFirestore, setTriedFirestore] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setResolvedSrc(src);
    setTriedFirestore(false);
    setFailed(false);
  }, [src]);

  const handleError = () => {
    if (src.startsWith('/uploads/') && !triedFirestore) {
      setTriedFirestore(true);
      import('../utils/firestoreMedia')
        .then(({ loadMediaBlobUrlFromFirestore }) => loadMediaBlobUrlFromFirestore(src))
        .then((blobUrl) => {
          if (blobUrl) {
            setResolvedSrc(blobUrl);
          } else {
            setFailed(true);
          }
        })
        .catch(() => setFailed(true));
      return;
    }
    setFailed(true);
  };

  if (failed) {
    return (
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-purple-500/20 text-[11px] text-slate-400 ${
          hasText ? 'mb-1.5' : ''
        }`}
      >
        <ImageIcon className="w-3.5 h-3.5 shrink-0 text-slate-500" />
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt="Shared media"
      referrerPolicy="no-referrer"
      loading="lazy"
      onLoad={onLoad}
      onError={handleError}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(resolvedSrc);
      }}
      className={`rounded-xl max-h-60 w-auto max-w-full object-cover cursor-zoom-in bg-slate-950 ${
        hasText ? 'mb-1.5' : ''
      }`}
    />
  );
};

export const ChatWorldView: React.FC<ChatWorldViewProps> = ({
  user,
  token,
  onOpenAuth,
  onPreviewUser,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [connectionState, setConnectionState] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [unseenCount, setUnseenCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingExpiryRefs = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const isTypingSentRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef<boolean>(true);
  const userTokenRef = useRef<string | null>(token);
  const connectionStateRef = useRef<'connecting' | 'live' | 'reconnecting'>(connectionState);
  const chatInFlightRef = useRef<boolean>(false);
  const chatRateLimitUntilRef = useRef<number>(0);
  const lastRestFetchAtRef = useRef<number>(0);
  const rateLimitStreakRef = useRef<number>(0);
  const wsInitReceivedRef = useRef<boolean>(false);
  const connectFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  useEffect(() => {
    userTokenRef.current = token;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'auth', token: token || '' }));
    }
  }, [token]);

  // Keep relative timestamps fresh ("Just now" -> "1m" -> "2m" -> "1h")
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    nearBottomRef.current = true;
    setUnseenCount(0);
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior, block: 'end' });
    });
  }, []);

  const handleFeedScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    nearBottomRef.current = near;
    if (near) {
      setUnseenCount(0);
    }
  }, []);

  const mergeMessageList = useCallback(
    (incomingList: ChatMessage[], replaceMissing = false) => {
      if (!Array.isArray(incomingList)) return;
      const shouldStick = nearBottomRef.current;
      let addedOtherCount = 0;

      setMessages((prev) => {
        const byId = new Map<string, ChatMessage>();
        if (!replaceMissing) {
          for (const m of prev) {
            byId.set(m.id, m);
          }
        }
        const prevIds = new Set(prev.map((m) => m.id));
        const prevClientKeys = new Set(
          prev.filter((m) => m.clientTempId).map((m) => `${m.userId}:${m.clientTempId}`)
        );

        for (const incoming of incomingList) {
          if (!incoming || !incoming.id) continue;
          const clientKey = incoming.clientTempId ? `${incoming.userId}:${incoming.clientTempId}` : null;
          if (!byId.has(incoming.id) && !(clientKey && prevClientKeys.has(clientKey))) {
            if (!prevIds.has(incoming.id) && incoming.userId !== user?.id) {
              addedOtherCount++;
            }
          }
          byId.set(incoming.id, incoming);
        }

        const merged = Array.from(byId.values()).sort(
          (a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
        );
        return merged.slice(-150);
      });

      if (shouldStick || incomingList.some((m) => m.userId === user?.id && !replaceMissing)) {
        scrollToBottom(replaceMissing ? 'auto' : 'smooth');
      } else if (addedOtherCount > 0) {
        setUnseenCount((c) => c + addedOtherCount);
      }
    },
    [scrollToBottom, user?.id]
  );

  const mergeIncomingMessage = useCallback(
    (incoming: ChatMessage) => {
      const shouldStick = nearBottomRef.current || incoming.userId === user?.id;
      let wasNewOther = false;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) return prev;
        if (
          incoming.clientTempId &&
          prev.some((m) => m.clientTempId === incoming.clientTempId && m.userId === incoming.userId)
        ) {
          return prev;
        }
        if (incoming.userId !== user?.id) {
          wasNewOther = true;
        }
        const next = [...prev, incoming].sort(
          (a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
        );
        return next.slice(-150);
      });
      if (shouldStick) {
        scrollToBottom('smooth');
      } else if (wasNewOther) {
        setUnseenCount((c) => c + 1);
      }
    },
    [scrollToBottom, user?.id]
  );

  const fetchLatestMessages = useCallback(
    async (showSpinner = false) => {
      if (chatInFlightRef.current) return;
      const now = Date.now();
      if (now < chatRateLimitUntilRef.current) return;
      const minGapMs = showSpinner ? 3_000 : 20_000;
      if (now - lastRestFetchAtRef.current < minGapMs) return;

      chatInFlightRef.current = true;
      lastRestFetchAtRef.current = now;
      if (showSpinner) setRefreshing(true);
      try {
        const res = await fetch('/api/chatworld/messages', { cache: 'no-store' });
        if (res.status === 429) {
          const streak = Math.min(rateLimitStreakRef.current++, 2);
          const retryAfter = Number(res.headers.get('retry-after'));
          const fallbackMs = Math.min(30_000 * Math.pow(2, streak), 120_000);
          const cooldownMs =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(Math.max(retryAfter * 1000, 30_000), 120_000)
              : fallbackMs;
          chatRateLimitUntilRef.current = Date.now() + cooldownMs;
          return;
        }
        const { ok, data } = await parseApiResponse<{ messages?: ChatMessage[]; onlineUsers?: OnlineUser[] }>(res);
        if (ok && data) {
          rateLimitStreakRef.current = 0;
          if (Array.isArray(data.messages)) {
            mergeMessageList(data.messages, false);
          }
          if (Array.isArray(data.onlineUsers)) {
            setOnlineUsers(data.onlineUsers);
          }
        }
      } catch {
        // silent fallback
      } finally {
        chatInFlightRef.current = false;
        if (showSpinner) setRefreshing(false);
      }
    },
    [mergeMessageList]
  );

  // Only fall back to an initial REST hydrate if WebSocket chat:init hasn't arrived within 4s
  useEffect(() => {
    const initialFallbackTimer = setTimeout(() => {
      if (!wsInitReceivedRef.current && document.visibilityState === 'visible') {
        void fetchLatestMessages(false);
      }
    }, 4_000);

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() < chatRateLimitUntilRef.current) return;
      if (connectionStateRef.current !== 'live') {
        if (
          !wsRef.current ||
          wsRef.current.readyState === WebSocket.CLOSED ||
          wsRef.current.readyState === WebSocket.CLOSING
        ) {
          connectFnRef.current?.();
        }
        if (Date.now() - lastRestFetchAtRef.current >= 30_000) {
          void fetchLatestMessages(false);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(initialFallbackTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchLatestMessages]);

  // Low-frequency safety REST sync only when WS is not live and tab is visible
  useEffect(() => {
    if (connectionState === 'live') return;
    const id = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() < chatRateLimitUntilRef.current) return;
      void fetchLatestMessages(false);
    }, 30_000);
    return () => clearInterval(id);
  }, [connectionState, fetchLatestMessages]);

  // Real-time WebSocket connection with visibility-aware exponential backoff reconnect
  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') return;
      if (
        wsRef.current &&
        (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      const cooldownRemaining = chatRateLimitUntilRef.current - Date.now();
      if (cooldownRemaining > 0) {
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(connect, cooldownRemaining + 500);
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = userTokenRef.current ? `?token=${encodeURIComponent(userTokenRef.current)}` : '';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/chatworld${qs}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) return;
        reconnectAttemptRef.current = 0;
        rateLimitStreakRef.current = 0;
        setConnectionState('live');
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let payload: any;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!payload || typeof payload !== 'object') return;

        if (payload.type === 'chat:init') {
          wsInitReceivedRef.current = true;
          if (Array.isArray(payload.messages)) {
            mergeMessageList(payload.messages, false);
          }
          if (Array.isArray(payload.onlineUsers)) {
            setOnlineUsers(payload.onlineUsers);
          }
          return;
        }

        if (payload.type === 'chat:presence' && Array.isArray(payload.onlineUsers)) {
          setOnlineUsers(payload.onlineUsers);
          return;
        }

        if (payload.type === 'chat:message' && payload.message) {
          const incomingMsg = payload.message as ChatMessage;
          mergeIncomingMessage(incomingMsg);
          if (incomingMsg.userId && incomingMsg.avatarChibi) {
            setMessages((prev) =>
              prev.map((m) =>
                m.userId === incomingMsg.userId && m.avatarChibi !== incomingMsg.avatarChibi
                  ? { ...m, avatarChibi: incomingMsg.avatarChibi }
                  : m
              )
            );
            setOnlineUsers((prev) =>
              prev.map((u) =>
                u.id === incomingMsg.userId && u.avatarChibi !== incomingMsg.avatarChibi
                  ? { ...u, avatarChibi: incomingMsg.avatarChibi }
                  : u
              )
            );
          }
          if (incomingMsg.userId !== user?.id) {
            soundManager.playPop();
          }
          return;
        }

        if (payload.type === 'chat:deleted' && payload.id) {
          setMessages((prev) => prev.filter((m) => m.id !== payload.id));
          return;
        }

        if (payload.type === 'user:avatar_updated' && payload.userId && payload.avatarChibi) {
          setMessages((prev) =>
            prev.map((m) =>
              m.userId === payload.userId ? { ...m, avatarChibi: payload.avatarChibi } : m
            )
          );
          setOnlineUsers((prev) =>
            prev.map((u) =>
              u.id === payload.userId ? { ...u, avatarChibi: payload.avatarChibi } : u
            )
          );
          return;
        }

        if (payload.type === 'chat:typing' && payload.userId && payload.username) {
          if (payload.userId === user?.id) return;
          const uid = String(payload.userId);
          const existingTimer = typingExpiryRefs.current.get(uid);
          if (existingTimer) clearTimeout(existingTimer);

          if (payload.isTyping) {
            setTypingUsers((prev) => ({ ...prev, [uid]: String(payload.username) }));
            const expiry = setTimeout(() => {
              setTypingUsers((prev) => {
                const next = { ...prev };
                delete next[uid];
                return next;
              });
              typingExpiryRefs.current.delete(uid);
            }, 3500);
            typingExpiryRefs.current.set(uid, expiry);
          } else {
            setTypingUsers((prev) => {
              const next = { ...prev };
              delete next[uid];
              return next;
            });
            typingExpiryRefs.current.delete(uid);
          }
          return;
        }

        if (payload.type === 'chat:error' && payload.error) {
          setErrorMsg(String(payload.error));
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        wsRef.current = null;
        setConnectionState('reconnecting');
        if (document.visibilityState === 'hidden') return;
        const attempt = Math.min(reconnectAttemptRef.current++, 4);
        const backoffDelay = Math.min(2000 * Math.pow(2, attempt), 30_000);
        const cooldownDelay = Math.max(0, chatRateLimitUntilRef.current - Date.now());
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(connect, Math.max(backoffDelay, cooldownDelay));
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    };

    connectFnRef.current = connect;
    connect();

    return () => {
      disposed = true;
      connectFnRef.current = null;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingExpiryRefs.current.forEach((t) => clearTimeout(t));
      typingExpiryRefs.current.clear();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [mergeIncomingMessage, mergeMessageList, user?.id]);

  const emitTyping = (isTyping: boolean) => {
    if (!user || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    if (isTypingSentRef.current === isTyping) return;
    isTypingSentRef.current = isTyping;
    wsRef.current.send(JSON.stringify({ type: 'chat:typing', isTyping }));
  };

  const handleTextChange = (val: string) => {
    setText(val);
    if (!user) return;
    if (val.trim().length > 0) {
      emitTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        emitTyping(false);
      }, 2200);
    } else {
      emitTyping(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const result = await uploadImageFile(file, 'chat', token);
      if (result.success && result.url) {
        setMediaUrl(result.url);
        setShowUrlInput(false);
        soundManager.playPop();
      } else {
        setErrorMsg(result.error || 'Failed to upload image/GIF.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAttachUrl = () => {
    const trimmed = urlDraft.trim();
    if (!isValidMediaInputUrl(trimmed)) {
      setErrorMsg('Enter a valid http(s) image or GIF URL.');
      return;
    }
    setErrorMsg('');
    setMediaUrl(trimmed);
    setUrlDraft('');
    setShowUrlInput(false);
    soundManager.playPop();
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !token) {
      onOpenAuth();
      return;
    }
    const cleanText = text.trim();
    const cleanMedia = mediaUrl.trim();
    if (!cleanText && !cleanMedia) return;

    setErrorMsg('');
    setSending(true);
    emitTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    const clientTempId = `tmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const payload = {
      text: cleanText,
      mediaUrl: cleanMedia || undefined,
      clientTempId,
      replyToId: replyTo?.id,
      replyToUsername: replyTo?.username,
      replyToPreview: replyTo ? (replyTo.text || '[Image / GIF]').slice(0, 90) : undefined,
    };

    try {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'chat:send', ...payload }));
        setText('');
        setMediaUrl('');
        setReplyTo(null);
        soundManager.playPop();
      } else {
        const res = await fetch('/api/chatworld/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.status === 429) {
          const streak = Math.min(rateLimitStreakRef.current++, 2);
          chatRateLimitUntilRef.current = Date.now() + Math.min(30_000 * Math.pow(2, streak), 120_000);
          setErrorMsg('Connection busy — please wait a moment and send again.');
          return;
        }
        const { ok, data, error } = await parseApiResponse<{ message?: ChatMessage; error?: string }>(res);
        if (!ok || !data?.message) {
          setErrorMsg(data?.error || error || 'Failed to send message.');
          return;
        }
        mergeIncomingMessage(data.message);
        setText('');
        setMediaUrl('');
        setReplyTo(null);
        soundManager.playPop();
      }
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!user || !token) return;
    setActiveMsgId(null);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat:delete', id: msgId }));
      return;
    }
    const res = await fetch(`/api/chatworld/messages/${encodeURIComponent(msgId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 429) {
      const streak = Math.min(rateLimitStreakRef.current++, 2);
      chatRateLimitUntilRef.current = Date.now() + Math.min(30_000 * Math.pow(2, streak), 120_000);
      setErrorMsg('Connection busy — please wait a moment and try again.');
      return;
    }
    const { ok } = await parseApiResponse(res);
    if (ok) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  };

  const onlineIdSet = new Set(onlineUsers.map((u) => u.id));
  const typingList = Object.values(typingUsers);
  const isAdmin =
    user?.role === 'admin' || ['anon', 'owner'].includes((user?.username || '').toLowerCase());

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-col h-[calc(100dvh-5.15rem)] sm:h-[calc(100dvh-5.9rem)] rounded-2xl sm:rounded-3xl bg-[#0c0716]/95 border border-purple-500/30 shadow-2xl shadow-purple-950/60 overflow-hidden backdrop-blur-xl">
        {/* Minimal top controls strip so chat feed fills the screen */}
        <div className="px-2.5 py-1.5 border-b border-purple-500/15 bg-[#0f091d]/90 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto scrollbar-none">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold shrink-0 pr-1 border-r border-purple-500/20">
              <span
                className={`w-2 h-2 rounded-full ${
                  connectionState === 'live'
                    ? 'bg-emerald-400 animate-pulse'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className={connectionState === 'live' ? 'text-emerald-300' : 'text-amber-300'}>
                {onlineUsers.length} online
              </span>
            </span>

            {onlineUsers.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() =>
                  onPreviewUser({
                    username: member.username,
                    avatarChibi: member.avatarChibi,
                    role: member.role,
                    isOnline: true,
                  })
                }
                title={`@${member.username}`}
                className="flex items-center gap-1 shrink-0 hover:opacity-90 transition cursor-pointer"
              >
                <div className="relative">
                  <ChibiAvatar type={member.avatarChibi} size="xs" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-[#0f091d]" />
                </div>
                <span className="text-[10px] font-bold text-slate-300 max-w-[64px] truncate hidden sm:inline">
                  {member.username}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void fetchLatestMessages(true)}
            title="Refresh messages"
            aria-label="Refresh messages"
            className="p-1.5 rounded-lg bg-slate-900/70 hover:bg-purple-500/20 text-slate-300 hover:text-white transition shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-purple-300' : ''}`} />
          </button>
        </div>

        {/* Message Feed */}
        <div
          ref={listRef}
          onScroll={handleFeedScroll}
          className="relative flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-1.5 scroll-smooth"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10 space-y-2">
              <div className="w-14 h-14 rounded-3xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center">
                <MessageCircle className="w-7 h-7 text-purple-300" />
              </div>
              <h3 className="text-sm font-black text-white">Welcome to ChatWorld</h3>
              <p className="text-xs text-slate-400 max-w-xs">
                Say hi, drop a GIF or photo, and tap anyone&apos;s avatar to preview their profile live.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const prev = idx > 0 ? messages[idx - 1] : null;
              const next = idx < messages.length - 1 ? messages[idx + 1] : null;
              const isOwn = !!user && msg.userId === user.id;

              const msgTs = Date.parse(msg.createdAt || '') || nowTick;
              const prevTs = prev ? Date.parse(prev.createdAt || '') || 0 : 0;
              const nextTs = next ? Date.parse(next.createdAt || '') || 0 : 0;

              const showDivider = !prev || msgTs - prevTs > 20 * 60_000;
              const groupedWithPrev = !showDivider && prev && prev.userId === msg.userId && msgTs - prevTs < 5 * 60_000;
              const groupedWithNext =
                !!next && next.userId === msg.userId && nextTs - msgTs < 5 * 60_000;

              const canDelete = isOwn || isAdmin;
              const showMeta = activeMsgId === msg.id;
              const isSuperMsg = ['anon', 'owner'].includes(msg.username.toLowerCase());
              const isMemberOnline = onlineIdSet.has(msg.userId);
              const relativeTime = formatRelativeTime(msg.createdAt, nowTick);

              const bubbleRadius = isOwn
                ? `${groupedWithPrev ? 'rounded-tr-md' : 'rounded-tr-2xl'} ${
                    groupedWithNext ? 'rounded-br-md' : 'rounded-br-2xl'
                  } rounded-l-2xl`
                : `${groupedWithPrev ? 'rounded-tl-md' : 'rounded-tl-2xl'} ${
                    groupedWithNext ? 'rounded-bl-md' : 'rounded-bl-2xl'
                  } rounded-r-2xl`;

              return (
                <React.Fragment key={msg.id}>
                  {showDivider && (
                    <div className="flex justify-center my-3">
                      <span className="text-[10px] font-bold text-slate-400 px-3 py-1 rounded-full bg-slate-900/80 border border-purple-500/15">
                        {formatDividerLabel(msg.createdAt, nowTick)}
                      </span>
                    </div>
                  )}

                  <div
                    className={`flex items-end gap-2 group ${isOwn ? 'justify-end' : 'justify-start'} ${
                      groupedWithPrev ? 'mt-0.5' : 'mt-3'
                    }`}
                  >
                    {/* Incoming Avatar Slot */}
                    {!isOwn && (
                      <div className="w-8 shrink-0">
                        {!groupedWithNext && (
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewUser({
                                username: msg.username,
                                avatarChibi: msg.avatarChibi,
                                role: msg.role,
                                isOnline: isMemberOnline,
                              })
                            }
                            title={`Preview @${msg.username}`}
                            className="relative block cursor-pointer hover:scale-105 transition"
                          >
                            <ChibiAvatar type={msg.avatarChibi} size="sm" />
                            {isMemberOnline && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0c0716]" />
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    <div className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${isOwn ? 'items-end' : 'items-start'}`}>
                      {!isOwn && !groupedWithPrev && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewUser({
                              username: msg.username,
                              avatarChibi: msg.avatarChibi,
                              role: msg.role,
                              isOnline: isMemberOnline,
                            })
                          }
                          className="flex items-center gap-1.5 mb-1 px-1 text-[11px] font-bold text-slate-300 hover:text-purple-200 cursor-pointer"
                        >
                          <span>@{msg.username}</span>
                          {isSuperMsg ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-300 font-black uppercase">
                              <Shield className="w-2.5 h-2.5" /> Owner
                            </span>
                          ) : msg.role === 'admin' ? (
                            <span className="inline-flex items-center gap-0.5 text-[9px] text-amber-300 font-black uppercase">
                              <Shield className="w-2.5 h-2.5" /> Staff
                            </span>
                          ) : null}
                        </button>
                      )}

                      <div className={`flex items-center gap-1.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div
                          onClick={() => setActiveMsgId((prevId) => (prevId === msg.id ? null : msg.id))}
                          title={formatFullTimestamp(msg.createdAt)}
                          className={`cursor-pointer transition ${bubbleRadius} ${
                            msg.mediaUrl && !msg.text
                              ? 'p-1 bg-slate-900/70 border border-purple-500/25'
                              : isOwn
                              ? 'px-3.5 py-2 bg-gradient-to-br from-purple-600 via-fuchsia-600 to-indigo-600 text-white shadow-md shadow-purple-950/50'
                              : 'px-3.5 py-2 bg-[#1b142c] border border-purple-500/20 text-slate-100'
                          }`}
                        >
                          {msg.replyToUsername && (
                            <div
                              className={`mb-1.5 px-2.5 py-1 rounded-xl border-l-2 text-[10px] leading-snug ${
                                isOwn
                                  ? 'bg-black/25 border-white/60 text-purple-100'
                                  : 'bg-slate-950/60 border-purple-400 text-slate-300'
                              }`}
                            >
                              <div className="font-bold">@{msg.replyToUsername}</div>
                              <div className="truncate opacity-85">{msg.replyToPreview || 'Attachment'}</div>
                            </div>
                          )}

                          {msg.mediaUrl && (
                            <ChatMediaImage
                              src={msg.mediaUrl}
                              hasText={Boolean(msg.text)}
                              onLoad={() => {
                                if (nearBottomRef.current) {
                                  scrollToBottom('auto');
                                }
                              }}
                              onOpen={(url) => setLightboxUrl(url)}
                            />
                          )}

                          {msg.text && (
                            <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          )}
                        </div>

                        {/* Quick Hover/Tap Actions */}
                        <div
                          className={`flex items-center gap-1 transition-opacity ${
                            showMeta ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {user && (
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              title="Reply"
                              className="p-1.5 rounded-full bg-slate-900/90 hover:bg-purple-600/30 text-slate-400 hover:text-white cursor-pointer"
                            >
                              <Reply className="w-3 h-3" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id)}
                              title="Delete"
                              className="p-1.5 rounded-full bg-slate-900/90 hover:bg-rose-600/30 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {(!groupedWithNext || showMeta) && (
                        <span className="mt-1 px-1 text-[10px] font-semibold text-slate-400 tabular-nums">
                          {showMeta ? formatFullTimestamp(msg.createdAt) : relativeTime}
                        </span>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}

          {typingList.length > 0 && (
            <div className="flex items-center gap-2 pt-2 px-1">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#1b142c] border border-purple-500/20 text-[11px] text-purple-200 font-semibold">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:120ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:240ms]" />
                </span>
                <span>
                  {typingList.length === 1
                    ? `@${typingList[0]} is typing...`
                    : `${typingList.length} people typing...`}
                </span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* New Message Jump Bar */}
        {unseenCount > 0 && (
          <div className="flex justify-center -mt-10 mb-2 relative z-10 pointer-events-none">
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-cyan-600 text-white text-[11px] font-black shadow-lg shadow-purple-950/70 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>{unseenCount} new {unseenCount === 1 ? 'message' : 'messages'}</span>
            </button>
          </div>
        )}

        {/* Composer / Guest Bar */}
        <div className="p-3 border-t border-purple-500/25 bg-[#0a0614] shrink-0 space-y-2">
          {errorMsg && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-[11px] text-rose-200 font-semibold">
              <span className="truncate">{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!user ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-2xl bg-slate-900/80 border border-purple-500/25">
              <span className="text-xs text-slate-300 font-semibold">
                Sign in to join ChatWorld and share GIFs or photos.
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 text-xs font-black text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            </div>
          ) : (
            <>
              {replyTo && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-purple-500/15 border border-purple-500/30 text-[11px]">
                  <div className="min-w-0">
                    <span className="font-bold text-purple-300">Replying to @{replyTo.username}</span>
                    <p className="text-slate-300 truncate">{replyTo.text || '[Image / GIF]'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {mediaUrl && (
                <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-slate-900/80 border border-purple-500/30 w-fit max-w-full">
                  <img
                    src={mediaUrl}
                    alt="Attachment preview"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover bg-slate-950"
                  />
                  <div className="min-w-0 pr-1">
                    <div className="text-[11px] font-bold text-purple-200">Media ready</div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[160px]">{mediaUrl}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMediaUrl('')}
                    className="p-1 rounded-lg bg-slate-800 hover:bg-rose-500/30 text-slate-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {showUrlInput && (
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAttachUrl();
                      }
                    }}
                    placeholder="Paste GIF or image URL (https://...)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border border-purple-500/30 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                  />
                  <button
                    type="button"
                    onClick={handleAttachUrl}
                    className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shrink-0 cursor-pointer"
                  >
                    Attach
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput(false)}
                    className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-center gap-1.5 sm:gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload Image or GIF"
                  className="p-2.5 rounded-full bg-slate-900 hover:bg-purple-500/20 border border-purple-500/25 text-purple-300 transition shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowUrlInput((s) => !s)}
                  title="Attach Image / GIF URL"
                  className={`p-2.5 rounded-full border transition shrink-0 cursor-pointer ${
                    showUrlInput
                      ? 'bg-purple-600 border-purple-400 text-white'
                      : 'bg-slate-900 hover:bg-purple-500/20 border-purple-500/25 text-cyan-300'
                  }`}
                >
                  <LinkIcon className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => handleTextChange(e.target.value)}
                  placeholder="Aa  Message ChatWorld..."
                  maxLength={1000}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-[#171127] border border-purple-500/30 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-purple-400"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!text.trim() && !mediaUrl.trim())}
                  aria-label="Send message"
                  className="p-2.5 rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-600 to-cyan-500 hover:brightness-110 disabled:opacity-45 text-white shadow-lg shadow-purple-900/50 transition shrink-0 cursor-pointer"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Media Lightbox Preview */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full preview"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};

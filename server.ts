import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import zlib from 'zlib';
import { WebSocketServer, WebSocket } from 'ws';
import { chibiStore } from './server/store.js';
import { saveMediaToFirestore, loadMediaFromFirestore } from './server/mediaStore.js';
import { User, OrderStatus, ChatMessage } from './src/types.js';
import { fetchProviderBalance, forwardOrderToProvider, isProviderInCooldown } from './server/smmApi.js';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? Number(process.env.PORT) || 3000 : 3000;

app.use(express.json({ limit: '10mb' }));
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err && err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  next(err);
});
app.use(express.urlencoded({ extended: true }));

// Simple Token Session Helper in Memory with Persistent Token Fallback
const SESSIONS = new Map<string, string>(); // token -> userId

function resolveAuthState(req: Request): { user: User | null; hasToken: boolean; invalidToken: boolean; blocked: boolean } {
  const authHeader = req.headers.authorization;
  if (!authHeader) return { user: null, hasToken: false, invalidToken: false, blocked: false };
  const token = authHeader.replace('Bearer ', '').trim();
  if (!token) return { user: null, hasToken: false, invalidToken: false, blocked: false };

  let userId = SESSIONS.get(token);
  if (!userId) {
    // Session token format is session_${user.id}_${timestamp}
    if (token.startsWith('session_')) {
      const lastUnderscore = token.lastIndexOf('_');
      if (lastUnderscore > 8) {
        userId = token.substring(8, lastUnderscore);
      }
    } else {
      userId = token;
    }
  }

  if (!userId) return { user: null, hasToken: true, invalidToken: true, blocked: false };
  const user = chibiStore.getUserById(userId) || null;
  if (!user) {
    return { user: null, hasToken: true, invalidToken: true, blocked: false };
  }
  if (user.isBlocked) {
    return { user: null, hasToken: true, invalidToken: false, blocked: true };
  }

  // Re-cache session in memory and update activity without writing disk/Firestore on every poll
  SESSIONS.set(token, user.id);
  chibiStore.touchUserActivity(user);
  return { user, hasToken: true, invalidToken: false, blocked: false };
}

function resolveUserByToken(rawToken?: string | null): User | null {
  const token = (rawToken || '').replace('Bearer ', '').trim();
  if (!token) return null;

  let userId = SESSIONS.get(token);
  if (!userId) {
    if (token.startsWith('session_')) {
      const lastUnderscore = token.lastIndexOf('_');
      if (lastUnderscore > 8) {
        userId = token.substring(8, lastUnderscore);
      }
    } else {
      userId = token;
    }
  }

  if (!userId) return null;
  const user = chibiStore.getUserById(userId) || null;
  if (user) {
    SESSIONS.set(token, user.id);
    chibiStore.touchUserActivity(user);
  }
  return user;
}

function getAuthenticatedUser(req: Request): User | null {
  return resolveUserByToken(req.headers.authorization || null);
}

const VALID_CHIBI_IDS = new Set(['neko', 'sakura', 'mecha', 'dragon', 'bunny']);
const UPLOADS_ROOT = path.join(process.cwd(), 'public', 'uploads');

function isValidHttpOrUploadUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const val = raw.trim();
  if (!val || val.length > 600) return false;
  if (val.startsWith('/uploads/')) {
    if (val.includes('..') || val.includes('\\')) return false;
    return /^\/uploads\/(avatars|chat)\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|gif)(?:\?[a-zA-Z0-9_=&.-]+)?$/i.test(val);
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidAvatarValue(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const val = raw.trim();
  if (VALID_CHIBI_IDS.has(val)) return true;
  return isValidHttpOrUploadUrl(val);
}

function detectImageExtension(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // GIF: GIF87a or GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

interface WsClientRecord {
  ws: WebSocket;
  user: User | null;
  isAlive: boolean;
}

const wsClients = new Set<WsClientRecord>();

function getOnlineUsers() {
  const byId = new Map<string, { id: string; username: string; avatarChibi: string; role: User['role'] }>();
  for (const client of wsClients) {
    if (client.ws.readyState === WebSocket.OPEN && client.user) {
      const live = chibiStore.getUserById(client.user.id) || client.user;
      byId.set(live.id, {
        id: live.id,
        username: live.username,
        avatarChibi: live.avatarChibi || 'neko',
        role: live.role,
      });
    }
  }
  return Array.from(byId.values());
}

function broadcastWs(payload: Record<string, any>, exclude?: WebSocket) {
  const encoded = JSON.stringify(payload);
  for (const client of wsClients) {
    if (client.ws !== exclude && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(encoded);
      } catch {
        // ignore broken pipe; heartbeat cleans up
      }
    }
  }
}

function broadcastPresence() {
  broadcastWs({ type: 'chat:presence', onlineUsers: getOnlineUsers() });
}

function createAndBroadcastChatMessage(
  user: User,
  payload: {
    text?: unknown;
    mediaUrl?: unknown;
    clientTempId?: unknown;
    replyToId?: unknown;
    replyToUsername?: unknown;
    replyToPreview?: unknown;
  }
): { message?: ChatMessage; error?: string } {
  const cleanText = typeof payload.text === 'string' ? payload.text.trim().slice(0, 1000) : '';
  let cleanMedia: string | undefined;
  if (payload.mediaUrl !== undefined && payload.mediaUrl !== null && String(payload.mediaUrl).trim() !== '') {
    if (!isValidHttpOrUploadUrl(payload.mediaUrl)) {
      return { error: 'Invalid image or GIF URL. Use an http(s) link or uploaded file.' };
    }
    cleanMedia = payload.mediaUrl.trim();
  }
  if (!cleanText && !cleanMedia) {
    return { error: 'Message text or image/GIF is required.' };
  }

  const liveUser = chibiStore.getUserById(user.id) || user;
  const msg: ChatMessage = {
    id: `msg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    clientTempId:
      typeof payload.clientTempId === 'string' && payload.clientTempId.trim().length > 0
        ? payload.clientTempId.trim().slice(0, 80)
        : undefined,
    userId: liveUser.id,
    username: liveUser.username,
    avatarChibi: liveUser.avatarChibi || 'neko',
    role: liveUser.role,
    text: cleanText,
    mediaUrl: cleanMedia,
    createdAt: new Date().toISOString(),
    replyToId: typeof payload.replyToId === 'string' ? payload.replyToId.slice(0, 80) : undefined,
    replyToUsername:
      typeof payload.replyToUsername === 'string' ? payload.replyToUsername.slice(0, 40) : undefined,
    replyToPreview:
      typeof payload.replyToPreview === 'string' ? payload.replyToPreview.slice(0, 120) : undefined,
  };

  const stored = chibiStore.addChatMessage(msg);
  broadcastWs({ type: 'chat:message', message: stored });
  return { message: stored };
}

// ==========================================
// COMPRESSION & CATALOG BUFFER CACHE
// ==========================================

let cachedServicesPayload: {
  version: number;
  etag: string;
  raw: Buffer;
  gzip: Buffer;
} | null = null;

function getServicesPayloadCache() {
  const version = chibiStore.getCatalogVersion();
  if (cachedServicesPayload && cachedServicesPayload.version === version) {
    return cachedServicesPayload;
  }
  const { services, insights } = chibiStore.getServiceInsightsAndCatalog();
  const raw = Buffer.from(JSON.stringify({ services, insights }), 'utf-8');
  const gzip = zlib.gzipSync(raw, { level: 6 });
  cachedServicesPayload = {
    version,
    etag: `"svc-v${version}-${gzip.length}"`,
    raw,
    gzip,
  };
  return cachedServicesPayload;
}

function sendCompressedJson(
  req: Request,
  res: Response,
  data: unknown,
  cacheControl = 'no-store'
) {
  const raw = Buffer.from(JSON.stringify(data), 'utf-8');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  res.setHeader('Cache-Control', cacheControl);

  if (acceptEncoding.includes('gzip') && raw.length > 1024) {
    const gzip = zlib.gzipSync(raw, { level: 6 });
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', gzip.length);
    return res.send(gzip);
  }

  res.setHeader('Content-Length', raw.length);
  return res.send(raw);
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized. Please login.' });
  }
  if (user.isBlocked) {
    return res.status(403).json({ error: 'you are block by owner because of behavior' });
  }
  (req as any).user = user;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = getAuthenticatedUser(req);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden. Admin access required.' });
  }
  if (user.isBlocked) {
    return res.status(403).json({ error: 'you are block by owner because of behavior' });
  }
  (req as any).user = user;
  next();
}

function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const user = getAuthenticatedUser(req);
  if (!user || !['anon', 'owner'].includes(user.username.toLowerCase())) {
    return res.status(403).json({ error: 'Forbidden. Super Admin access (@anon / @owner) required.' });
  }
  if (user.isBlocked) {
    return res.status(403).json({ error: 'you are block by owner because of behavior' });
  }
  (req as any).user = user;
  next();
}

// ==========================================
// 1. AUTHENTICATION ENDPOINTS (USERNAME & PASSWORD ONLY)
// ==========================================

const handleRegisterRequest = (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password || typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = username.trim();
  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters long' });
  }

  const existing = chibiStore.getUserByUsername(cleanUsername);
  if (existing) {
    return res.status(400).json({ error: 'Username already taken. Please choose another.' });
  }

  const isAdminName = ['admin', 'anon', 'owner'].includes(cleanUsername.toLowerCase());
  const role = isAdminName ? 'admin' : 'user';
  const user = chibiStore.createUser(cleanUsername, role);
  if (isValidAvatarValue(req.body?.avatarChibi)) {
    chibiStore.updateUserAvatar(user, req.body.avatarChibi.trim());
  }

  const token = `session_${user.id}_${Date.now()}`;
  SESSIONS.set(token, user.id);

  return res.json({
    success: true,
    token,
    user,
    message: `Konnichiwa ${user.username}! Account created with free ₱100 trial balance! ✨`,
  });
};

const handleLoginRequest = (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || typeof username !== 'string') {
    return res.status(400).json({ error: 'Username is required' });
  }

  const cleanUsername = username.trim();
  let user = chibiStore.getUserByUsername(cleanUsername);

  if (!user) {
    // If logging in as admin, anon, or owner for first time, create admin user automatically
    if (['admin', 'anon', 'owner'].includes(cleanUsername.toLowerCase())) {
      user = chibiStore.createUser(cleanUsername, 'admin');
    } else {
      return res.status(400).json({ error: 'Invalid username or password' });
    }
  } else if (['admin', 'anon', 'owner'].includes(cleanUsername.toLowerCase()) && user.role !== 'admin') {
    user.role = 'admin';
    chibiStore.updateUser(user);
  }

  if (user.isBlocked) {
    return res.status(403).json({ error: 'you are block by owner because of behavior' });
  }

  const token = `session_${user.id}_${Date.now()}`;
  SESSIONS.set(token, user.id);

  return res.json({
    success: true,
    token,
    user,
    message: `Welcome back, ${user.username}! ✨`,
  });
};

const handleMeRequest = (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Not logged in' });
  }
  return res.json({ user });
};

app.post('/api/auth/register', handleRegisterRequest);
app.post('/api/register', handleRegisterRequest);

app.post('/api/auth/login', handleLoginRequest);
app.post('/api/login', handleLoginRequest);

app.get('/api/auth/me', handleMeRequest);
app.get('/api/me', handleMeRequest);

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.replace('Bearer ', '').trim();
    SESSIONS.delete(token);
  }
  return res.json({ success: true });
});

app.post('/api/auth/heartbeat', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  return res.json({ success: true, user: chibiStore.getUserById(user.id) });
});

app.post('/api/auth/avatar', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { avatarChibi } = req.body || {};
  if (!isValidAvatarValue(avatarChibi)) {
    return res.status(400).json({
      error: 'Invalid avatar. Choose a preset chibi, upload a PNG/JPG/WEBP/GIF image, or paste a valid http(s) image URL.',
    });
  }
  const cleanAvatar = avatarChibi.trim();
  chibiStore.updateUserAvatar(user, cleanAvatar);
  broadcastWs({
    type: 'user:avatar_updated',
    userId: user.id,
    username: user.username,
    avatarChibi: user.avatarChibi,
  });
  broadcastPresence();
  return res.json({ success: true, user });
});

app.post('/api/uploads/image', requireAuth, async (req: Request, res: Response) => {
  const { dataUrl, scope } = req.body || {};
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Please select a valid PNG, JPG, WEBP, or GIF image.' });
  }
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return res.status(400).json({ error: 'Unsupported format. Only PNG, JPG, WEBP, and GIF are allowed.' });
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  const maxBytes = 5 * 1024 * 1024;
  if (!buffer.length || buffer.length > maxBytes) {
    return res.status(400).json({ error: 'Image must be smaller than 5 MB.' });
  }
  const detected = detectImageExtension(buffer);
  if (!detected) {
    return res.status(400).json({ error: 'File contents do not match a valid PNG, JPG, WEBP, or GIF image.' });
  }

  const bucket: 'avatars' | 'chat' = scope === 'chat' ? 'chat' : 'avatars';
  const targetDir = path.join(UPLOADS_ROOT, bucket);
  fs.mkdirSync(targetDir, { recursive: true });
  const filename = `${Date.now().toString(36)}_${crypto.randomBytes(8).toString('hex')}.${detected.ext}`;
  const filePath = path.join(targetDir, filename);
  fs.writeFileSync(filePath, buffer);

  // Sync binary chunks to Firestore so ais-pre and other instances never return 404
  const synced = await saveMediaToFirestore(bucket, filename, detected.mime, buffer);
  const url = `/uploads/${bucket}/${filename}`;
  return res.json({ success: true, url, mime: detected.mime, size: buffer.length, synced });
});

app.get('/api/users/public/:identifier', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const profile = chibiStore.getPublicUserProfile(req.params.identifier || '');
  if (!profile) {
    return res.status(404).json({ error: 'User not found' });
  }
  const onlineIds = new Set(getOnlineUsers().map((u) => u.id));
  return res.json({ profile: { ...profile, isOnline: onlineIds.has(profile.id) } });
});

app.get('/api/chatworld/messages', (_req: Request, res: Response) => {
  return res.json({
    messages: chibiStore.getChatMessages(100),
    onlineUsers: getOnlineUsers(),
  });
});

app.post('/api/chatworld/messages', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const result = createAndBroadcastChatMessage(user, req.body || {});
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ success: true, message: result.message });
});

app.delete('/api/chatworld/messages/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { deleted, error } = chibiStore.deleteChatMessage(req.params.id, user);
  if (!deleted) {
    return res.status(error?.includes('own') ? 403 : 404).json({ error: error || 'Failed to delete message' });
  }
  broadcastWs({ type: 'chat:deleted', id: req.params.id });
  return res.json({ success: true, id: req.params.id });
});

app.post('/api/auth/regenerate-key', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const newKey = `chibi_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
  user.apiKey = newKey;
  chibiStore.updateUser(user);
  return res.json({ success: true, apiKey: newKey });
});

app.post('/api/regen-key', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const newKey = `chibi_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
  user.apiKey = newKey;
  chibiStore.updateUser(user);
  return res.json({ success: true, apiKey: newKey });
});

// ==========================================
// 2. SERVICES & UNIFIED BOOTSTRAP ENDPOINTS
// ==========================================

let lastAutoServiceSyncAttemptAt = 0;

function maybeTriggerBackgroundServiceSync(servicesCount: number) {
  if (servicesCount <= 25 && Date.now() - lastAutoServiceSyncAttemptAt >= 60_000) {
    const activeProviders = chibiStore
      .getProviders()
      .filter((p) => p.status === 'active' && p.apiUrl && p.apiKey && !isProviderInCooldown(p.apiUrl));
    if (activeProviders.length > 0) {
      lastAutoServiceSyncAttemptAt = Date.now();
      console.log('📡 [API/Bootstrap] Triggering background live service sync...');
      for (const provider of activeProviders) {
        chibiStore.syncProviderServices(provider.id, 'System').catch((err) => {
          console.error(`❌ [API/Bootstrap] Background sync failed for ${provider.name}:`, err.message || err);
        });
      }
    }
  }
}

app.get('/api/bootstrap', (req: Request, res: Response) => {
  const authState = resolveAuthState(req);
  const skipServices = req.query.skipServices === '1';
  const clientCatalogVersion = Number(req.query.catalogVersion || 0);
  const currentCatalogVersion = chibiStore.getCatalogVersion();
  const catalogMatches = clientCatalogVersion > 0 && clientCatalogVersion === currentCatalogVersion;

  const config = chibiStore.getSiteConfig();
  const { services, insights } = chibiStore.getServiceInsightsAndCatalog();
  maybeTriggerBackgroundServiceSync(services.length);

  const notifications = chibiStore.getNotifications(authState.user?.username);
  const user = authState.user;

  const payload: Record<string, any> = {
    config,
    notifications,
    catalogVersion: currentCatalogVersion,
    catalogUnchanged: catalogMatches,
    user: user || null,
    authStatus: authState.blocked
      ? 'blocked'
      : authState.invalidToken
      ? 'invalid'
      : user
      ? 'authenticated'
      : 'guest',
  };

  if (!catalogMatches) {
    payload.insights = insights;
  }

  if (!skipServices && !catalogMatches) {
    payload.services = services;
  }

  if (user) {
    payload.orders = chibiStore.getOrders(user.role === 'admin' ? undefined : user.id);
    payload.deposits = chibiStore.getDeposits(
      user.role === 'admin' ? undefined : user.id,
      user.username
    );
    payload.tickets = chibiStore.getTickets(user.role === 'admin' ? undefined : user.id);
  } else {
    payload.orders = [];
    payload.deposits = [];
    payload.tickets = [];
  }

  return sendCompressedJson(req, res, payload, 'private, no-store');
});

app.get('/api/services', (req: Request, res: Response) => {
  // Return pre-serialized & gzip-compressed public catalog with ETag support
  const { services } = chibiStore.getServiceInsightsAndCatalog();
  maybeTriggerBackgroundServiceSync(services.length);

  const cached = getServicesPayloadCache();
  res.setHeader('ETag', cached.etag);
  res.setHeader('Cache-Control', 'private, max-age=30');
  res.setHeader('Vary', 'Accept-Encoding');

  if (req.headers['if-none-match'] === cached.etag) {
    return res.status(304).end();
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', cached.gzip.length);
    return res.send(cached.gzip);
  }

  res.setHeader('Content-Length', cached.raw.length);
  return res.send(cached.raw);
});

app.get('/api/services/recommendations', (req: Request, res: Response) => {
  const { services, insights } = chibiStore.getServiceInsightsAndCatalog();
  const active = services.filter((s) => s.isActive);
  const recommended = active.filter((s) => s.isRecommended).slice(0, 12);
  const cheapest = [...active].sort((a, b) => a.ratePer1000 - b.ratePer1000).slice(0, 12);
  const fastest = [...active]
    .sort(
      (a, b) =>
        (a.avgCompletionMinutes ?? a.estimatedMinutes ?? 60) -
        (b.avgCompletionMinutes ?? b.estimatedMinutes ?? 60)
    )
    .slice(0, 12);
  return sendCompressedJson(req, res, { insights, recommended, cheapest, fastest }, 'private, max-age=30');
});

// ==========================================
// 3. ORDERS ENDPOINTS (SINGLE & BULK MASS ORDERS)
// ==========================================

app.get('/api/orders', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  try {
    // Respect internal 20s sync cooldown so rapid polls do not rate-limit upstream provider
    await chibiStore.syncActiveOrdersFromProvider(undefined, false);
  } catch (e) {
    console.error('Error in auto live order sync:', e);
  }
  const orders = chibiStore.getOrders(user.role === 'admin' ? undefined : user.id);
  const { insights } = chibiStore.getServiceInsightsAndCatalog();
  return res.json({ orders, globalAvgMinutes: insights.globalAvgMinutes });
});

app.post('/api/orders/sync', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  try {
    const updatedCount = await chibiStore.syncActiveOrdersFromProvider(undefined, true);
    const orders = chibiStore.getOrders(user.role === 'admin' ? undefined : user.id);
    const { insights } = chibiStore.getServiceInsightsAndCatalog();
    return res.json({
      success: true,
      updatedCount,
      orders,
      user: chibiStore.getUserById(user.id),
      globalAvgMinutes: insights.globalAvgMinutes,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Failed to sync active orders.' });
  }
});

app.get('/api/orders/:id/track', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const orderId = String(req.params.id);
  const existing = chibiStore.getOrderById(orderId);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (existing.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You cannot track another user order.' });
  }

  try {
    await chibiStore.syncActiveOrdersFromProvider(orderId);
  } catch (e) {
    console.error('Live single-order track sync error:', e);
  }

  const details = chibiStore.getOrderTrackingDetails(orderId);
  if (!details) {
    return res.status(404).json({ error: 'Order tracking details unavailable.' });
  }
  return res.json({ success: true, ...details });
});

app.post('/api/orders', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { serviceId, link, quantity } = req.body;

  if (!serviceId || !link || !quantity) {
    return res.status(400).json({ error: 'Service ID, target link, and quantity are required.' });
  }

  const result = await chibiStore.createOrder(
    user.id,
    Number(serviceId),
    String(link),
    Number(quantity),
    'single'
  );

  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  return res.json({
    success: true,
    order: result.order,
    user: chibiStore.getUserById(user.id),
    message: `Order #${result.order?.id} submitted cleanly.`,
  });
});

// Bulk / Mass Order Placement (accepts both structured `items` array and pipe-delimited `massData`)
app.post('/api/orders/mass', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { items, massData } = req.body;

  interface ParsedMassItem {
    line: string;
    serviceId: number;
    link: string;
    quantity: number;
  }

  const parsedQueue: ParsedMassItem[] = [];
  const results: { line: string; success: boolean; orderId?: string; charge?: number; error?: string }[] = [];

  if (Array.isArray(items) && items.length > 0) {
    for (const raw of items) {
      const sId = Number(raw?.serviceId);
      const lnk = String(raw?.link || '').trim();
      const qty = Number(raw?.quantity);
      const lineStr = `${raw?.serviceId ?? ''}|${lnk}|${raw?.quantity ?? ''}`;
      if (!Number.isFinite(sId) || !lnk || !Number.isFinite(qty) || qty <= 0) {
        results.push({ line: lineStr, success: false, error: 'Malformed mass order item.' });
        continue;
      }
      parsedQueue.push({ line: lineStr, serviceId: sId, link: lnk, quantity: qty });
    }
  } else if (massData && typeof massData === 'string') {
    const lines = massData.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    for (const line of lines) {
      const parts = line.split('|');
      if (parts.length < 3) {
        results.push({ line, success: false, error: 'Invalid format. Required: service_id|link|quantity' });
        continue;
      }
      const serviceId = parseInt(parts[0].trim(), 10);
      const link = parts[1].trim();
      const quantity = parseInt(parts[2].trim(), 10);
      if (isNaN(serviceId) || !link || isNaN(quantity)) {
        results.push({ line, success: false, error: 'Malformed line fields.' });
        continue;
      }
      parsedQueue.push({ line, serviceId, link, quantity });
    }
  } else {
    return res.status(400).json({ error: 'Please provide valid mass order items or pipe-delimited lines.' });
  }

  if (parsedQueue.length === 0 && results.length === 0) {
    return res.status(400).json({ error: 'No order lines provided.' });
  }

  let successfulCount = 0;
  let totalCharge = 0;

  for (const item of parsedQueue) {
    const resOrder = await chibiStore.createOrder(
      user.id,
      item.serviceId,
      item.link,
      item.quantity,
      'mass'
    );
    if (resOrder.success && resOrder.order) {
      successfulCount++;
      totalCharge += resOrder.order.charge;
      results.push({
        line: item.line,
        success: true,
        orderId: resOrder.order.id,
        charge: resOrder.order.charge,
      });
    } else {
      results.push({ line: item.line, success: false, error: resOrder.error });
    }
  }

  totalCharge = parseFloat(totalCharge.toFixed(2));
  const updatedUser = chibiStore.getUserById(user.id);

  if (successfulCount === 0) {
    return res.status(400).json({
      success: false,
      error: results[0]?.error || 'All bulk order lines failed validation or balance check.',
      totalLines: parsedQueue.length + results.filter((r) => !r.success && !parsedQueue.some((p) => p.line === r.line)).length,
      successfulCount: 0,
      totalCharge: 0,
      results,
      user: updatedUser,
      updatedUser,
    });
  }

  return res.json({
    success: true,
    totalLines: results.length,
    successfulCount,
    totalCharge,
    results,
    user: updatedUser,
    updatedUser,
  });
});

app.post('/api/orders/:id/refill', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const orderId = String(req.params.id);
  const existing = chibiStore.getOrderById(orderId);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (existing.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You cannot refill another user order.' });
  }

  const refillRes = await chibiStore.refillOrder(orderId, user.username);
  if (!refillRes.success) {
    return res.status(400).json({ error: refillRes.message });
  }

  return res.json({
    success: true,
    order: refillRes.order,
    message: refillRes.message,
  });
});

app.post('/api/orders/:id/cancel', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const orderId = String(req.params.id);
  const existing = chibiStore.getOrderById(orderId);
  if (!existing) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (existing.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You cannot cancel another user order.' });
  }

  const cancelRes = await chibiStore.cancelOrder(orderId, user.username);
  if (!cancelRes.success) {
    return res.status(400).json({ error: cancelRes.message });
  }

  return res.json({
    success: true,
    order: cancelRes.order,
    message: cancelRes.message,
    user: chibiStore.getUserById(user.id),
  });
});

// ==========================================
// 4. FUNDS & DEPOSIT GATEWAYS ENDPOINTS
// ==========================================

app.get('/api/users/verify', requireAuth, (req: Request, res: Response) => {
  const rawUsername = String(req.query.username || '').trim();
  if (!rawUsername) {
    return res.status(400).json({ exists: false, error: 'Username is required.' });
  }
  const target = chibiStore.getUserByUsername(rawUsername);
  if (!target) {
    return res.status(404).json({ exists: false, error: `Account "@${rawUsername}" not found.` });
  }
  if (target.isBlocked) {
    return res.status(400).json({ exists: false, error: `Account "@${target.username}" is currently blocked.` });
  }
  return res.json({
    exists: true,
    user: {
      id: target.id,
      username: target.username,
      avatarChibi: target.avatarChibi,
    },
  });
});

const handleDepositProcess = (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const {
    amount,
    method,
    paymentMethod,
    referenceNo,
    referenceNumber,
    targetUsername,
    username,
  } = req.body;
  const chosenMethod = method || paymentMethod || 'gcash';
  const refNo = referenceNo || referenceNumber || '';
  const numericAmount = Number(amount);

  if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Please enter a valid deposit amount greater than 0.' });
  }

  if (!refNo || String(refNo).trim().length === 0) {
    return res.status(400).json({ error: 'GCash / Maya Reference Number is required.' });
  }

  const requestedUsername = String(targetUsername || username || '').trim();
  let targetUser = user;
  if (requestedUsername) {
    const matched = chibiStore.getUserByUsername(requestedUsername);
    if (!matched) {
      return res.status(404).json({
        error: `Target username "@${requestedUsername}" not found. Check spelling before submitting.`,
      });
    }
    if (matched.isBlocked) {
      return res.status(400).json({
        error: `Target account "@${matched.username}" is currently blocked.`,
      });
    }
    targetUser = matched;
  }

  const deposit = chibiStore.createDeposit(
    targetUser.id,
    numericAmount,
    chosenMethod,
    String(refNo).trim(),
    user.username
  );

  return res.json({
    success: true,
    deposit,
    targetUser: { id: targetUser.id, username: targetUser.username },
    user: chibiStore.getUserById(user.id),
    message: `Deposit request of ₱${deposit.amount.toFixed(2)} for @${targetUser.username} submitted (Ref #${deposit.referenceNo}). Pending Admin verification.`,
  });
};

const handleGetDeposits = (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const deposits = chibiStore.getDeposits(
    user.role === 'admin' ? undefined : user.id,
    user.username
  );
  return res.json({ deposits });
};

app.post('/api/funds/deposit', requireAuth, handleDepositProcess);
app.post('/api/deposits', requireAuth, handleDepositProcess);

app.get('/api/funds/history', requireAuth, handleGetDeposits);
app.get('/api/deposits', requireAuth, handleGetDeposits);

app.post('/api/admin/deposits/direct-credit', requireAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { username, amount, method, referenceNo } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const numericAmount = Number(amount);

  if (!cleanUsername) {
    return res.status(400).json({ error: 'Target username is required.' });
  }
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Valid amount greater than 0 is required.' });
  }

  const target = chibiStore.getUserByUsername(cleanUsername);
  if (!target) {
    return res.status(404).json({ error: `Account "@${cleanUsername}" not found.` });
  }

  const isTargetAdmin =
    target.role === 'admin' || ['admin', 'anon', 'owner'].includes(target.username.toLowerCase());
  const isRequestingSuperAdmin = ['anon', 'owner'].includes(admin.username.toLowerCase());
  if (isTargetAdmin && !isRequestingSuperAdmin) {
    return res.status(403).json({
      error: 'Forbidden. Standard Admins cannot verify or credit balances of other Admin accounts.',
    });
  }

  try {
    const result = chibiStore.directVerifyAndCreditDeposit(
      target.username,
      numericAmount,
      method || 'gcash',
      String(referenceNo || ''),
      admin.username
    );
    const totalCredited = result.deposit.amount + (result.deposit.bonusAmount || 0);
    return res.json({
      success: true,
      deposit: result.deposit,
      user: result.user,
      message: `Verified @${result.user.username} and credited ₱${totalCredited.toFixed(2)} to balance!`,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to verify and credit deposit.' });
  }
});

app.post('/api/admin/deposits/:id/approve', requireAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const depositId = req.params.id;
  const existingDep = chibiStore.getDeposits().find((d) => d.id === depositId);
  if (!existingDep) {
    return res.status(404).json({ error: 'Deposit not found.' });
  }
  const targetUser = chibiStore.getUserById(existingDep.userId);
  const isTargetAdmin = Boolean(
    targetUser &&
      (targetUser.role === 'admin' || ['admin', 'anon', 'owner'].includes(targetUser.username.toLowerCase()))
  );
  const isRequestingSuperAdmin = ['anon', 'owner'].includes(admin.username.toLowerCase());
  if (isTargetAdmin && !isRequestingSuperAdmin) {
    return res.status(403).json({
      error: 'Forbidden. Standard Admins cannot approve deposits for other Admin accounts.',
    });
  }

  const rawAmount = req.body?.amount;
  let verifiedAmount: number | undefined;
  if (rawAmount !== undefined && rawAmount !== null && rawAmount !== '') {
    verifiedAmount = Number(rawAmount);
    if (isNaN(verifiedAmount) || verifiedAmount <= 0) {
      return res.status(400).json({ error: 'Approved amount must be greater than 0.' });
    }
  }
  try {
    const result = chibiStore.approveDeposit(depositId, admin.username, verifiedAmount);
    return res.json({
      success: true,
      deposit: result.deposit,
      user: result.user,
      message: `Deposit #${depositId} approved and ₱${(result.deposit.amount + (result.deposit.bonusAmount || 0)).toFixed(2)} credited to @${result.user.username}'s balance!`,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to approve deposit.' });
  }
});

app.post('/api/admin/deposits/:id/reject', requireAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const depositId = req.params.id;
  const existingDep = chibiStore.getDeposits().find((d) => d.id === depositId);
  if (!existingDep) {
    return res.status(404).json({ error: 'Deposit not found.' });
  }
  const targetUser = chibiStore.getUserById(existingDep.userId);
  const isTargetAdmin = Boolean(
    targetUser &&
      (targetUser.role === 'admin' || ['admin', 'anon', 'owner'].includes(targetUser.username.toLowerCase()))
  );
  const isRequestingSuperAdmin = ['anon', 'owner'].includes(admin.username.toLowerCase());
  if (isTargetAdmin && !isRequestingSuperAdmin) {
    return res.status(403).json({
      error: 'Forbidden. Standard Admins cannot reject deposits for other Admin accounts.',
    });
  }
  try {
    const deposit = chibiStore.rejectDeposit(depositId, admin.username);
    return res.json({
      success: true,
      deposit,
      message: `Deposit #${depositId} marked as Rejected.`,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to reject deposit.' });
  }
});

// ==========================================
// 5. STANDARD SMM API V2 ENDPOINT (/api/v2)
// ==========================================

app.all('/api/v2', async (req: Request, res: Response) => {
  // Support both GET and POST with key, action
  const params = { ...req.query, ...req.body };
  const { key, action } = params;

  if (!key) {
    return res.status(400).json({ error: 'Invalid API key' });
  }

  const user = chibiStore.getUserByApiKey(String(key));
  if (!user) {
    return res.status(400).json({ error: 'Invalid API key' });
  }

  if (user.isBlocked) {
    return res.status(403).json({ error: 'Account blocked' });
  }

  switch (String(action)) {
    case 'services': {
      const publicServices = chibiStore.getPublicServices();
      const formatted = publicServices.map((s) => ({
        service: s.id,
        name: s.name,
        type: 'Default',
        category: s.category,
        rate: s.ratePer1000.toString(),
        min: s.min.toString(),
        max: s.max.toString(),
        refill: s.refillAvailable,
        cancel: s.cancelAvailable,
        average_time: s.avgCompletionText || s.averageTime,
      }));
      return res.json(formatted);
    }

    case 'add': {
      const { service, link, quantity } = params;
      if (!service || !link || !quantity) {
        return res.status(400).json({ error: 'Missing service, link or quantity' });
      }

      const resOrder = await chibiStore.createOrder(
        user.id,
        Number(service),
        String(link),
        Number(quantity),
        'api'
      );

      if (!resOrder.success || !resOrder.order) {
        return res.status(400).json({ error: resOrder.error || 'Failed to place order' });
      }

      return res.json({ order: resOrder.order.id });
    }

    case 'status': {
      const { order } = params;
      if (!order) return res.status(400).json({ error: 'Missing order ID' });

      const o = chibiStore.getOrderById(String(order));
      if (!o || (o.userId !== user.id && user.role !== 'admin')) {
        return res.status(404).json({ error: 'Order not found' });
      }

      try {
        await chibiStore.syncActiveOrdersFromProvider(o.id);
      } catch {
        // non-fatal status poll fallback
      }
      const updatedOrder = chibiStore.getOrderById(String(order)) || o;

      return res.json({
        charge: updatedOrder.charge.toString(),
        start_count: updatedOrder.startCount.toString(),
        status: updatedOrder.status,
        remains: updatedOrder.remains.toString(),
        currency: 'PHP',
        completion_minutes: updatedOrder.completionMinutes ?? updatedOrder.estimatedMinutes,
      });
    }

    case 'balance': {
      return res.json({
        balance: user.balance.toFixed(2),
        currency: 'PHP',
      });
    }

    default:
      return res.status(400).json({ error: 'Incorrect action parameter' });
  }
});

// ==========================================
// 6. ADMIN PANEL ENDPOINTS ("ANON" MANAGEMENT & LOGGING)
// ==========================================

app.get('/api/admin/bootstrap', requireAdmin, (req: Request, res: Response) => {
  return sendCompressedJson(req, res, {
    report: chibiStore.getAnalyticsReport(),
    logs: chibiStore.getActivityLogs(),
    users: chibiStore.getUsers(),
    providers: chibiStore.getProviders(),
    urls: chibiStore.getSavedApiUrls(),
    deposits: chibiStore.getDeposits(),
    orders: chibiStore.getOrders(),
  });
});

app.get('/api/admin/analytics', requireAdmin, (req: Request, res: Response) => {
  const report = chibiStore.getAnalyticsReport();
  return sendCompressedJson(req, res, { report });
});

app.get('/api/admin/logs', requireAdmin, (req: Request, res: Response) => {
  const logs = chibiStore.getActivityLogs();
  return sendCompressedJson(req, res, { logs });
});

app.get('/api/admin/users', requireAdmin, (req: Request, res: Response) => {
  const users = chibiStore.getUsers();
  return sendCompressedJson(req, res, { users });
});

const handleAdminAdjustBalance = (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { userId, amount } = req.body;

  if (!userId || isNaN(Number(amount))) {
    return res.status(400).json({ error: 'User ID and valid numeric amount required.' });
  }

  const target = chibiStore.getUserById(userId);
  if (!target) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Security Gate: Standard admins cannot adjust settings or balances of other admin/super-admin accounts
  const isTargetAdmin = target.role === 'admin' || ['admin', 'anon', 'owner'].includes(target.username.toLowerCase());
  const isRequestingSuperAdmin = ['anon', 'owner'].includes(admin.username.toLowerCase());
  if (isTargetAdmin && !isRequestingSuperAdmin) {
    return res.status(403).json({ error: 'Forbidden. Standard Admins cannot adjust settings or balances of other Admin accounts.' });
  }

  const updatedUser = chibiStore.adjustUserBalance(userId, Number(amount), admin.username);
  if (!updatedUser) {
    return res.status(404).json({ error: 'User not found' });
  }

  return res.json({ success: true, user: updatedUser });
};

app.post('/api/admin/users/balance', requireAdmin, handleAdminAdjustBalance);
app.post('/api/admin/users/adjust-balance', requireAdmin, handleAdminAdjustBalance);

app.post('/api/admin/users/block', requireAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { userId, isBlocked } = req.body;

  const target = chibiStore.getUserById(userId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  // Security Gate: Standard admins cannot block/unblock other admin/super-admin accounts
  const isTargetAdmin = target.role === 'admin' || ['admin', 'anon', 'owner'].includes(target.username.toLowerCase());
  const isRequestingSuperAdmin = ['anon', 'owner'].includes(admin.username.toLowerCase());
  if (isTargetAdmin && !isRequestingSuperAdmin) {
    return res.status(403).json({ error: 'Forbidden. Standard Admins cannot block or modify other Admin accounts.' });
  }

  target.isBlocked = Boolean(isBlocked);
  chibiStore.updateUser(target);

  chibiStore.logAdminActivity(
    admin.username,
    'Block User Toggle',
    `User '${target.username}' status set to ${target.isBlocked ? 'BLOCKED' : 'ACTIVE'}.`
  );

  return res.json({ success: true, user: target });
});

// Provider API Management (Super Admin for mutations, Admin for reads/testing)
app.get('/api/admin/providers', requireAdmin, (req: Request, res: Response) => {
  const isSuper = ['anon', 'owner'].includes(((req as any).user as User).username.toLowerCase());
  const providers = chibiStore.getProviders().map((p) =>
    isSuper ? p : { ...p, apiKey: p.apiKey ? `${p.apiKey.slice(0, 4)}••••` : '' }
  );
  return res.json({ providers });
});

app.post('/api/admin/providers', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { name, apiUrl, apiKey, marginPercent } = req.body;

  if (!name || !apiUrl || !apiKey) {
    return res.status(400).json({ error: 'Provider Name, API URL, and API Key are required.' });
  }

  const prov = chibiStore.addProvider(
    {
      name: String(name).trim(),
      apiUrl: String(apiUrl).trim(),
      apiKey: String(apiKey).trim(),
      status: 'active',
      marginPercent: Math.max(0, Number(marginPercent) || 20),
    },
    admin.username
  );

  return res.json({ success: true, provider: prov });
});

// Save & Auto-Sync Real Services and Live Balance in one click
app.post('/api/admin/providers/save-and-sync', requireSuperAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { providerId, name, apiUrl, apiKey, marginPercent, replaceExistingServices } = req.body;

  if (!apiUrl || !apiKey) {
    return res.status(400).json({ error: 'Both SMM API URL and API Key are required to connect and sync.' });
  }

  try {
    const result = await chibiStore.saveAndSyncProvider(
      {
        providerId,
        name: String(name || 'SMM Provider').trim(),
        apiUrl: String(apiUrl).trim(),
        apiKey: String(apiKey).trim(),
        marginPercent: marginPercent !== undefined ? Math.max(0, Number(marginPercent) || 0) : 20,
        replaceExistingServices: replaceExistingServices !== false,
      },
      admin.username
    );

    return res.json({
      success: true,
      message: `Successfully connected to ${apiUrl}! Synced ${result.syncedCount} real services and live balance: ${result.currency} ${result.balance}`,
      provider: result.provider,
      balance: result.balance,
      currency: result.currency,
      syncedCount: result.syncedCount,
      services: result.services,
    });
  } catch (err: any) {
    return res.status(400).json({
      error: `Failed to connect or fetch from provider: ${err.message || 'Check your API URL and Key'}`,
    });
  }
});

// Saved API URLs endpoints
app.get('/api/admin/saved-urls', requireAdmin, (req: Request, res: Response) => {
  const isSuper = ['anon', 'owner'].includes(((req as any).user as User).username.toLowerCase());
  const urls = chibiStore.getSavedApiUrls().map((u) =>
    isSuper ? u : { ...u, apiKey: undefined, key: undefined }
  );
  return res.json({ urls });
});

app.post('/api/admin/saved-urls', requireSuperAdmin, (req: Request, res: Response) => {
  const { url, name, key } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });
  const saved = chibiStore.addSavedApiUrl(String(url).trim(), name ? String(name).trim() : undefined, key ? String(key).trim() : undefined);
  return res.json({ success: true, saved });
});

app.delete('/api/admin/saved-urls/:id', requireSuperAdmin, (req: Request, res: Response) => {
  const deleted = chibiStore.deleteSavedApiUrl(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'Saved URL not found' });
  return res.json({ success: true, message: 'Saved URL deleted' });
});

app.post('/api/admin/providers/sync', requireSuperAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { providerId } = req.body;

  try {
    const result = await chibiStore.syncProviderServices(providerId, admin.username);
    return res.json({
      success: true,
      message: `Successfully fetched & synced ${result.syncedCount} real services from provider!`,
      services: result.services,
      balance: result.balance,
      currency: result.currency,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to sync provider services' });
  }
});

app.post('/api/admin/providers/test', requireAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { providerId, apiUrl, apiKey } = req.body;

  let url = apiUrl;
  let key = apiKey;

  if (providerId) {
    const providers = chibiStore.getProviders();
    const p = providers.find((pr) => pr.id === providerId);
    if (p) {
      url = p.apiUrl;
      key = p.apiKey;
    }
  }

  if (!url || !key) {
    return res.status(400).json({ error: 'API URL and API Key are required.' });
  }

  try {
    // Perform real HTTP fetch call to provider API v2 endpoint
    const result = await fetchProviderBalance(url, key);
    return res.json({
      success: true,
      message: `Provider API key verified successfully on ${url}!`,
      balance: result.balance,
      currency: result.currency,
    });
  } catch (err: any) {
    return res.status(400).json({
      error: `API Provider Error: ${err.message || 'Could not connect to API URL'}`,
    });
  }
});

// Admin Services CRUD
app.get('/api/admin/services', requireAdmin, (req: Request, res: Response) => {
  const services = chibiStore.getServices(false); // return all including inactive
  return sendCompressedJson(req, res, { services });
});

app.post('/api/admin/services', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { name, category, platform, ratePer1000, min, max, description } = req.body;

  const numericRate = Number(ratePer1000);
  if (!name || !category || !platform || isNaN(numericRate) || numericRate <= 0) {
    return res.status(400).json({ error: 'Valid name, category, platform, and ratePer1000 (> 0) are required.' });
  }

  const parsedMin = Math.max(1, Math.floor(Number(min) || 10));
  const parsedMax = Math.max(parsedMin, Math.floor(Number(max) || 100000));
  const existingIds = new Set(chibiStore.getServices(false).map((s) => s.id));
  let newId = Math.floor(1000 + Math.random() * 9000);
  while (existingIds.has(newId)) {
    newId = Math.floor(1000 + Math.random() * 89000);
  }

  const service = chibiStore.upsertService({
    id: newId,
    name: String(name).trim(),
    category: String(category).trim(),
    platform: String(platform).trim() as any,
    ratePer1000: Math.round(numericRate * 100) / 100,
    min: parsedMin,
    max: parsedMax,
    description: String(description || '').trim(),
    averageTime: '5 Minutes',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  });

  chibiStore.logAdminActivity(
    admin.username,
    'Create Service',
    `Created service ID #${service.id}: ${service.name} at ₱${service.ratePer1000}/k`
  );

  return res.json({ success: true, service });
});

app.put('/api/admin/services/:id', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const serviceId = parseInt(req.params.id, 10);
  const existing = chibiStore.getServiceById(serviceId);
  if (!existing) return res.status(404).json({ error: 'Service not found' });

  const body = req.body || {};
  const nextRate = body.ratePer1000 !== undefined ? Number(body.ratePer1000) : existing.ratePer1000;
  if (isNaN(nextRate) || nextRate <= 0) {
    return res.status(400).json({ error: 'ratePer1000 must be a valid positive number.' });
  }
  const nextMin = body.min !== undefined ? Math.max(1, Math.floor(Number(body.min) || existing.min)) : existing.min;
  const nextMax = body.max !== undefined ? Math.max(nextMin, Math.floor(Number(body.max) || existing.max)) : Math.max(nextMin, existing.max);

  const updated = chibiStore.upsertService({
    ...existing,
    name: body.name !== undefined ? String(body.name).trim() || existing.name : existing.name,
    category: body.category !== undefined ? String(body.category).trim() || existing.category : existing.category,
    platform: body.platform !== undefined ? (String(body.platform).trim() as any) || existing.platform : existing.platform,
    ratePer1000: Math.round(nextRate * 100) / 100,
    min: nextMin,
    max: nextMax,
    description: body.description !== undefined ? String(body.description) : existing.description,
    averageTime: body.averageTime !== undefined ? String(body.averageTime).trim() || existing.averageTime : existing.averageTime,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
    refillAvailable: body.refillAvailable !== undefined ? Boolean(body.refillAvailable) : existing.refillAvailable,
    cancelAvailable: body.cancelAvailable !== undefined ? Boolean(body.cancelAvailable) : existing.cancelAvailable,
    id: serviceId,
  });

  chibiStore.logAdminActivity(
    admin.username,
    'Update Service',
    `Updated service ID #${serviceId}: ${updated.name} (₱${updated.ratePer1000}/k, ${updated.isActive ? 'Active' : 'Paused'})`
  );

  return res.json({ success: true, service: updated });
});

// Admin Order Status Update
const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'In Progress',
  'Completed',
  'Partial',
  'Canceled',
];

const handleAdminOrderStatus = (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const orderId = req.params.id;
  const { status } = req.body;

  if (!ALLOWED_ORDER_STATUSES.includes(status as OrderStatus)) {
    return res.status(400).json({ error: 'Invalid order status value.' });
  }

  const order = chibiStore.updateOrderStatus(orderId, status as OrderStatus, admin.username);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  return res.json({ success: true, order });
};

app.put('/api/admin/orders/:id/status', requireAdmin, handleAdminOrderStatus);
app.post('/api/admin/orders/:id/status', requireAdmin, handleAdminOrderStatus);

// Admin Broadcast Push Notification
const handleAdminBroadcast = (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { title, message, category, badgeText } = req.body;

  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message required.' });
  }

  const notif = chibiStore.broadcastNotification(
    String(title).trim(),
    String(message).trim(),
    category || 'system',
    admin.username,
    badgeText
  );

  return res.json({ success: true, notification: notif });
};

app.post('/api/admin/notifications/broadcast', requireAdmin, handleAdminBroadcast);
app.post('/api/admin/broadcast-notification', requireAdmin, handleAdminBroadcast);

// Admin Global Site Settings Endpoints
app.get('/api/site-config', (req: Request, res: Response) => {
  const config = chibiStore.getSiteConfig();
  return res.json({ config });
});

app.post('/api/admin/site-config', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const newConfig = chibiStore.updateSiteConfig(req.body || {}, admin.username);
  return res.json({ success: true, config: newConfig });
});

app.delete('/api/admin/services/:id', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const serviceId = parseInt(req.params.id, 10);
  const ok = chibiStore.deleteService(serviceId, admin.username);
  if (!ok) return res.status(404).json({ error: 'Service not found' });
  return res.json({ success: true });
});

app.delete('/api/admin/providers/:id', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const providerId = req.params.id;
  const ok = chibiStore.deleteProvider(providerId, admin.username);
  if (!ok) return res.status(404).json({ error: 'Provider not found' });
  return res.json({ success: true, message: 'Provider removed.' });
});

app.post('/api/admin/users/role', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { userId, role } = req.body;
  if (!userId || !role) return res.status(400).json({ error: 'User ID and Role required' });
  try {
    const ok = chibiStore.updateUserRole(userId, role, admin.username);
    if (!ok) return res.status(404).json({ error: 'User not found' });
    return res.json({ success: true });
  } catch (e: any) {
    return res.status(400).json({ error: e.message });
  }
});

app.post('/api/admin/users/discount', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { userId, discountPercent } = req.body;
  if (!userId || discountPercent === undefined) {
    return res.status(400).json({ error: 'User ID and discount percentage required' });
  }
  try {
    const updated = chibiStore.updateUserCustomDiscount(userId, Number(discountPercent), admin.username);
    if (!updated) return res.status(404).json({ error: 'User not found' });
    return res.json({ success: true, user: updated });
  } catch (e: any) {
    return res.status(400).json({ error: e.message });
  }
});

// Create secondary admin user account
app.post('/api/admin/users/create-admin', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { username, password } = req.body;
  if (!username) {
    return res.status(400).json({ error: 'Username is required.' });
  }
  try {
    const createdUser = chibiStore.createAdminUser(username, password || 'admin123', admin.username);
    return res.json({ success: true, user: createdUser });
  } catch (e: any) {
    return res.status(400).json({ error: e.message || 'Failed to create admin user.' });
  }
});

// Delete user permanently (Restricted strictly to @anon)
app.delete('/api/admin/users/:id', requireAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  if (admin.username.toLowerCase() !== 'anon') {
    return res.status(403).json({ error: 'Only Super Admin @anon has permission to permanently delete users.' });
  }
  const userId = req.params.id;
  try {
    const resDel = chibiStore.deleteUser(userId, admin.username);
    if (!resDel.success) return res.status(404).json({ error: 'User not found' });
    return res.json({ success: true, deletedUsername: resDel.deletedUsername });
  } catch (e: any) {
    return res.status(400).json({ error: e.message || 'Failed to delete user.' });
  }
});

// Configure wholesale Admin Discount rate
app.post('/api/admin/discount', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { rate } = req.body;
  const numRate = Number(rate);
  if (isNaN(numRate) || numRate < 0 || numRate > 100) {
    return res.status(400).json({ error: 'Valid discount percentage between 0 and 100 required.' });
  }
  const savedRate = chibiStore.setAdminDiscountRate(numRate, admin.username);
  return res.json({ success: true, rate: savedRate });
});

// Live SMM Provider Balance Sync
app.post('/api/admin/sync-balance', requireAdmin, async (req: Request, res: Response) => {
  const providers = chibiStore.getProviders();
  if (!providers || providers.length === 0) {
    return res.status(400).json({ error: 'No SMM Provider API is configured.' });
  }

  try {
    const results = [];
    for (const provider of providers) {
      if (provider.apiUrl && provider.apiKey) {
        try {
          const result = await fetchProviderBalance(provider.apiUrl, provider.apiKey, true);
          provider.cachedBalance = result.balance;
          provider.currency = result.currency;
          results.push({
            id: provider.id,
            name: provider.name,
            balance: result.balance,
            currency: result.currency,
          });
        } catch (pErr: any) {
          console.error(`❌ Failed to sync provider ${provider.name}:`, pErr.message || pErr);
        }
      }
    }
    chibiStore.saveStore();
    return res.json({
      success: true,
      providers: results,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to connect to SMM API provider.' });
  }
});

app.post('/api/admin/services/bulk-price', requireSuperAdmin, (req: Request, res: Response) => {
  const admin = (req as any).user as User;
  const { multiplier } = req.body;
  const mult = Number(multiplier);
  if (isNaN(mult) || mult <= 0 || mult > 50) return res.status(400).json({ error: 'Invalid price multiplier (must be > 0 and <= 50)' });
  const updatedCount = chibiStore.bulkUpdateServicePrices(mult, admin.username);
  return res.json({ success: true, count: updatedCount });
});

// ==========================================
// 7. NOTIFICATIONS & TICKETS PUBLIC/MEMBER
// ==========================================

app.get('/api/notifications', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  const notifs = chibiStore.getNotifications(user?.username);
  return res.json({ notifications: notifs });
});

app.post('/api/notifications/mark-read', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.json({ success: true, notifications: chibiStore.getNotifications() });
  }
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : undefined;
  const notifications = chibiStore.markNotificationsRead(user.username, ids);
  return res.json({ success: true, notifications });
});

app.get('/api/tickets', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const tickets = chibiStore.getTickets(user.role === 'admin' ? undefined : user.id);
  return res.json({ tickets });
});

app.post('/api/tickets', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const { subject, category, message, orderId } = req.body;

  if (!subject || !category || !message) {
    return res.status(400).json({ error: 'Subject, category and message are required.' });
  }

  const ticket = chibiStore.createTicket(user.id, subject, category, message, orderId);
  return res.json({ success: true, ticket });
});

app.post('/api/tickets/:id/reply', requireAuth, (req: Request, res: Response) => {
  const user = (req as any).user as User;
  const ticketId = req.params.id;
  const { message } = req.body;

  if (!message) return res.status(400).json({ error: 'Message required' });

  const ticket = chibiStore.replyTicket(ticketId, user.username, user.role, message);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

  return res.json({ success: true, ticket });
});

// ==========================================
// AI THEME DESIGNER GATEWAY (UNLIMITED FREE PROMPTING & ZERO-ERROR FALLBACK)
// ==========================================

function generateProceduralTheme(promptText: string, reasonNotice?: string) {
  const lower = promptText.toLowerCase();
  let bg = '#0b0c15';
  let cardBg = 'rgba(15, 23, 42, 0.85)';
  let cardBorder = 'rgba(30, 41, 59, 0.8)';
  let accentBorder = 'rgba(236, 72, 153, 0.3)';
  let accentText = '#f472b6';
  let gradFrom = '#ec4899';
  let gradTo = '#9333ea';
  let badgeBg = 'rgba(236, 72, 153, 0.15)';
  let name = 'Custom Aura ✨';

  if (lower.includes('blue') || lower.includes('ocean') || lower.includes('water') || lower.includes('sapphire') || lower.includes('sky')) {
    bg = '#020617';
    cardBg = 'rgba(15, 23, 42, 0.9)';
    cardBorder = 'rgba(30, 41, 59, 0.8)';
    accentBorder = 'rgba(59, 130, 246, 0.3)';
    accentText = '#60a5fa';
    gradFrom = '#3b82f6';
    gradTo = '#1d4ed8';
    badgeBg = 'rgba(59, 130, 246, 0.15)';
    name = 'Oceanic Deep Blue 🌊';
  } else if (lower.includes('green') || lower.includes('emerald') || lower.includes('forest') || lower.includes('mint') || lower.includes('nature') || lower.includes('matrix')) {
    bg = '#022c22';
    cardBg = 'rgba(2, 44, 34, 0.85)';
    cardBorder = 'rgba(4, 120, 87, 0.3)';
    accentBorder = 'rgba(16, 185, 129, 0.3)';
    accentText = '#34d399';
    gradFrom = '#10b981';
    gradTo = '#047857';
    badgeBg = 'rgba(16, 185, 129, 0.15)';
    name = 'Emerald Jade 🍃';
  } else if (lower.includes('red') || lower.includes('fire') || lower.includes('ruby') || lower.includes('crimson') || lower.includes('blood') || lower.includes('hot')) {
    bg = '#0f0505';
    cardBg = 'rgba(28, 10, 10, 0.9)';
    cardBorder = 'rgba(239, 68, 68, 0.2)';
    accentBorder = 'rgba(239, 68, 68, 0.4)';
    accentText = '#f87171';
    gradFrom = '#ef4444';
    gradTo = '#b91c1c';
    badgeBg = 'rgba(239, 68, 68, 0.15)';
    name = 'Crimson Inferno 🔥';
  } else if (lower.includes('gold') || lower.includes('yellow') || lower.includes('royal') || lower.includes('luxury') || lower.includes('vip') || lower.includes('champagne')) {
    bg = '#0c0b08';
    cardBg = 'rgba(20, 18, 14, 0.9)';
    cardBorder = 'rgba(245, 158, 11, 0.2)';
    accentBorder = 'rgba(245, 158, 11, 0.4)';
    accentText = '#fbbf24';
    gradFrom = '#f59e0b';
    gradTo = '#b45309';
    badgeBg = 'rgba(245, 158, 11, 0.15)';
    name = 'Imperial Royal Gold 👑';
  } else if (lower.includes('cyber') || lower.includes('neon') || lower.includes('future') || lower.includes('synth') || lower.includes('cyan') || lower.includes('tokyo')) {
    bg = '#030712';
    cardBg = 'rgba(17, 24, 39, 0.9)';
    cardBorder = 'rgba(6, 182, 212, 0.2)';
    accentBorder = 'rgba(6, 182, 212, 0.5)';
    accentText = '#22d3ee';
    gradFrom = '#06b6d4';
    gradTo = '#d946ef';
    badgeBg = 'rgba(6, 182, 212, 0.15)';
    name = 'Cyber Neon Overdrive ⚡';
  } else if (lower.includes('purple') || lower.includes('galaxy') || lower.includes('space') || lower.includes('violet') || lower.includes('cosmic') || lower.includes('amethyst')) {
    bg = '#090514';
    cardBg = 'rgba(21, 13, 38, 0.9)';
    cardBorder = 'rgba(139, 92, 246, 0.2)';
    accentBorder = 'rgba(139, 92, 246, 0.4)';
    accentText = '#c084fc';
    gradFrom = '#a855f7';
    gradTo = '#4f46e5';
    badgeBg = 'rgba(139, 92, 246, 0.15)';
    name = 'Cosmic Nebula 🌌';
  } else if (lower.includes('pink') || lower.includes('sakura') || lower.includes('pastel') || lower.includes('cute') || lower.includes('anime') || lower.includes('chibi') || lower.includes('rose')) {
    bg = '#0e0811';
    cardBg = 'rgba(23, 15, 28, 0.9)';
    cardBorder = 'rgba(244, 114, 182, 0.25)';
    accentBorder = 'rgba(236, 72, 153, 0.4)';
    accentText = '#f472b6';
    gradFrom = '#ec4899';
    gradTo = '#fb7185';
    badgeBg = 'rgba(236, 72, 153, 0.15)';
    name = 'Sakura Blossom 🌸';
  } else if (lower.includes('dark') || lower.includes('black') || lower.includes('oled') || lower.includes('midnight') || lower.includes('stealth')) {
    bg = '#000000';
    cardBg = 'rgba(10, 10, 12, 0.95)';
    cardBorder = 'rgba(39, 39, 42, 0.9)';
    accentBorder = 'rgba(113, 113, 122, 0.4)';
    accentText = '#e4e4e7';
    gradFrom = '#71717a';
    gradTo = '#27272a';
    badgeBg = 'rgba(255, 255, 255, 0.08)';
    name = 'Stealth Midnight OLED 🕶️';
  }

  const msg = reasonNotice
    ? `✨ ${reasonNotice} Ginawa ang tailored theme para sa vibe na "${promptText}"!`
    : `✨ Konnichiwa! Crafted a custom high-performance color theme matching your prompt "${promptText}"!`;

  return {
    bgHex: bg,
    cardBgHex: cardBg,
    cardBorderHex: cardBorder,
    accentBorderHex: accentBorder,
    accentTextHex: accentText,
    gradientFromHex: gradFrom,
    gradientToHex: gradTo,
    badgeBgHex: badgeBg,
    themeName: name,
    message: msg
  };
}

const themePromptCache = new Map<string, { theme: any; expiresAt: number }>();
const aiModelCooldownUntil = new Map<string, number>();

app.post('/api/theme-assistant', async (req: Request, res: Response) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Please provide a prompt describing your desired design or theme vibe! ✨' });
  }

  const promptText = prompt.trim();
  const promptKey = promptText.toLowerCase();
  const cachedTheme = themePromptCache.get(promptKey);
  if (cachedTheme && cachedTheme.expiresAt > Date.now()) {
    return res.json({ success: true, theme: cachedTheme.theme, cached: true });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not defined, using instant offline theme engine...');
    const themeData = generateProceduralTheme(promptText, 'Offline Engine Active:');
    return res.json({ success: true, theme: themeData });
  }

  // Multi-model resilience list: tries fastest & highest availability models first, skipping cooled-down models
  const candidateModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.7-flash'];

  for (const modelName of candidateModels) {
    const cooldownEnd = aiModelCooldownUntil.get(modelName) || 0;
    if (cooldownEnd > Date.now()) {
      continue;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const response = await ai.models.generateContent({
        model: modelName,
        contents: `Design a cohesive dark/vibrant user interface theme matching the customer's prompt: "${promptText}". Choose highly aesthetic colors that harmonize with each other. Return standard css hex and rgba values.`,
        config: {
          systemInstruction: `You are the master UI/UX theme generator. Your mission is to parse the user's aesthetic prompt and generate matching, highly-coordinated theme hex codes. The theme must ALWAYS have a dark or vibrant dark background (never bright light white background) so it matches the neon SMM dashboard look.
Your generated card borders and glowing gradients should perfectly coordinate with the theme. Always write a super friendly, lively, and warm response to the customer.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bgHex: { type: Type.STRING, description: "HEX code of background (must be dark or very dark background color like #030712, #0c0b08, #050d1a)" },
              cardBgHex: { type: Type.STRING, description: "HEX or RGBA string of card background (must look sleek, semi-transparent like rgba(15, 23, 42, 0.8) or matching color with 0.8-0.95 opacity)" },
              cardBorderHex: { type: Type.STRING, description: "HEX or RGBA of dark/slate/subtle card border" },
              accentBorderHex: { type: Type.STRING, description: "HEX or RGBA of custom glowing/highlight border color matching the theme's core accent" },
              accentTextHex: { type: Type.STRING, description: "HEX of highlighted text color (highly readable against card background, bright and pop)" },
              gradientFromHex: { type: Type.STRING, description: "HEX of primary/gradient starting color for buttons/glows" },
              gradientToHex: { type: Type.STRING, description: "HEX of primary/gradient ending color for buttons/glows" },
              badgeBgHex: { type: Type.STRING, description: "HEX or RGBA of subtle badge background" },
              themeName: { type: Type.STRING, description: "A creative, short name for the generated theme style with an emoji" },
              message: { type: Type.STRING, description: "A cute, highly-personalized message to the customer (starting with Konnichiwa or Hello!) explaining the vibe of the theme, with sparkles and emojis!" }
            },
            required: ["bgHex", "cardBgHex", "cardBorderHex", "accentBorderHex", "accentTextHex", "gradientFromHex", "gradientToHex", "badgeBgHex", "themeName", "message"]
          }
        }
      });

      const themeData = JSON.parse(response.text || '{}');
      if (themeData && themeData.bgHex) {
        if (themePromptCache.size >= 60) {
          const oldestKey = themePromptCache.keys().next().value;
          if (oldestKey) themePromptCache.delete(oldestKey);
        }
        themePromptCache.set(promptKey, { theme: themeData, expiresAt: Date.now() + 15 * 60_000 });
        return res.json({
          success: true,
          theme: themeData
        });
      }
    } catch (err: any) {
      const msg = String(err?.message || err);
      if (msg.includes('429') || msg.includes('503') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('rate')) {
        aiModelCooldownUntil.set(modelName, Date.now() + 5 * 60_000);
      }
      console.warn(`Model ${modelName} encountered error or high demand (cooling down 5m):`, msg);
    }
  }

  // If all online models fail due to temporary 503/429 demand or cooldown, fallback seamlessly without error
  const fallbackTheme = generateProceduralTheme(promptText, 'Instant Smart Engine:');
  return res.json({
    success: true,
    theme: fallbackTheme,
    notice: 'Generated via high-speed zero-latency procedural engine due to high cloud demand.'
  });
});

app.get('/api/health', (_req: Request, res: Response) => {
  return res.json({ ok: true });
});

// Explicit JSON 404 for unhandled API requests
app.all('/api/*', (req: Request, res: Response) => {
  return res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.path}` });
});

// Global JSON Error Handler for API routes
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('API Error Handler caught error:', err);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(err.status || 500).json({
    error: err.message || 'Internal server error occurred',
  });
});

// ==========================================
// 8. VITE MIDDLEWARE & SERVE
// ==========================================

async function startServer() {
  // Relay cross-instance Firestore chat updates (e.g. ais-pre <-> ais-dev) to connected WS clients
  chibiStore.setChatRealtimeListener((event) => {
    if (event.type === 'upsert') {
      broadcastWs({ type: 'chat:message', message: event.message });
    } else if (event.type === 'delete') {
      broadcastWs({ type: 'chat:deleted', id: event.id });
    }
  });
  chibiStore.setUserAvatarRealtimeListener((event) => {
    broadcastWs({
      type: 'user:avatar_updated',
      userId: event.userId,
      username: event.username,
      avatarChibi: event.avatarChibi,
    });
    broadcastPresence();
  });

  // Initialize server-side database from Firebase Firestore!
  try {
    await chibiStore.initializeFirebase();
  } catch (err) {
    console.error('❌ Failed to initialize Firebase on server startup:', err);
  }

  fs.mkdirSync(path.join(UPLOADS_ROOT, 'avatars'), { recursive: true });
  fs.mkdirSync(path.join(UPLOADS_ROOT, 'chat'), { recursive: true });
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT, {
      maxAge: '30d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Access-Control-Allow-Origin', '*');
      },
    })
  );

  // Fallback for cross-instance uploads: fetch once from Firestore chunks and cache on local disk
  app.get('/uploads/:bucket/:filename', async (req: Request, res: Response) => {
    const bucket = req.params.bucket;
    const filename = req.params.filename;
    if (
      (bucket !== 'avatars' && bucket !== 'chat') ||
      !/^[a-zA-Z0-9._-]+\.(png|jpe?g|webp|gif)$/i.test(filename)
    ) {
      return res.status(404).end();
    }

    const loaded = await loadMediaFromFirestore(bucket, filename);
    if (!loaded) {
      return res.status(404).end();
    }

    try {
      const targetDir = path.join(UPLOADS_ROOT, bucket);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, filename), loaded.buffer);
    } catch {
      // still serve bytes even if disk cache write fails
    }

    res.setHeader('Content-Type', loaded.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Length', loaded.buffer.length);
    return res.send(loaded.buffer);
  });

  // Serve hashed media & uploaded assets with long-lived immutable browser cache so refreshes transfer 0 bytes
  app.use(
    '/assets/aistudio',
    express.static(path.join(process.cwd(), 'public', 'assets', 'aistudio'), {
      maxAge: '30d',
      immutable: true,
    })
  );
  app.use(
    '/assets',
    express.static(path.join(process.cwd(), 'public', 'assets'), {
      maxAge: '7d',
    })
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/chatworld' });

  wss.on('connection', (ws, req) => {
    let initialUser: User | null = null;
    try {
      const reqUrl = new URL(req.url || '/ws/chatworld', `http://${req.headers.host || 'localhost'}`);
      const tokenParam = reqUrl.searchParams.get('token');
      const candidate = resolveUserByToken(tokenParam);
      if (candidate && !candidate.isBlocked) {
        initialUser = candidate;
      }
    } catch {
      initialUser = null;
    }

    const record: WsClientRecord = { ws, user: initialUser, isAlive: true };
    wsClients.add(record);

    ws.send(
      JSON.stringify({
        type: 'chat:init',
        messages: chibiStore.getChatMessages(100),
        onlineUsers: getOnlineUsers(),
      })
    );
    broadcastPresence();

    ws.on('pong', () => {
      record.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let parsed: any;
      try {
        parsed = JSON.parse(rawData.toString());
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object') return;

      if (parsed.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (parsed.type === 'auth') {
        const candidate = resolveUserByToken(parsed.token);
        record.user = candidate && !candidate.isBlocked ? candidate : null;
        broadcastPresence();
        return;
      }

      if (parsed.type === 'chat:typing') {
        if (!record.user || record.user.isBlocked) return;
        broadcastWs(
          {
            type: 'chat:typing',
            userId: record.user.id,
            username: record.user.username,
            isTyping: Boolean(parsed.isTyping),
          },
          ws
        );
        return;
      }

      if (parsed.type === 'chat:send') {
        if (!record.user || record.user.isBlocked) {
          ws.send(JSON.stringify({ type: 'chat:error', error: 'Sign in to send messages in ChatWorld.' }));
          return;
        }
        const res = createAndBroadcastChatMessage(record.user, parsed);
        if (res.error) {
          ws.send(JSON.stringify({ type: 'chat:error', error: res.error }));
        }
        return;
      }

      if (parsed.type === 'chat:delete') {
        if (!record.user || record.user.isBlocked || typeof parsed.id !== 'string') return;
        const { deleted, error } = chibiStore.deleteChatMessage(parsed.id, record.user);
        if (deleted) {
          broadcastWs({ type: 'chat:deleted', id: parsed.id });
        } else if (error) {
          ws.send(JSON.stringify({ type: 'chat:error', error }));
        }
      }
    });

    ws.on('close', () => {
      wsClients.delete(record);
      broadcastPresence();
    });

    ws.on('error', () => {
      wsClients.delete(record);
      broadcastPresence();
    });
  });

  setInterval(() => {
    for (const client of wsClients) {
      if (!client.isAlive) {
        wsClients.delete(client);
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        wsClients.delete(client);
      }
    }
  }, 30_000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`✨ ChibiBoost SMM Server running on http://0.0.0.0:${PORT} (WS /ws/chatworld)`);
  });

  // Start server-side background real-time synchronization loop with single-flight guard (every 60s)
  let isBackgroundSyncRunning = false;
  setInterval(async () => {
    if (isBackgroundSyncRunning) return;
    isBackgroundSyncRunning = true;
    try {
      // 1. Sync active order statuses from provider APIs (respects per-host pacing & cooldowns)
      await chibiStore.syncActiveOrdersFromProvider(undefined, true);

      // 2. Sync provider balances (skips providers currently cooling down)
      const providers = chibiStore.getProviders();
      let anyChanged = false;
      for (const provider of providers) {
        if (provider.apiUrl && provider.apiKey && !isProviderInCooldown(provider.apiUrl)) {
          try {
            const result = await fetchProviderBalance(provider.apiUrl, provider.apiKey, false);
            if (provider.cachedBalance !== result.balance || provider.currency !== result.currency) {
              provider.cachedBalance = result.balance;
              provider.currency = result.currency;
              anyChanged = true;
            }
          } catch (pErr: any) {
            console.error(`❌ [Background Sync Worker] Failed to sync balance for provider ${provider.name}:`, pErr.message || pErr);
          }
        }
      }

      if (anyChanged) {
        chibiStore.saveStore();
      }
    } catch (err: any) {
      console.error('❌ [Background Sync Worker] Error during live sync interval:', err.message || err);
    } finally {
      isBackgroundSyncRunning = false;
    }
  }, 120_000);
}

startServer();

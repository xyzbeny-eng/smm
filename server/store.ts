import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  setLogLevel,
  query,
  orderBy,
  limit as fbLimit,
  onSnapshot,
} from 'firebase/firestore';
import {
  User,
  SMMService,
  SMMOrder,
  PaymentDeposit,
  ApiProvider,
  SavedApiEndpoint,
  AdminActivityLog,
  PushNotification,
  Ticket,
  AnalyticsReport,
  OrderStatus,
  Platform,
  SiteConfig,
  ServiceInsights,
  PlatformRateSummary,
  OrderTimelineEntry,
  ChatMessage,
  PublicUserProfile,
} from '../src/types.js';
import {
  fetchProviderServices,
  fetchProviderBalance,
  detectPlatform,
  normalizeApiUrl,
  forwardOrderToProvider,
  fetchProviderOrderStatus,
  fetchMultiOrderStatus,
  requestProviderRefill,
  cancelProviderOrder,
  isProviderInCooldown,
} from './smmApi.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'chibi_store.json');

// Helper to generate IDs
export function generateId(prefix = ''): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
}

export function generateApiKey(): string {
  return `chibi_${crypto.randomBytes(16).toString('hex')}`;
}

// Recommended Real SMM Services with Fast Average Speed
const INITIAL_SERVICES: SMMService[] = [
  // Instagram Services
  {
    id: 101,
    name: 'Instagram Followers [Real High Quality & Active] ⚡ [Fast Start 5-15 Mins] [Auto Refill 30d]',
    category: 'Instagram Followers',
    platform: 'instagram',
    ratePer1000: 45.0,
    min: 100,
    max: 50000,
    description: 'High quality real-looking Instagram followers with active profiles and posts. Super fast start (5-15 mins average). 30-day non-drop auto-refill warranty.',
    averageTime: '⚡ Fast Average (5-15 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },
  {
    id: 102,
    name: 'Instagram Likes [Real Accounts + Instant Speed] ❤️ [Fast Delivery 1-3 Mins]',
    category: 'Instagram Likes',
    platform: 'instagram',
    ratePer1000: 18.0,
    min: 50,
    max: 100000,
    description: 'Instant delivery Instagram likes for posts, reels & carousels. Natural high-retention distribution.',
    averageTime: '⚡ Instant (1-3 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },
  {
    id: 103,
    name: 'Instagram Reels Views + Reach Boost 🚀 [Ultra Fast 1M/Day]',
    category: 'Instagram Views',
    platform: 'instagram',
    ratePer1000: 8.5,
    min: 500,
    max: 1000000,
    description: 'Boost Reels algorithm placement with high retention views, profile impressions, and explore reach.',
    averageTime: '⚡ Instant Speed (0-2 Mins)',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },
  {
    id: 104,
    name: 'Instagram Reposts & Story Shares 🚀 [Fast Delivery 3-8 Mins]',
    category: 'Instagram Reposts',
    platform: 'instagram',
    ratePer1000: 35.0,
    min: 100,
    max: 50000,
    description: 'Boost Instagram post and reel viral reach with real account reposts and shares.',
    averageTime: '⚡ Fast Average (3-8 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },

  // TikTok Services
  {
    id: 201,
    name: 'TikTok Video Views [Viral Algorithm Booster] 🎵 [Ultra Instant - 1M Speed]',
    category: 'TikTok Views',
    platform: 'tiktok',
    ratePer1000: 4.5,
    min: 1000,
    max: 5000000,
    description: 'Instant delivery TikTok views to trigger For You Page (FYP) algorithm recommendation and sound boosts.',
    averageTime: '⚡ Instant (0-1 Mins)',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },
  {
    id: 202,
    name: 'TikTok Followers [Real Organic Profiles] 🌟 [Fast Start 10-25 Mins] [Non-Drop 60d]',
    category: 'TikTok Followers',
    platform: 'tiktok',
    ratePer1000: 65.0,
    min: 100,
    max: 20000,
    description: 'Premium organic TikTok followers for unlocking TikTok Live, TikTok Shop & Creator Rewards eligibility.',
    averageTime: '⚡ Fast Average (10-25 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },
  {
    id: 203,
    name: 'TikTok Likes & Shares Combo ❤️ [Fast Speed 5-10 Mins]',
    category: 'TikTok Engagement',
    platform: 'tiktok',
    ratePer1000: 22.0,
    min: 100,
    max: 50000,
    description: 'Accelerate post engagement with high quality TikTok likes and shares combined.',
    averageTime: '⚡ Fast (5-10 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },

  // YouTube Services
  {
    id: 301,
    name: 'YouTube High Retention Views [Monetizable 3-5 Mins Watchtime] 📺 [Fast Start]',
    category: 'YouTube Views',
    platform: 'youtube',
    ratePer1000: 120.0,
    min: 1000,
    max: 100000,
    description: 'Safe high watch time views suitable for YouTube channel monetization watch hours and suggested video triggers.',
    averageTime: '⚡ Fast Start (15-30 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },
  {
    id: 302,
    name: 'YouTube Subscribers [Lifetime Guarantee - Real Users] 🔴 [Stable Speed]',
    category: 'YouTube Subscribers',
    platform: 'youtube',
    ratePer1000: 380.0,
    min: 100,
    max: 10000,
    description: 'Organic channel growth subscribers. Safe delivery rate with lifetime auto-refill active.',
    averageTime: '⚡ Fast Average (1-2 Hours)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },

  // Facebook Services
  {
    id: 401,
    name: 'Facebook Page Likes + Followers [Real PH & Global Profiles] 💙 [Fast Start]',
    category: 'Facebook Page Likes',
    platform: 'facebook',
    ratePer1000: 55.0,
    min: 100,
    max: 50000,
    description: 'Increase official Facebook Page credibility and social proof with real page likes & followers.',
    averageTime: '⚡ Fast (10-25 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },
  {
    id: 402,
    name: 'Facebook Post Reactions [Custom Emoji: Care/Love/Haha/Wow] 👍 [Instant]',
    category: 'Facebook Reactions',
    platform: 'facebook',
    ratePer1000: 28.0,
    min: 100,
    max: 20000,
    description: 'Instant custom post reactions for photos, videos, and status updates.',
    averageTime: '⚡ Instant (1-5 Mins)',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },
  {
    id: 403,
    name: 'Facebook Video & Reels Views [Non-Drop High Retention] ⚡ [Instant 1-3 Mins]',
    category: 'Facebook Video Views',
    platform: 'facebook',
    ratePer1000: 8.0,
    min: 500,
    max: 1000000,
    description: 'Non-drop high retention views for Facebook Reels, Watch videos, and live replays.',
    averageTime: '⚡ Instant (1-3 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },

  // Telegram Services
  {
    id: 501,
    name: 'Telegram Channel/Group Members [Non-Drop + Fast Start] ✈️',
    category: 'Telegram Members',
    platform: 'telegram',
    ratePer1000: 35.0,
    min: 100,
    max: 50000,
    description: 'High quality real members for public or private Telegram channels & supergroups.',
    averageTime: '⚡ Fast Average (5-15 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },

  // Twitter / X Services
  {
    id: 601,
    name: 'Twitter / X Followers [NFT / Crypto / Real Accounts] 🐦 [Fast Delivery]',
    category: 'Twitter Followers',
    platform: 'twitter',
    ratePer1000: 75.0,
    min: 100,
    max: 25000,
    description: 'Real active X profiles with custom bio, banner, and posts.',
    averageTime: '⚡ Fast (15-30 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },

  // Spotify Services
  {
    id: 701,
    name: 'Spotify Premium Track Plays [USA/Global Royalty Eligible] 🎧 [Fast Streams]',
    category: 'Spotify Plays',
    platform: 'spotify',
    ratePer1000: 42.0,
    min: 1000,
    max: 500000,
    description: 'Safe streams from mobile & desktop app users with high completion rates.',
    averageTime: '⚡ Fast Start (30-45 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },

  // Twitch Services
  {
    id: 801,
    name: 'Twitch Live Stream Viewers [Stable + Chat Interaction] 👾 [1-2 Hours Duration]',
    category: 'Twitch Live Viewers',
    platform: 'twitch',
    ratePer1000: 95.0,
    min: 50,
    max: 10000,
    description: 'High retention stable live viewers for Twitch streams with realistic user accounts.',
    averageTime: '⚡ Instant (1-5 Mins)',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },
  {
    id: 802,
    name: 'Twitch Channel Followers [High Quality Accounts] 🌟 [Ultra Speed]',
    category: 'Twitch Followers',
    platform: 'twitch',
    ratePer1000: 38.0,
    min: 100,
    max: 50000,
    description: 'Boost your Twitch affiliate/partner status with real looking profile followers.',
    averageTime: '⚡ Fast (5-10 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },

  // Discord Services
  {
    id: 901,
    name: 'Discord Offline Server Members [Real Looking User Profiles] 💬 [100% Stable]',
    category: 'Discord Members',
    platform: 'discord',
    ratePer1000: 85.0,
    min: 100,
    max: 20000,
    description: 'Stable offline server members with realistic profile pictures, statuses, and tags.',
    averageTime: '⚡ Fast Start (10-30 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },
  {
    id: 902,
    name: 'Discord Online Server Members [Active Status & Custom Bio] 🟢',
    category: 'Discord Members',
    platform: 'discord',
    ratePer1000: 160.0,
    min: 50,
    max: 5000,
    description: 'High-quality active server members showing online/idle statuses and custom profile descriptions.',
    averageTime: '⚡ Fast Start (15-45 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: false,
  },

  // Shopee Services
  {
    id: 1001,
    name: 'Shopee Live Stream Viewers [Continuous 30 Mins Stay] 🛒 [PH Target Users]',
    category: 'Shopee Live Viewers',
    platform: 'shopee',
    ratePer1000: 250.0,
    min: 100,
    max: 5000,
    description: 'Boost Shopee Live sellers with PH-based target stream viewers. Encourages buyer traffic.',
    averageTime: '⚡ Instant Start',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },
  {
    id: 1002,
    name: 'Shopee Store Followers [PH Real User Accounts] 🛍️',
    category: 'Shopee Followers',
    platform: 'shopee',
    ratePer1000: 120.0,
    min: 100,
    max: 10000,
    description: 'Increase Shopee seller shop authority and followers metrics naturally.',
    averageTime: '⚡ Fast Delivery (1-2 Hours)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },

  // Lazada Services
  {
    id: 1101,
    name: 'Lazada Live Stream Viewers [Continuous 30 Mins Stay] 🛍️ [Stable Rate]',
    category: 'Lazada Live Viewers',
    platform: 'lazada',
    ratePer1000: 270.0,
    min: 100,
    max: 5000,
    description: 'Increase live stream rankings and viewer count instantly on Lazada Live.',
    averageTime: '⚡ Instant (1-3 Mins)',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },

  // Kick Services
  {
    id: 1201,
    name: 'Kick.com Live Stream Viewers [Stable Speed 60 Mins Duration] 💚',
    category: 'Kick Live Viewers',
    platform: 'kick',
    ratePer1000: 110.0,
    min: 50,
    max: 5000,
    description: 'Stable viewer stream booster for Kick channel creators to reach partnership requirements.',
    averageTime: '⚡ Instant Start',
    isActive: true,
    refillAvailable: false,
    cancelAvailable: false,
  },

  // Rumble Services
  {
    id: 1301,
    name: 'Rumble Video Views [High Retention & Quality Traffic] 🟢',
    category: 'Rumble Views',
    platform: 'rumble',
    ratePer1000: 48.0,
    min: 500,
    max: 100000,
    description: 'Safe and high retention video views for Rumble channels. Boosts viral potential.',
    averageTime: '⚡ Fast Start (10-25 Mins)',
    isActive: true,
    refillAvailable: true,
    cancelAvailable: true,
  },
];

interface StoreData {
  users: User[];
  services: SMMService[];
  orders: SMMOrder[];
  deposits: PaymentDeposit[];
  providers: ApiProvider[];
  savedApiUrls?: SavedApiEndpoint[];
  activityLogs: AdminActivityLog[];
  notifications: PushNotification[];
  tickets: Ticket[];
  chatMessages?: ChatMessage[];
  siteConfig?: SiteConfig;
}

let firestoreDb: any = null;

export function getFirestoreDb() {
  if (!firestoreDb) {
    try {
      const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(configPath)) {
        const configRaw = fs.readFileSync(configPath, 'utf-8');
        const config = JSON.parse(configRaw);
        
        const firebaseConfig = {
          apiKey: config.apiKey,
          authDomain: config.authDomain,
          projectId: config.projectId,
          storageBucket: config.storageBucket,
          messagingSenderId: config.messagingSenderId,
          appId: config.appId,
          measurementId: config.measurementId || undefined,
        };

        const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
        firestoreDb = config.firestoreDatabaseId
          ? getFirestore(app, config.firestoreDatabaseId)
          : getFirestore(app);
        try {
          setLogLevel('silent');
        } catch (e) {
          // ignore
        }
        console.log('🔥 Server-side Firebase Firestore successfully initialized!');
      } else {
        console.warn('⚠️ firebase-applet-config.json not found on server.');
      }
    } catch (err) {
      console.error('❌ Failed to initialize Firebase Firestore on server:', err);
    }
  }
  return firestoreDb;
}

export function cleanUndefined(obj: any): any {
  if (obj === null || obj === undefined) {
    return null;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => cleanUndefined(item));
  }
  if (typeof obj === 'object') {
    const cleaned: any = {};
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val !== undefined) {
        cleaned[key] = cleanUndefined(val);
      }
    }
    return cleaned;
  }
  return obj;
}

class ChibiStore {
  private data: StoreData;
  private syncedCache = new Map<string, string>();
  private quotaCooldownUntil = 0;
  private quotaExceededLogged = false;
  private firestoreSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private isSyncingFirestore = false;
  private needsAnotherFirestoreSync = false;
  private activeOrderSyncPromise: Promise<number> | null = null;
  private lastActiveOrderSyncAt = 0;
  private activeServiceSyncPromises = new Map<string, Promise<any>>();
  private userLastPersistedAt = new Map<string, number>();
  private catalogVersion = 1;
  private catalogCache: {
    services: Omit<SMMService, 'providerId' | 'originalRate'>[];
    insights: ServiceInsights;
    version: number;
  } | null = null;
  private chatUnsubscribe: (() => void) | null = null;
  private userUnsubscribe: (() => void) | null = null;
  private onRemoteChatEvent: ((event: { type: 'upsert'; message: ChatMessage } | { type: 'delete'; id: string }) => void) | null = null;
  private onRemoteUserAvatarEvent: ((event: { userId: string; username: string; avatarChibi: string }) => void) | null = null;

  public setChatRealtimeListener(
    cb: (event: { type: 'upsert'; message: ChatMessage } | { type: 'delete'; id: string }) => void
  ): void {
    this.onRemoteChatEvent = cb;
  }

  public setUserAvatarRealtimeListener(
    cb: (event: { userId: string; username: string; avatarChibi: string }) => void
  ): void {
    this.onRemoteUserAvatarEvent = cb;
  }

  constructor() {
    this.data = this.loadStore();
    this.catalogVersion = this.computeCatalogSignature();
  }

  private computeCatalogSignature(): number {
    let hash = 2166136261 ^ 0x00020002; // enrichment schema salt
    const services = this.data?.services || [];
    hash ^= services.length;
    hash = Math.imul(hash, 16777619);
    for (let i = 0; i < services.length; i++) {
      const s = services[i];
      hash ^= (s.id | 0) ^ (Math.round((s.ratePer1000 || 0) * 100) << 1) ^ (s.isActive ? 1 : 0);
      hash = Math.imul(hash, 16777619);
    }
    const orders = this.data?.orders || [];
    let completedCount = 0;
    for (let i = 0; i < orders.length; i++) {
      if (orders[i].status === 'Completed') completedCount++;
    }
    hash ^= completedCount;
    hash = Math.imul(hash, 16777619);
    return (hash >>> 0) || 1;
  }

  public invalidateCatalogCache(): void {
    this.catalogCache = null;
    this.catalogVersion = this.computeCatalogSignature();
  }

  public getCatalogVersion(): number {
    return this.catalogVersion;
  }

  private isQuotaCoolingDown(): boolean {
    return Date.now() < this.quotaCooldownUntil;
  }

  private scheduleFirestoreSync(): void {
    if (this.isQuotaCoolingDown()) return;
    if (this.firestoreSyncTimer) {
      clearTimeout(this.firestoreSyncTimer);
    }
    this.firestoreSyncTimer = setTimeout(() => {
      this.firestoreSyncTimer = null;
      this.flushFirestoreSync().catch((err) => {
        console.error('❌ Failed to sync store data to Firebase Firestore:', err);
      });
    }, 2000);
  }

  private async flushFirestoreSync(): Promise<void> {
    if (this.isSyncingFirestore) {
      this.needsAnotherFirestoreSync = true;
      return;
    }
    this.isSyncingFirestore = true;
    try {
      do {
        this.needsAnotherFirestoreSync = false;
        await this.syncToFirestore();
      } while (this.needsAnotherFirestoreSync && !this.isQuotaCoolingDown());
    } finally {
      this.isSyncingFirestore = false;
    }
  }

  public async initializeFirebase(): Promise<void> {
    const db = getFirestoreDb();
    if (!db) {
      console.warn('⚠️ Skipping Firestore initialization (Firebase not configured).');
      return;
    }

    try {
      console.log('🔄 Loading initial data from Firebase Firestore...');

      // 1. Load users
      const usersSnap = await getDocs(collection(db, 'users'));
      const fbUsers: User[] = [];
      usersSnap.forEach((doc) => {
        fbUsers.push(doc.data() as User);
      });

      // 2. Load services
      const servicesSnap = await getDocs(collection(db, 'services'));
      const fbServices: SMMService[] = [];
      servicesSnap.forEach((doc) => {
        fbServices.push(doc.data() as SMMService);
      });

      // 3. Load orders
      const ordersSnap = await getDocs(collection(db, 'orders'));
      const fbOrders: SMMOrder[] = [];
      ordersSnap.forEach((doc) => {
        fbOrders.push(doc.data() as SMMOrder);
      });

      // 4. Load deposits
      const depositsSnap = await getDocs(collection(db, 'deposits'));
      const fbDeposits: PaymentDeposit[] = [];
      depositsSnap.forEach((doc) => {
        fbDeposits.push(doc.data() as PaymentDeposit);
      });

      // 5. Load providers
      const providersSnap = await getDocs(collection(db, 'providers'));
      const fbProviders: ApiProvider[] = [];
      providersSnap.forEach((doc) => {
        fbProviders.push(doc.data() as ApiProvider);
      });

      // 6. Load activity logs
      const activityLogsSnap = await getDocs(collection(db, 'activityLogs'));
      const fbActivityLogs: AdminActivityLog[] = [];
      activityLogsSnap.forEach((doc) => {
        fbActivityLogs.push(doc.data() as AdminActivityLog);
      });

      // 7. Load notifications
      const notificationsSnap = await getDocs(collection(db, 'notifications'));
      const fbNotifications: PushNotification[] = [];
      notificationsSnap.forEach((doc) => {
        fbNotifications.push(doc.data() as PushNotification);
      });

      // 8. Load tickets
      const ticketsSnap = await getDocs(collection(db, 'tickets'));
      const fbTickets: Ticket[] = [];
      ticketsSnap.forEach((doc) => {
        fbTickets.push(doc.data() as Ticket);
      });

      // 9. Load site config
      const configSnap = await getDocs(collection(db, 'config'));
      let fbSiteConfig: SiteConfig | undefined;
      configSnap.forEach((doc) => {
        if (doc.id === 'global') {
          fbSiteConfig = doc.data() as SiteConfig;
        }
      });

      // 10. Load chat messages (optional, ignore permission errors gracefully)
      const fbChatMessages: ChatMessage[] = [];
      try {
        const chatSnap = await getDocs(collection(db, 'chatMessages'));
        chatSnap.forEach((d) => {
          fbChatMessages.push(d.data() as ChatMessage);
        });
        fbChatMessages.sort((a, b) => Date.parse(a.createdAt || '0') - Date.parse(b.createdAt || '0'));
      } catch {
        // fallback to local chatMessages
      }

      const isFirestoreEmpty = fbUsers.length === 0 && fbServices.length === 0;

      if (isFirestoreEmpty) {
        console.log('📦 Firestore is empty. Performing initial migration of local cache to Firestore...');
        
        const batchPromises: Promise<any>[] = [];

        this.data.users.forEach((u) => {
          batchPromises.push(setDoc(doc(db, 'users', u.id), cleanUndefined(u)));
        });

        this.data.services.forEach((s) => {
          batchPromises.push(setDoc(doc(db, 'services', String(s.id)), cleanUndefined(s)));
        });

        this.data.orders.forEach((o) => {
          batchPromises.push(setDoc(doc(db, 'orders', o.id), cleanUndefined(o)));
        });

        this.data.deposits.forEach((d) => {
          batchPromises.push(setDoc(doc(db, 'deposits', d.id), cleanUndefined(d)));
        });

        this.data.providers.forEach((p) => {
          batchPromises.push(setDoc(doc(db, 'providers', p.id), cleanUndefined(p)));
        });

        this.data.activityLogs.forEach((l) => {
          batchPromises.push(setDoc(doc(db, 'activityLogs', l.id), cleanUndefined(l)));
        });

        this.data.notifications.forEach((n) => {
          batchPromises.push(setDoc(doc(db, 'notifications', n.id), cleanUndefined(n)));
        });

        this.data.tickets.forEach((t) => {
          batchPromises.push(setDoc(doc(db, 'tickets', t.id), cleanUndefined(t)));
        });

        if (this.data.siteConfig) {
          batchPromises.push(setDoc(doc(db, 'config', 'global'), cleanUndefined(this.data.siteConfig)));
        }

        await Promise.all(batchPromises);
        console.log('✅ Initial migration to Firebase Firestore completed successfully!');
      } else {
        const localProviderServices = this.data.services.filter(s => s.providerId);
        const baseServices = fbServices.length > 0 ? fbServices : INITIAL_SERVICES;
        const mergedServices = [...baseServices];
        for (const ps of localProviderServices) {
          if (!mergedServices.some(s => s.id === ps.id)) {
            mergedServices.push(ps);
          }
        }

        // Guarantee core admin roles
        fbUsers.forEach((u) => {
          if (['admin', 'anon', 'owner'].includes(u.username.toLowerCase())) {
            u.role = 'admin';
          }
        });

        this.data = {
          users: fbUsers,
          services: mergedServices,
          orders: fbOrders,
          deposits: fbDeposits,
          providers: fbProviders,
          activityLogs: fbActivityLogs,
          notifications: fbNotifications,
          tickets: fbTickets,
          chatMessages: fbChatMessages.length > 0 ? fbChatMessages.slice(-150) : (this.data.chatMessages || []),
          siteConfig: fbSiteConfig || this.data.siteConfig,
        };
        console.log('✅ Successfully synchronized local cache with Firebase Firestore as the absolute source of truth!');
        this.invalidateCatalogCache();
        this.saveStore();
      }

      // Populate syncedCache with loaded state to avoid redundant initial sync writes
      this.data.users.forEach((u) => this.syncedCache.set(`users_${u.id}`, this.serializeUserForSync(u)));
      this.data.services
        .filter((s) => !s.providerId)
        .forEach((s) => this.syncedCache.set(`services_${s.id}`, JSON.stringify(s)));
      this.data.orders.forEach((o) => this.syncedCache.set(`orders_${o.id}`, JSON.stringify(o)));
      this.data.deposits.forEach((d) => this.syncedCache.set(`deposits_${d.id}`, JSON.stringify(d)));
      this.data.providers.forEach((p) => this.syncedCache.set(`providers_${p.id}`, JSON.stringify(p)));
      this.data.activityLogs.slice(0, 30).forEach((l) => this.syncedCache.set(`activityLogs_${l.id}`, JSON.stringify(l)));
      this.data.notifications.slice(0, 30).forEach((n) => this.syncedCache.set(`notifications_${n.id}`, JSON.stringify(n)));
      this.data.tickets.forEach((t) => this.syncedCache.set(`tickets_${t.id}`, JSON.stringify(t)));
      (this.data.chatMessages || []).slice(-80).forEach((m) => this.syncedCache.set(`chatMessages_${m.id}`, JSON.stringify(m)));
      if (this.data.siteConfig) {
        this.syncedCache.set('config_global', JSON.stringify(this.data.siteConfig));
      }

      // Refresh services from active providers on startup only when catalog is empty/small or stale (>15 mins)
      const nowMs = Date.now();
      const staleProviders = this.data.providers.filter((p) => {
        if (p.status !== 'active' || !p.apiUrl || !p.apiKey) return false;
        if (this.data.services.length <= 25) return true;
        const lastSyncMs = p.lastSync ? Date.parse(p.lastSync) : 0;
        return isNaN(lastSyncMs) || nowMs - lastSyncMs >= 15 * 60_000;
      });
      if (staleProviders.length > 0) {
        console.log(`📡 [Startup] Syncing ${staleProviders.length} active SMM provider(s) in background...`);
        for (const provider of staleProviders) {
          this.syncProviderServices(provider.id, 'System').then((result) => {
            console.log(`✅ [Startup] Synced ${result.syncedCount} services from '${provider.name}'.`);
          }).catch((err) => {
            console.error(`❌ [Startup] Background service sync failed for '${provider.name}':`, err.message || err);
          });
        }
      }
      // Start bounded Firestore listeners so chat & user avatars sync live across ais-dev and ais-pre instances
      this.startChatRealtimeSubscription();
      this.startUsersRealtimeSubscription();
    } catch (err) {
      const errStr = String((err as any)?.message || err);
      if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('Quota limit exceeded') || errStr.includes('Quota exceeded')) {
        this.quotaCooldownUntil = Date.now() + 10 * 60_000;
        console.warn('⚠️ Firestore initial sync/load hit quota limit. Cooling down for 10m; local storage cache active.');
      } else {
        console.error('❌ Failed to load initial data from Firebase Firestore:', err);
      }
    }
  }

  private startChatRealtimeSubscription(): void {
    const db = getFirestoreDb();
    if (!db || this.chatUnsubscribe || this.isQuotaCoolingDown()) return;
    try {
      const q = query(collection(db, 'chatMessages'), orderBy('createdAt', 'desc'), fbLimit(100));
      let isInitialSnapshot = true;
      this.chatUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          if (!this.data.chatMessages) this.data.chatMessages = [];
          let changed = false;

          for (const change of snapshot.docChanges()) {
            const docId = change.doc.id;
            if (change.type === 'removed') {
              const beforeLen = this.data.chatMessages.length;
              this.data.chatMessages = this.data.chatMessages.filter((m) => m.id !== docId);
              this.syncedCache.delete(`chatMessages_${docId}`);
              if (this.data.chatMessages.length !== beforeLen) {
                changed = true;
                if (!isInitialSnapshot && this.onRemoteChatEvent) {
                  this.onRemoteChatEvent({ type: 'delete', id: docId });
                }
              }
            } else {
              const incoming = change.doc.data() as ChatMessage;
              if (!incoming || !incoming.id) continue;
              const serialized = JSON.stringify(incoming);
              const existingIdx = this.data.chatMessages.findIndex((m) => m.id === incoming.id);
              if (existingIdx === -1) {
                this.data.chatMessages.push(incoming);
                this.syncedCache.set(`chatMessages_${incoming.id}`, serialized);
                changed = true;
                if (!isInitialSnapshot && this.onRemoteChatEvent) {
                  this.onRemoteChatEvent({ type: 'upsert', message: this.enrichChatMessage(incoming) });
                }
              } else {
                const prevSerialized = JSON.stringify(this.data.chatMessages[existingIdx]);
                if (prevSerialized !== serialized) {
                  this.data.chatMessages[existingIdx] = incoming;
                  this.syncedCache.set(`chatMessages_${incoming.id}`, serialized);
                  changed = true;
                }
              }
            }
          }

          if (changed) {
            this.data.chatMessages.sort(
              (a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
            );
            if (this.data.chatMessages.length > 150) {
              this.data.chatMessages = this.data.chatMessages.slice(-150);
            }
            try {
              fs.writeFileSync(DATA_FILE, JSON.stringify(this.data), 'utf-8');
            } catch {
              // ignore disk write error
            }
          }
          isInitialSnapshot = false;
        },
        (err) => {
          const errStr = String((err as any)?.message || err);
          if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('Quota')) {
            this.quotaCooldownUntil = Date.now() + 10 * 60_000;
          }
          console.warn('⚠️ ChatWorld Firestore realtime listener paused:', errStr);
        }
      );
    } catch (err) {
      console.warn('⚠️ Could not attach ChatWorld Firestore listener:', err);
    }
  }

  private startUsersRealtimeSubscription(): void {
    const db = getFirestoreDb();
    if (!db || this.userUnsubscribe || this.isQuotaCoolingDown()) return;
    try {
      let isInitialSnapshot = true;
      this.userUnsubscribe = onSnapshot(
        collection(db, 'users'),
        (snapshot) => {
          if (isInitialSnapshot) {
            isInitialSnapshot = false;
            return;
          }
          let changed = false;
          for (const change of snapshot.docChanges()) {
            if (change.type === 'removed') continue;
            const incoming = change.doc.data() as User;
            if (!incoming || !incoming.id || !incoming.username) continue;
            if (['admin', 'anon', 'owner'].includes(incoming.username.toLowerCase())) {
              incoming.role = 'admin';
            }
            const serialized = this.serializeUserForSync(incoming);
            const cacheKey = `users_${incoming.id}`;
            if (this.syncedCache.get(cacheKey) === serialized) continue;

            const existingIdx = this.data.users.findIndex((u) => u.id === incoming.id);
            const prevAvatar = existingIdx !== -1 ? this.data.users[existingIdx].avatarChibi : undefined;
            if (existingIdx === -1) {
              this.data.users.push(incoming);
            } else {
              const localLastActive = this.data.users[existingIdx].lastActive;
              this.data.users[existingIdx] = {
                ...incoming,
                lastActive: localLastActive && (!incoming.lastActive || localLastActive > incoming.lastActive)
                  ? localLastActive
                  : incoming.lastActive,
              };
            }
            this.syncedCache.set(cacheKey, serialized);
            changed = true;

            const nextAvatar = incoming.avatarChibi || 'neko';
            if (prevAvatar !== nextAvatar) {
              if (this.data.chatMessages) {
                for (const m of this.data.chatMessages) {
                  if (m.userId === incoming.id) {
                    m.avatarChibi = nextAvatar;
                  }
                }
              }
              this.onRemoteUserAvatarEvent?.({
                userId: incoming.id,
                username: incoming.username,
                avatarChibi: nextAvatar,
              });
            }
          }

          if (changed) {
            try {
              fs.writeFileSync(DATA_FILE, JSON.stringify(this.data), 'utf-8');
            } catch {
              // ignore disk write error
            }
          }
        },
        (err) => {
          const errStr = String((err as any)?.message || err);
          if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('Quota')) {
            this.quotaCooldownUntil = Date.now() + 10 * 60_000;
          }
          console.warn('⚠️ Users Firestore realtime listener paused:', errStr);
        }
      );
    } catch (err) {
      console.warn('⚠️ Could not attach Users Firestore listener:', err);
    }
  }

  private serializeUserForSync(u: User): string {
    // Exclude high-churn lastActive timestamp from Firestore diffing unless real user state changed
    const { lastActive: _ignored, ...stable } = u;
    return JSON.stringify(stable);
  }

  private async syncToFirestore(): Promise<void> {
    const db = getFirestoreDb();
    if (!db || this.isQuotaCoolingDown()) return;

    const handleQuotaError = (err: any) => {
      const errStr = String(err?.message || err);
      if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('Quota limit exceeded') || errStr.includes('Quota exceeded')) {
        this.quotaCooldownUntil = Date.now() + 10 * 60_000;
        if (!this.quotaExceededLogged) {
          console.warn('⚠️ Firestore write quota reached. Pausing Firestore writes for 10m; local cache remains active.');
          this.quotaExceededLogged = true;
        }
        return true;
      }
      return false;
    };

    const syncCollection = async (
      colName: string,
      items: any[],
      getId: (item: any) => string,
      serialize: (item: any) => string = (item) => JSON.stringify(item)
    ) => {
      if (this.isQuotaCoolingDown()) return;
      const currentIds = new Set(items.map(getId));

      // 1. Delete items that were removed
      for (const cacheKey of Array.from(this.syncedCache.keys())) {
        if (this.isQuotaCoolingDown()) return;
        if (cacheKey.startsWith(`${colName}_`)) {
          const id = cacheKey.substring(colName.length + 1);
          if (!currentIds.has(id)) {
            try {
              await deleteDoc(doc(db, colName, id));
              this.syncedCache.delete(cacheKey);
            } catch (err) {
              if (!handleQuotaError(err)) {
                console.error(`❌ Failed to delete doc ${id} in ${colName} from Firestore:`, err);
              }
            }
          }
        }
      }

      // 2. Add or update changed items only
      for (const item of items) {
        if (this.isQuotaCoolingDown()) return;
        const id = getId(item);
        const cacheKey = `${colName}_${id}`;
        const serialized = serialize(item);
        if (this.syncedCache.get(cacheKey) !== serialized) {
          try {
            await setDoc(doc(db, colName, id), cleanUndefined(item));
            this.syncedCache.set(cacheKey, serialized);
          } catch (err) {
            if (!handleQuotaError(err)) {
              console.error(`❌ Failed to set doc ${id} in ${colName} on Firestore:`, err);
            }
          }
        }
      }
    };

    try {
      await syncCollection('users', this.data.users, (u) => u.id, (u) => this.serializeUserForSync(u));
      // Only sync local custom-created services to individual Firestore documents to save quota
      const customServices = this.data.services.filter((s) => !s.providerId);
      await syncCollection('services', customServices, (s) => String(s.id));
      await syncCollection('orders', this.data.orders, (o) => o.id);
      await syncCollection('deposits', this.data.deposits, (d) => d.id);
      await syncCollection('providers', this.data.providers, (p) => p.id);
      // Cap Firestore-synced activityLogs to recent 30 entries to avoid quota burn
      await syncCollection('activityLogs', this.data.activityLogs.slice(0, 30), (l) => l.id);
      await syncCollection('notifications', this.data.notifications.slice(0, 30), (n) => n.id);
      await syncCollection('tickets', this.data.tickets, (t) => t.id);
      await syncCollection('chatMessages', (this.data.chatMessages || []).slice(-80), (m) => m.id);

      if (this.data.siteConfig && !this.isQuotaCoolingDown()) {
        const configKey = 'config_global';
        const serializedConfig = JSON.stringify(this.data.siteConfig);
        if (this.syncedCache.get(configKey) !== serializedConfig) {
          try {
            await setDoc(doc(db, 'config', 'global'), cleanUndefined(this.data.siteConfig));
            this.syncedCache.set(configKey, serializedConfig);
          } catch (err) {
            handleQuotaError(err);
          }
        }
      }
    } catch (err) {
      if (!handleQuotaError(err)) {
        console.error('❌ Background Firestore synchronization failed:', err);
      }
    }
  }

  private loadStore(): StoreData {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed: StoreData = JSON.parse(raw);

        if (!parsed.orders) {
          parsed.orders = [];
        }

        if (!parsed.deposits) {
          parsed.deposits = [];
        }

        if (!parsed.chatMessages) {
          parsed.chatMessages = [];
        }

        // Guarantee admin role for admin, anon & owner accounts
        if (parsed.users) {
          let hasOwner = false;
          parsed.users.forEach((u) => {
            if (['admin', 'anon', 'owner'].includes(u.username.toLowerCase())) {
              u.role = 'admin';
            }
            if (u.username.toLowerCase() === 'owner') {
              hasOwner = true;
            }
          });

          // Ensure super admin owner exists
          if (!hasOwner) {
            const now = new Date().toISOString();
            parsed.users.push({
              id: 'u_owner',
              username: 'owner',
              balance: 0.0,
              apiKey: 'chibi_owner_master_key_7777',
              role: 'admin',
              createdAt: now,
              customDiscount: 0,
              avatarChibi: 'dragon',
              isBlocked: false,
              totalSpent: 0.0,
              totalOrders: 0,
            });
          }
        }

        // Clean out fake placeholder providers if any
        if (parsed.providers) {
          parsed.providers = parsed.providers.filter(
            (p) => !p.apiUrl.includes('smmprovider-alpha.com')
          );
        } else {
          parsed.providers = [];
        }

        // If services array is empty or corrupted, populate with real recommended fast-average services
        if (!parsed.services || parsed.services.length === 0) {
          parsed.services = INITIAL_SERVICES;
        }

        this.saveStore(parsed);
        return parsed;
      }
    } catch (err) {
      console.error('Error loading store file, initializing default:', err);
    }

    // Default Clean Seed Data with 0.00 Balance & No Fake Orders
    const now = new Date().toISOString();
    const defaultData: StoreData = {
      users: [
        {
          id: 'u_admin',
          username: 'admin',
          balance: 0.0,
          apiKey: 'chibi_admin_master_key_9999',
          role: 'admin',
          createdAt: now,
          customDiscount: 0,
          avatarChibi: 'mecha',
          isBlocked: false,
          totalSpent: 0.0,
          totalOrders: 0,
        },
        {
          id: 'u_anon',
          username: 'anon',
          balance: 0.0,
          apiKey: 'chibi_anon_master_key_8888',
          role: 'admin',
          createdAt: now,
          customDiscount: 0,
          avatarChibi: 'ninja',
          isBlocked: false,
          totalSpent: 0.0,
          totalOrders: 0,
        },
        {
          id: 'u_owner',
          username: 'owner',
          balance: 0.0,
          apiKey: 'chibi_owner_master_key_7777',
          role: 'admin',
          createdAt: now,
          customDiscount: 0,
          avatarChibi: 'dragon',
          isBlocked: false,
          totalSpent: 0.0,
          totalOrders: 0,
        },
        {
          id: 'u_chibipilot',
          username: 'chibipilot',
          balance: 0.0,
          apiKey: generateApiKey(),
          role: 'user',
          createdAt: now,
          customDiscount: 0,
          avatarChibi: 'sakura',
          isBlocked: false,
          totalSpent: 0.0,
          totalOrders: 0,
        },
      ],
      services: INITIAL_SERVICES,
      orders: [],
      deposits: [],
      providers: [],
      activityLogs: [
        {
          id: 'log_1',
          adminUsername: 'anon',
          action: 'System Initialized',
          details: 'ChibiBoost Real API SMM Engine initialized with zero fake data.',
          timestamp: now,
        },
      ],
      notifications: [
        {
          id: 'notif_1',
          title: '🎉 Welcome to ChibiBoost SMM!',
          message: 'Top-up your balance via GCash / Maya to start instant boosting!',
          category: 'promo',
          createdAt: now,
          targetUser: 'all',
          badgeText: 'WELCOME',
        },
        {
          id: 'notif_2',
          title: '⚡ Fast Average Speed Engine Active',
          message: 'All services are connected with real fast-average processing nodes!',
          category: 'service_update',
          createdAt: now,
          targetUser: 'all',
          badgeText: 'FAST',
        },
      ],
      tickets: [],
      chatMessages: [],
    };

    this.saveStore(defaultData);
    return defaultData;
  }

  public saveStore(dataToSave?: StoreData): void {
    if (dataToSave) {
      this.data = dataToSave;
    }
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.data), 'utf-8');
    } catch (err) {
      console.error('Failed to save store file:', err);
    }

    // Coalesced debounced background sync to Firebase Firestore (prevents write bursts/quota limits)
    this.scheduleFirestoreSync();
  }

  // --- USER METHODS ---
  public getUsers(): User[] {
    return this.data.users;
  }

  public getUserByUsername(username: string): User | undefined {
    return this.data.users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase().trim()
    );
  }

  public getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  public getUserByApiKey(key: string): User | undefined {
    return this.data.users.find((u) => u.apiKey === key);
  }

  public createUser(username: string, role: 'user' | 'admin' = 'user'): User {
    const newUser: User = {
      id: generateId('u_'),
      username: username.trim(),
      balance: 0.0, // Clean real balance 0.00
      apiKey: generateApiKey(),
      role,
      createdAt: new Date().toISOString(),
      customDiscount: 0,
      avatarChibi: 'neko',
      isBlocked: false,
      totalSpent: 0,
      totalOrders: 0,
    };
    this.data.users.push(newUser);
    this.saveStore();
    return newUser;
  }

  public updateUser(user: User, persist = true): User {
    const idx = this.data.users.findIndex((u) => u.id === user.id);
    if (idx !== -1) {
      this.data.users[idx] = user;
      if (persist) {
        this.saveStore();
      }
    }
    return user;
  }

  public updateUserAvatar(user: User, avatarChibi: string): User {
    user.avatarChibi = avatarChibi;
    this.updateUser(user, true);

    if (this.data.chatMessages) {
      for (const m of this.data.chatMessages) {
        if (m.userId === user.id) {
          m.avatarChibi = avatarChibi;
        }
      }
      try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(this.data), 'utf-8');
      } catch {
        // ignore disk write error
      }
    }

    const db = getFirestoreDb();
    if (db && !this.isQuotaCoolingDown()) {
      const serialized = this.serializeUserForSync(user);
      setDoc(doc(db, 'users', user.id), cleanUndefined(user))
        .then(() => {
          this.syncedCache.set(`users_${user.id}`, serialized);
        })
        .catch(() => {
          // covered by debounced syncToFirestore
        });
    }
    return user;
  }

  public touchUserActivity(user: User): void {
    const now = Date.now();
    user.lastActive = new Date(now).toISOString();
    const lastPersisted = this.userLastPersistedAt.get(user.id) || 0;
    const roleChanged = ['admin', 'anon', 'owner'].includes(user.username.toLowerCase()) && user.role !== 'admin';
    if (roleChanged) {
      user.role = 'admin';
    }
    // Persist user activity to disk at most once every 60s unless role changed
    const shouldPersist = roleChanged || now - lastPersisted >= 60_000;
    if (shouldPersist) {
      this.userLastPersistedAt.set(user.id, now);
    }
    this.updateUser(user, shouldPersist);
  }

  public adjustUserBalance(userId: string, amount: number, adminUsername?: string): User | null {
    const user = this.getUserById(userId);
    if (!user) return null;
    user.balance += amount;
    if (user.balance < 0) user.balance = 0;
    this.updateUser(user);

    if (adminUsername) {
      this.logAdminActivity(
        adminUsername,
        `@${adminUsername} ⚡ changed @${user.username}`,
        `Updated wallet balance for @${user.username} by ${amount >= 0 ? '+' : ''}₱${amount.toFixed(2)}`,
        'WALLET_MOD',
        user.username
      );
    }
    return user;
  }

  // --- SERVICES & REAL COMPLETION ANALYTICS METHODS ---
  private cleanServiceDescription(desc?: string): string {
    if (!desc) return '';
    return desc
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private formatEstimatedDuration(mins: number): string {
    if (mins < 60) {
      const clean = mins < 10 ? parseFloat(mins.toFixed(1)) : Math.round(mins);
      return `~${clean} min${clean !== 1 ? 's' : ''}`;
    }
    if (mins < 1440) {
      const hrs = parseFloat((mins / 60).toFixed(1));
      return `~${hrs} hr${hrs !== 1 ? 's' : ''}`;
    }
    const days = parseFloat((mins / 1440).toFixed(1));
    return `~${days} day${days !== 1 ? 's' : ''}`;
  }

  private isSyntheticOrLegacyAvgTime(averageTime?: string): boolean {
    if (!averageTime) return true;
    const normalized = averageTime.trim().toLowerCase();
    if (
      normalized === '' ||
      normalized === '⚡ fast average (1-10 mins)' ||
      normalized === 'fast average (1-10 mins)' ||
      normalized === 'fast average' ||
      normalized === 'no api avg yet' ||
      normalized === 'n/a' ||
      normalized === 'unknown' ||
      normalized === '-'
    ) {
      return true;
    }
    // Strip strings previously generated by our own formatter (e.g. "~33 mins / 1K", "~2.4 hrs / 1K")
    if (/^~\d+(?:\.\d+)?\s*(?:mins?|hrs?|hours?|days?)\s*\/\s*1k$/i.test(normalized)) {
      return true;
    }
    return false;
  }

  private roundCleanDuration(mins: number): number {
    if (mins <= 2) return Math.max(1, Math.round(mins));
    if (mins < 15) return Math.round(mins);
    if (mins < 60) return Math.round(mins / 5) * 5;
    if (mins < 360) return Math.round(mins / 30) * 30;
    if (mins < 1440) return Math.round(mins / 60) * 60;
    return Math.round(mins / 1440) * 1440;
  }

  private formatThroughputTag(perDay: number): string {
    if (perDay >= 1_000_000) {
      const m = parseFloat((perDay / 1_000_000).toFixed(1));
      return `${m}M/Day`;
    }
    if (perDay >= 1000) {
      const k = Math.round(perDay / 1000);
      return `${k}K/Day`;
    }
    return `${Math.round(perDay)}/Day`;
  }

  private analyzeServiceTiming(
    averageTime?: string,
    name?: string,
    description?: string,
    category?: string,
    explicitQty?: number,
    minQty = 100
  ): {
    estimatedMinutes: number;
    avgSource: 'provider_api' | 'api_specs' | 'manual' | 'pending';
    specSpeedLabel: string;
    avgCompletionText: string;
    displayAverageTime: string;
    benchmarkQty: number;
  } {
    // 1. Genuine provider-supplied average_time field from API (never overwrite with synthetic guess)
    if (averageTime && !this.isSyntheticOrLegacyAvgTime(averageTime)) {
      const rawAvg = averageTime.trim();
      const avgLower = rawAvg.toLowerCase();
      let mins = 15;
      const hrsAndMins = avgLower.match(/(\d+(?:\.\d+)?)\s*h(?:our|r)?s?\s*(?:and\s*)?(\d+(?:\.\d+)?)?\s*m?/);
      if (hrsAndMins && hrsAndMins[2]) {
        mins = Math.max(1, Math.round(parseFloat(hrsAndMins[1]) * 60 + parseFloat(hrsAndMins[2])));
      } else {
        const hourRange = avgLower.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*h(?:our|r)?s?/);
        const singleHour = !hourRange ? avgLower.match(/(\d+(?:\.\d+)?)\s*h(?:our|r)?s?/) : null;
        const minRange = avgLower.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*m(?:in|int|inute)?s?/);
        const singleMin = !minRange ? avgLower.match(/(\d+(?:\.\d+)?)\s*m(?:in|int|inute)?s?/) : null;
        if (hourRange) {
          mins = Math.max(1, Math.round(((parseFloat(hourRange[1]) + parseFloat(hourRange[2])) / 2) * 60));
        } else if (singleHour) {
          mins = Math.max(1, Math.round(parseFloat(singleHour[1]) * 60));
        } else if (minRange) {
          mins = Math.max(1, Math.round((parseFloat(minRange[1]) + parseFloat(minRange[2])) / 2));
        } else if (singleMin) {
          mins = Math.max(1, Math.round(parseFloat(singleMin[1])));
        }
      }
      return {
        estimatedMinutes: mins,
        avgSource: 'provider_api',
        specSpeedLabel: `Provider API: ${rawAvg}`,
        avgCompletionText: `${rawAvg} (API)`,
        displayAverageTime: rawAvg,
        benchmarkQty: 1000,
      };
    }

    const cleanDesc = this.cleanServiceDescription(description);
    const nameStr = (name || '').trim();
    const catStr = (category || '').trim();
    const nameLower = nameStr.toLowerCase();
    const descLower = cleanDesc.toLowerCase();
    const allLower = `${nameLower} ${descLower} ${catStr.toLowerCase()}`;

    // 2. Live Stream / Stay Viewers with explicit duration (minutes, hours, or days)
    if (/\b(?:live|livestream|stream|viewing time)\b/i.test(allLower)) {
      const liveSource = `${nameLower} ${descLower}`;
      const minDur = liveSource.match(/(\d+)\s*(?:min|mins|minute|minutes)\b/);
      const hrDur = liveSource.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/);
      const dayDur = liveSource.match(/(\d+)\s*(?:day|days)\b/);
      if (minDur) {
        const dur = parseInt(minDur[1], 10);
        if (dur >= 5 && dur <= 1440) {
          const cleanStr = this.formatEstimatedDuration(dur).replace(/^~/, '');
          return {
            estimatedMinutes: dur,
            avgSource: 'api_specs',
            specSpeedLabel: `Live Stream ${cleanStr}`,
            avgCompletionText: `${cleanStr} live stream`,
            displayAverageTime: `Live ${cleanStr}`,
            benchmarkQty: 1000,
          };
        }
      } else if (hrDur) {
        const hrs = parseFloat(hrDur[1]);
        if (hrs >= 0.5 && hrs <= 48) {
          const dur = Math.round(hrs * 60);
          const cleanStr = this.formatEstimatedDuration(dur).replace(/^~/, '');
          return {
            estimatedMinutes: dur,
            avgSource: 'api_specs',
            specSpeedLabel: `Live Stream ${cleanStr}`,
            avgCompletionText: `${cleanStr} live stream`,
            displayAverageTime: `Live ${cleanStr}`,
            benchmarkQty: 1000,
          };
        }
      } else if (dayDur) {
        const days = parseInt(dayDur[1], 10);
        if (days >= 1 && days <= 60) {
          const dur = days * 1440;
          const label = `${days} day${days > 1 ? 's' : ''}`;
          return {
            estimatedMinutes: dur,
            avgSource: 'api_specs',
            specSpeedLabel: `Live Stream ${label}`,
            avgCompletionText: `${label} stream duration`,
            displayAverageTime: `Live ${label}`,
            benchmarkQty: 1000,
          };
        }
      }
    }

    // 3. Explicit Manual / PH-Based / NO TO RUSH services
    if (allLower.includes('manual') || allLower.includes('no to rush') || allLower.includes('ph-based')) {
      return {
        estimatedMinutes: 180,
        avgSource: 'manual',
        specSpeedLabel: 'Manual Queue · No Rush',
        avgCompletionText: 'Manual queue (1–6 hrs)',
        displayAverageTime: 'Manual Queue · No Rush',
        benchmarkQty: 1000,
      };
    }

    // 4. Parse explicit Start Time (Description Start: line first, then Name/Instant tag)
    let startMins: number | null = null;
    let startLabel = '';
    const descStartLine = cleanDesc.match(/(?:^|\n|\s|[-•*])start(?:\s*time)?\s*[:\-–]\s*([^\n]+)/i);
    const startText = descStartLine ? descStartLine[1].toLowerCase() : '';

    if (startText) {
      const hrRange = startText.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*h(?:our|r)?s?/);
      const singleHr = !hrRange ? startText.match(/(\d+(?:\.\d+)?)\s*h(?:our|r)?s?/) : null;
      const minRange = startText.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:min|mint|mins|minutes)/);
      const singleMin = !minRange ? startText.match(/(\d+(?:\.\d+)?)\s*(?:min|mint|mins|minutes)/) : null;

      if (startText.includes('instant')) {
        startMins = 1;
        startLabel = 'Instant start';
      } else if (hrRange) {
        startMins = ((parseFloat(hrRange[1]) + parseFloat(hrRange[2])) / 2) * 60;
        startLabel = `Start ${hrRange[1]}-${hrRange[2]}h`;
      } else if (singleHr) {
        startMins = parseFloat(singleHr[1]) * 60;
        startLabel = `Start ~${singleHr[1]}h`;
      } else if (minRange) {
        startMins = (parseFloat(minRange[1]) + parseFloat(minRange[2])) / 2;
        startLabel = `Start ${minRange[1]}-${minRange[2]}m`;
      } else if (singleMin) {
        startMins = parseFloat(singleMin[1]);
        startLabel = `Start ~${singleMin[1]}m`;
      }
    }

    if (startMins === null) {
      if (nameLower.includes('instant') || /\b0\s*[-–]\s*5\s*mins?\b/i.test(descLower)) {
        startMins = 1;
        startLabel = 'Instant start';
      } else if (nameLower.includes('fast start') || nameLower.includes('ultrafast')) {
        startMins = 3;
        startLabel = 'Fast start';
      }
    }

    // 5. Parse explicit Throughput Speed (Description "Speed:" line OVERRIDES Name marketing tag)
    const speedRegex =
      /(\d+(?:\.\d+)?)\s*([km])?\s*(?:\+)?\s*(?:[-–]\s*(\d+(?:\.\d+)?)\s*([km])?\s*(?:\+)?)?\s*(?:\/\s*|per\s+)(days?|d\b|hours?|hrs?)/i;
    const descSpeedLine = cleanDesc.match(/(?:^|\n|\s|[-•*])speed\s*[:\-–]\s*([^\n]+)/i);
    const descSpeedMatch = descSpeedLine ? descSpeedLine[1].match(speedRegex) : null;
    const nameSpeedMatch = !descSpeedMatch ? nameStr.match(speedRegex) : null;
    const speedMatch = descSpeedMatch || nameSpeedMatch;

    if (speedMatch) {
      const parseScaled = (valStr: string, unit?: string) => {
        const num = parseFloat(valStr);
        if (!unit) return num;
        return unit.toLowerCase() === 'm' ? num * 1_000_000 : num * 1_000;
      };
      const num1 = parseFloat(speedMatch[1]);
      const num2 = speedMatch[3] ? parseFloat(speedMatch[3]) : num1;
      const unit2 = speedMatch[4];
      const unit1 = speedMatch[2] || (unit2 && num1 < num2 ? unit2 : undefined);
      const low = parseScaled(speedMatch[1], unit1);
      const high = speedMatch[3] ? parseScaled(speedMatch[3], unit2 || unit1) : low;
      const avgRate = Math.max(10, (low + high) / 2);
      const isHourly = speedMatch[5].toLowerCase().startsWith('h');
      const perDay = isHourly ? avgRate * 24 : avgRate;
      const full1kMins = (startMins ?? 5) + (1000 / perDay) * 1440;
      const benchmarkQty =
        explicitQty && explicitQty > 0
          ? explicitQty
          : full1kMins > 60 && minQty < 500
          ? Math.max(minQty, 100)
          : Math.max(minQty, 1000);
      const deliveryMins = (benchmarkQty / perDay) * 1440;
      const rawTotal = (startMins ?? 5) + deliveryMins;
      const cleanTotal = Math.max(1, Math.min(4320, this.roundCleanDuration(rawTotal)));
      const throughputTag = this.formatThroughputTag(perDay);
      const combinedSpec = startLabel ? `${startLabel} · ${throughputTag}` : throughputTag;
      const durationStr = this.formatEstimatedDuration(cleanTotal);
      const batchLabel = benchmarkQty === 1000 ? '1K' : String(benchmarkQty);

      return {
        estimatedMinutes: cleanTotal,
        avgSource: 'api_specs',
        specSpeedLabel: combinedSpec,
        avgCompletionText: `${durationStr} / ${batchLabel} (${throughputTag})`,
        displayAverageTime: combinedSpec,
        benchmarkQty,
      };
    }

    // 6. Start Time explicitly known, no /day rate specified
    if (startMins !== null) {
      const cleanTotal = this.roundCleanDuration(startMins + 4);
      if (startLabel === 'Instant start' && !descStartLine) {
        return {
          estimatedMinutes: 10,
          avgSource: 'api_specs',
          specSpeedLabel: 'Instant start · Speed N/A',
          avgCompletionText: 'Instant start (rate N/A)',
          displayAverageTime: 'Instant Start · Rate N/A',
          benchmarkQty: 1000,
        };
      }
      return {
        estimatedMinutes: cleanTotal,
        avgSource: 'api_specs',
        specSpeedLabel: startLabel || `Start ~${Math.round(startMins)}m`,
        avgCompletionText: `${this.formatEstimatedDuration(cleanTotal)} (${startLabel})`,
        displayAverageTime: startLabel,
        benchmarkQty: 1000,
      };
    }

    // 7. Provider API gave neither average_time nor speed/start specs — be honest instead of random guessing
    return {
      estimatedMinutes: 30,
      avgSource: 'pending',
      specSpeedLabel: 'API Avg Not Provided',
      avgCompletionText: 'Awaiting order avg (API N/A)',
      displayAverageTime: 'Awaiting Order Telemetry',
      benchmarkQty: 1000,
    };
  }

  private parseEstimatedMinutes(
    averageTime?: string,
    name?: string,
    description?: string,
    category?: string,
    quantity = 1000
  ): number {
    return this.analyzeServiceTiming(averageTime, name, description, category, quantity).estimatedMinutes;
  }

  private getOrderDurationMinutes(o: SMMOrder): number | null {
    if (o.status !== 'Completed') return null;
    if (typeof o.completionMinutes === 'number' && o.completionMinutes > 0) {
      return o.completionMinutes;
    }
    const startMs = new Date(o.startedAt || o.createdAt).getTime();
    const endMs = new Date(o.completedAt || o.updatedAt).getTime();
    if (!isNaN(startMs) && !isNaN(endMs) && endMs > startMs) {
      return Math.max(0.1, parseFloat(((endMs - startMs) / 60000).toFixed(1)));
    }
    return null;
  }

  public getServices(onlyActive = true): SMMService[] {
    if (onlyActive) {
      return this.data.services.filter((s) => s.isActive);
    }
    return this.data.services;
  }

  public getServiceInsightsAndCatalog(): {
    services: Omit<SMMService, 'providerId' | 'originalRate'>[];
    insights: ServiceInsights;
  } {
    if (this.catalogCache && this.catalogCache.version === this.catalogVersion) {
      return { services: this.catalogCache.services, insights: this.catalogCache.insights };
    }
    const activeServices = this.data.services.filter((s) => s.isActive);

    // Aggregate per-service real execution stats from orders
    const statsByService = new Map<
      number,
      {
        total: number;
        completed: number;
        canceled: number;
        durations: number[];
      }
    >();

    const allCompletedDurations: number[] = [];

    for (const o of this.data.orders) {
      let st = statsByService.get(o.serviceId);
      if (!st) {
        st = { total: 0, completed: 0, canceled: 0, durations: [] };
        statsByService.set(o.serviceId, st);
      }
      st.total += 1;
      if (o.status === 'Completed') {
        st.completed += 1;
        const mins = this.getOrderDurationMinutes(o);
        if (mins !== null) {
          st.durations.push(mins);
          allCompletedDurations.push(mins);
        }
      } else if (o.status === 'Canceled') {
        st.canceled += 1;
      }
    }

    const decodeCatalogText = (val?: string): string =>
      (val || '')
        .replace(/&amp;amp;/gi, '&')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .trim();

    const isDisplayableService = (s: { name?: string }): boolean => {
      const n = (s.name || '').trim();
      return /[a-zA-Z0-9]/.test(n) && !/^[-=_*~.\s]{3,}$/.test(n);
    };

    // Cheapest rate per platform (displayable services only)
    const minRateByPlatform = new Map<Platform, number>();
    for (const s of activeServices) {
      if (!isDisplayableService(s)) continue;
      const prev = minRateByPlatform.get(s.platform);
      if (prev === undefined || s.ratePer1000 < prev) {
        minRateByPlatform.set(s.platform, s.ratePer1000);
      }
    }

    // Enrich services without exposing providerId or originalRate
    const enriched = activeServices.map(({ providerId, originalRate, ...pub }) => {
      const st = statsByService.get(pub.id);
      const cleanName = decodeCatalogText(pub.name);
      const cleanCategory = decodeCatalogText(pub.category);
      const cleanedDescription = this.cleanServiceDescription(pub.description);
      const timing = this.analyzeServiceTiming(
        pub.averageTime,
        cleanName,
        cleanedDescription,
        cleanCategory,
        undefined,
        pub.min
      );

      let avgCompletionMinutes: number | undefined;
      if (st && st.durations.length > 0) {
        const sum = st.durations.reduce((a, b) => a + b, 0);
        avgCompletionMinutes = Math.max(0.5, parseFloat((sum / st.durations.length).toFixed(1)));
      }

      const completedSamples = st?.durations.length || 0;
      const totalOrdersCount = st?.total || 0;
      const finishedCount = (st?.completed || 0) + (st?.canceled || 0);
      const successRate =
        finishedCount > 0 ? Math.round(((st?.completed || 0) / finishedCount) * 100) : 99;

      const avgSource: SMMService['avgSource'] =
        avgCompletionMinutes !== undefined ? 'telemetry' : timing.avgSource;

      const avgCompletionText =
        avgCompletionMinutes !== undefined
          ? `${this.formatEstimatedDuration(avgCompletionMinutes).replace(/^~/, '')} avg (${completedSamples} order${completedSamples > 1 ? 's' : ''})`
          : timing.avgCompletionText;

      const minPlatRate = minRateByPlatform.get(pub.platform) ?? pub.ratePer1000;
      const isCheapest = isDisplayableService({ name: cleanName }) && pub.ratePer1000 <= minPlatRate * 1.05;
      const effectiveSpeed = avgCompletionMinutes ?? timing.estimatedMinutes;
      const isFastest =
        isDisplayableService({ name: cleanName }) &&
        avgSource !== 'pending' &&
        avgSource !== 'manual' &&
        effectiveSpeed <= 15;

      return {
        ...pub,
        name: cleanName,
        category: cleanCategory,
        description: cleanedDescription,
        averageTime: timing.displayAverageTime,
        avgCompletionMinutes,
        avgCompletionText,
        avgSource,
        specSpeedLabel: timing.specSpeedLabel,
        avgBenchmarkQty: timing.benchmarkQty,
        completedSamples,
        totalOrdersCount,
        successRate,
        estimatedMinutes: timing.estimatedMinutes,
        isCheapest,
        isFastest,
        isRecommended: false,
        recommendReason: undefined as string | undefined,
      };
    });

    const getIntentBucket = (s: { name: string; category: string }): string => {
      const txt = `${s.category} ${s.name}`.toLowerCase();
      if (txt.includes('follower')) return 'followers';
      if (txt.includes('reaction') || txt.includes('like') || txt.includes('heart')) return 'reactions';
      if (txt.includes('view') || txt.includes('watch') || txt.includes('play') || txt.includes('stream')) return 'views';
      if (txt.includes('comment')) return 'comments';
      if (txt.includes('share') || txt.includes('repost') || txt.includes('retweet')) return 'shares';
      if (txt.includes('member') || txt.includes('subscriber') || txt.includes('group')) return 'members';
      return 'other';
    };

    // Score & pick up to 6 diverse recommended services PER platform (never just 1!)
    const scored = enriched
      .filter((s) => isDisplayableService(s))
      .map((s) => {
        const effectiveMins = s.avgCompletionMinutes ?? s.estimatedMinutes ?? 15;
        const speedScore = Math.max(0, 40 - effectiveMins * 1.2);
        const refillScore = s.refillAvailable ? 25 : 0;
        const valueScore = Math.max(0, 25 - Math.log10(Math.max(1, s.ratePer1000)) * 8);
        const demandScore = Math.min(20, (s.totalOrdersCount || 0) * 3);
        const reliabilityScore = (s.successRate || 99) * 0.2;
        return {
          service: s,
          bucket: getIntentBucket(s),
          score: speedScore + refillScore + valueScore + demandScore + reliabilityScore,
        };
      })
      .sort((a, b) => b.score - a.score);

    const perPlatformRecIds = new Map<Platform, number[]>();
    const perPlatformBuckets = new Map<Platform, Set<string>>();

    // Pass 1: 1 best service per distinct category bucket per platform (up to 6 per platform)
    for (const item of scored) {
      const plat = item.service.platform;
      const list = perPlatformRecIds.get(plat) || [];
      if (list.length >= 6) continue;
      const seenBuckets = perPlatformBuckets.get(plat) || new Set<string>();
      if (!seenBuckets.has(item.bucket)) {
        seenBuckets.add(item.bucket);
        perPlatformBuckets.set(plat, seenBuckets);
        list.push(item.service.id);
        perPlatformRecIds.set(plat, list);
      }
    }

    // Pass 2: fill each platform up to 6 total recommended services by score
    for (const item of scored) {
      const plat = item.service.platform;
      const list = perPlatformRecIds.get(plat) || [];
      if (list.length >= 6) continue;
      if (!list.includes(item.service.id)) {
        list.push(item.service.id);
        perPlatformRecIds.set(plat, list);
      }
    }

    const recommendedSet = new Set<number>();
    const recommendedIds: number[] = [];
    for (const ids of perPlatformRecIds.values()) {
      ids.forEach((id) => recommendedSet.add(id));
    }
    // Keep insights.recommendedIds ordered with top picks across major platforms first
    for (const item of scored) {
      if (recommendedSet.has(item.service.id)) {
        recommendedIds.push(item.service.id);
      }
    }

    for (const s of enriched) {
      if (recommendedSet.has(s.id)) {
        s.isRecommended = true;
        if (s.isFastest && s.refillAvailable) {
          s.recommendReason = 'Fast Avg · Auto Refill';
        } else if (s.isCheapest && s.refillAvailable) {
          s.recommendReason = 'Best Value · Protected';
        } else if (s.isFastest) {
          s.recommendReason = 'Ultra-Fast Average';
        } else if (s.refillAvailable) {
          s.recommendReason = '30d Auto Refill';
        } else {
          s.recommendReason = 'Top Rated Choice';
        }
      }
    }

    const cheapestIds = enriched
      .filter((s) => isDisplayableService(s))
      .sort((a, b) => a.ratePer1000 - b.ratePer1000)
      .slice(0, 8)
      .map((s) => s.id);

    const fastestIds = enriched
      .filter((s) => isDisplayableService(s) && s.avgSource !== 'pending' && s.avgSource !== 'manual')
      .sort(
        (a, b) =>
          (a.avgCompletionMinutes ?? a.estimatedMinutes ?? 999) -
          (b.avgCompletionMinutes ?? b.estimatedMinutes ?? 999)
      )
      .slice(0, 8)
      .map((s) => s.id);

    const platformOrder: { id: Platform; label: string }[] = [
      { id: 'facebook', label: 'Facebook' },
      { id: 'tiktok', label: 'TikTok' },
      { id: 'instagram', label: 'Instagram' },
      { id: 'youtube', label: 'YouTube' },
      { id: 'telegram', label: 'Telegram' },
      { id: 'twitter', label: 'Twitter / X' },
      { id: 'spotify', label: 'Spotify' },
      { id: 'twitch', label: 'Twitch' },
      { id: 'discord', label: 'Discord' },
      { id: 'shopee', label: 'Shopee' },
      { id: 'lazada', label: 'Lazada' },
      { id: 'kick', label: 'Kick' },
      { id: 'rumble', label: 'Rumble' },
    ];

    const platformRates: PlatformRateSummary[] = [];
    for (const platMeta of platformOrder) {
      const list = enriched.filter((s) => s.platform === platMeta.id);
      if (list.length === 0) continue;

      const sortedByValue = [...list].sort((a, b) => {
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        return a.ratePer1000 - b.ratePer1000;
      });

      const realSamples = list.filter((s) => s.avgCompletionMinutes !== undefined);
      const specFastSamples = list.filter(
        (s) => s.avgSource === 'provider_api' || (s.avgSource === 'api_specs' && (s.estimatedMinutes || 999) <= 240)
      );
      const avgMinutes =
        realSamples.length > 0
          ? Math.round(
              realSamples.reduce((acc, s) => acc + (s.avgCompletionMinutes || 0), 0) /
                realSamples.length
            )
          : specFastSamples.length > 0
          ? Math.round(
              specFastSamples.reduce((acc, s) => acc + (s.estimatedMinutes || 15), 0) /
                specFastSamples.length
            )
          : null;

      platformRates.push({
        platform: platMeta.id,
        label: platMeta.label,
        totalServices: list.length,
        cheapestRate: Math.min(...list.map((s) => s.ratePer1000)),
        avgMinutes,
        topServices: sortedByValue.slice(0, 4).map((s) => ({
          id: s.id,
          name: s.name,
          category: s.category,
          ratePer1000: s.ratePer1000,
          avgCompletionMinutes: s.avgCompletionMinutes,
          avgCompletionText: s.avgCompletionText,
          estimatedMinutes: s.estimatedMinutes,
          isRecommended: s.isRecommended,
          isCheapest: s.isCheapest,
          isFastest: s.isFastest,
          refillAvailable: s.refillAvailable,
        })),
      });
    }

    const globalAvgMinutes =
      allCompletedDurations.length > 0
        ? parseFloat(
            (
              allCompletedDurations.reduce((a, b) => a + b, 0) / allCompletedDurations.length
            ).toFixed(1)
          )
        : null;

    const result = {
      services: enriched,
      insights: {
        globalAvgMinutes,
        globalAvgSampleCount: allCompletedDurations.length,
        recommendedIds,
        cheapestIds,
        fastestIds,
        platformRates,
      },
    };
    this.catalogCache = {
      ...result,
      version: this.catalogVersion,
    };
    return result;
  }

  public getPublicServices(): Omit<SMMService, 'providerId' | 'originalRate'>[] {
    return this.getServiceInsightsAndCatalog().services;
  }

  public getServiceById(id: number): SMMService | undefined {
    return this.data.services.find((s) => s.id === id);
  }

  public upsertService(service: SMMService): SMMService {
    const idx = this.data.services.findIndex((s) => s.id === service.id);
    if (idx !== -1) {
      this.data.services[idx] = service;
    } else {
      this.data.services.push(service);
    }
    this.invalidateCatalogCache();
    this.saveStore();
    return service;
  }

  // --- ORDERS METHODS ---
  public getOrders(userId?: string): SMMOrder[] {
    if (userId) {
      return this.data.orders.filter((o) => o.userId === userId);
    }
    return this.data.orders;
  }

  public getOrderById(id: string): SMMOrder | undefined {
    return this.data.orders.find((o) => o.id === id);
  }

  private appendOrderTimeline(order: SMMOrder, status: OrderStatus, note?: string): void {
    if (!order.statusHistory) {
      order.statusHistory = [
        {
          status: 'Pending',
          timestamp: order.createdAt,
          note: 'Order created and queued',
        },
      ];
    }
    const last = order.statusHistory[order.statusHistory.length - 1];
    if (!last || last.status !== status || (note && last.note !== note)) {
      order.statusHistory.push({
        status,
        timestamp: new Date().toISOString(),
        note,
      });
    }
  }

  private refundOrderBalance(order: SMMOrder, refundAmount: number, reasonNote: string): void {
    if (order.refundedAmount && order.refundedAmount > 0) return;
    const cleanRefund = Math.max(0, parseFloat(refundAmount.toFixed(2)));
    if (cleanRefund <= 0) return;

    const user = this.getUserById(order.userId);
    if (user) {
      user.balance = parseFloat((user.balance + cleanRefund).toFixed(2));
      user.totalSpent = Math.max(0, parseFloat((user.totalSpent - cleanRefund).toFixed(2)));
      this.updateUser(user);
    }
    order.refundedAmount = cleanRefund;
    this.appendOrderTimeline(order, order.status, `${reasonNote} (Refunded ₱${cleanRefund.toFixed(2)})`);
  }

  public async createOrder(
    userId: string,
    serviceId: number,
    link: string,
    quantity: number,
    mode: 'single' | 'mass' | 'api' = 'single'
  ): Promise<{ success: boolean; order?: SMMOrder; error?: string }> {
    const user = this.getUserById(userId);
    if (!user) return { success: false, error: 'User not found' };
    if (user.isBlocked) return { success: false, error: 'Account is blocked' };

    const service = this.getServiceById(serviceId);
    if (!service || !service.isActive) {
      return { success: false, error: 'Selected service is currently inactive or invalid' };
    }

    const cleanLink = link.trim();
    if (!cleanLink || cleanLink.length < 3) {
      return { success: false, error: 'Valid target link or username is required.' };
    }

    if (!Number.isFinite(quantity) || quantity < service.min || quantity > service.max) {
      return {
        success: false,
        error: `Quantity must be between ${service.min.toLocaleString()} and ${service.max.toLocaleString()}`,
      };
    }

    // Calculate charge with custom discount or wholesale admin discount if applicable
    let rate = service.ratePer1000;
    const adminDiscount = this.data.siteConfig?.adminDiscountRate || 0;
    const applicableDiscount =
      user.role === 'admin'
        ? Math.max(user.customDiscount || 0, adminDiscount)
        : user.customDiscount || 0;

    if (applicableDiscount > 0) {
      rate = rate * (1 - applicableDiscount / 100);
    }
    const charge = parseFloat(((quantity / 1000) * rate).toFixed(2));

    if (user.balance < charge) {
      return {
        success: false,
        error: `Insufficient balance. Required: ₱${charge.toFixed(2)}, Available: ₱${user.balance.toFixed(2)}`,
      };
    }

    const now = new Date().toISOString();
    const { services: enrichedList } = this.getServiceInsightsAndCatalog();
    const enrichedSvc = enrichedList.find((s) => s.id === service.id);
    const estimatedMinutes =
      enrichedSvc?.avgCompletionMinutes ??
      this.parseEstimatedMinutes(service.averageTime, service.name, service.description, service.category, quantity);

    // Deduct balance atomically before creating order
    user.balance = parseFloat((user.balance - charge).toFixed(2));
    user.totalSpent = parseFloat((user.totalSpent + charge).toFixed(2));
    user.totalOrders += 1;
    this.updateUser(user);

    const newOrder: SMMOrder = {
      id: generateId('ORD-'),
      userId: user.id,
      username: user.username,
      serviceId: service.id,
      serviceName: service.name,
      platform: service.platform,
      link: cleanLink,
      quantity,
      charge,
      startCount: 0,
      remains: quantity,
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
      startedAt: now,
      estimatedMinutes,
      statusHistory: [
        {
          status: 'Pending',
          timestamp: now,
          note: `Order queued (Est. ~${estimatedMinutes} mins)`,
        },
      ],
      mode,
      providerId: service.providerId,
    };

    this.data.orders.unshift(newOrder);
    this.saveStore();

    // Forward to upstream SMM Provider API when configured and auto-forwarding is enabled
    const config = this.getSiteConfig();
    const provider = service.providerId
      ? this.getProviderById(service.providerId)
      : this.data.providers.find((p) => p.status === 'active');

    if (provider && provider.apiUrl && provider.apiKey && config.autoForwardOrders !== false) {
      newOrder.providerId = provider.id;
      try {
        const fwd = await forwardOrderToProvider(
          provider.apiUrl,
          provider.apiKey,
          service.originalServiceId || service.id,
          cleanLink,
          quantity
        );
        if (fwd.providerOrderId) {
          const fwdTime = new Date().toISOString();
          newOrder.providerOrderId = fwd.providerOrderId;
          newOrder.status = 'Processing';
          newOrder.startedAt = fwdTime;
          newOrder.updatedAt = fwdTime;
          this.appendOrderTimeline(
            newOrder,
            'Processing',
            `Dispatched to provider queue (#${fwd.providerOrderId})`
          );
          this.saveStore();
        } else if (fwd.error) {
          // Provider rejected order: automatically refund wallet so user never loses funds
          newOrder.status = 'Canceled';
          newOrder.providerError = fwd.error;
          newOrder.updatedAt = new Date().toISOString();
          this.refundOrderBalance(newOrder, newOrder.charge, `Provider error: ${fwd.error}`);
          this.saveStore();
          return {
            success: false,
            error: `Provider rejected order (balance refunded): ${fwd.error}`,
            order: newOrder,
          };
        }
      } catch (err: any) {
        newOrder.providerError = err?.message || 'Upstream forwarding network timeout';
        this.appendOrderTimeline(
          newOrder,
          'Pending',
          `Queued locally while upstream retries (${newOrder.providerError})`
        );
        this.saveStore();
      }
    }

    return { success: true, order: newOrder };
  }

  private applyProviderStatusUpdate(
    order: SMMOrder,
    rawStatusStr: string,
    startCountVal?: unknown,
    remainsVal?: unknown
  ): boolean {
    const rawStatus = rawStatusStr.toLowerCase();
    let targetStatus: OrderStatus = order.status;
    let targetRemains = order.remains;
    let targetStartCount = order.startCount;

    if (rawStatus.includes('completed') || rawStatus.includes('finish') || rawStatus.includes('success')) {
      targetStatus = 'Completed';
      targetRemains = 0;
    } else if (rawStatus.includes('partial')) {
      targetStatus = 'Partial';
    } else if (rawStatus.includes('cancel') || rawStatus.includes('refund')) {
      targetStatus = 'Canceled';
    } else if (rawStatus.includes('progress')) {
      targetStatus = 'In Progress';
    } else if (rawStatus.includes('process')) {
      targetStatus = 'Processing';
    }

    if (startCountVal !== undefined && startCountVal !== null && !isNaN(Number(startCountVal))) {
      targetStartCount = Number(startCountVal);
    }
    if (remainsVal !== undefined && remainsVal !== null && !isNaN(Number(remainsVal))) {
      targetRemains = targetStatus === 'Completed' ? 0 : Math.max(0, Number(remainsVal));
    }

    const changed =
      order.status !== targetStatus ||
      order.startCount !== targetStartCount ||
      order.remains !== targetRemains;

    if (!changed) return false;

    const nowIso = new Date().toISOString();
    order.status = targetStatus;
    order.startCount = targetStartCount;
    order.remains = targetRemains;
    order.updatedAt = nowIso;

    if ((targetStatus === 'Processing' || targetStatus === 'In Progress') && !order.startedAt) {
      order.startedAt = nowIso;
    }

    if (targetStatus === 'Completed') {
      if (!order.completedAt) {
        order.completedAt = nowIso;
        const startMs = new Date(order.createdAt).getTime();
        const endMs = new Date(nowIso).getTime();
        if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
          order.processingSeconds = Math.max(1, Math.round((endMs - startMs) / 1000));
          order.completionMinutes = Math.max(
            0.1,
            parseFloat(((endMs - startMs) / 60000).toFixed(1))
          );
        }
      }
      this.appendOrderTimeline(
        order,
        'Completed',
        order.completionMinutes
          ? `Delivered 100% in ${order.completionMinutes} mins`
          : 'Delivered 100%'
      );
      this.invalidateCatalogCache();
    } else if (targetStatus === 'Canceled') {
      this.refundOrderBalance(order, order.charge, 'Order canceled by provider');
    } else if (targetStatus === 'Partial') {
      const ratio = order.quantity > 0 ? Math.min(1, order.remains / order.quantity) : 0;
      const refundAmt = parseFloat((order.charge * ratio).toFixed(2));
      this.refundOrderBalance(
        order,
        refundAmt,
        `Partial delivery (${order.remains.toLocaleString()} remaining)`
      );
    } else {
      const pct =
        order.quantity > 0
          ? Math.max(0, Math.min(100, Math.round(((order.quantity - order.remains) / order.quantity) * 100)))
          : 0;
      this.appendOrderTimeline(order, targetStatus, `${pct}% delivered (${order.remains.toLocaleString()} left)`);
    }

    return true;
  }

  public async syncActiveOrdersFromProvider(filterOrderId?: string, force = false): Promise<number> {
    if (!force && !filterOrderId && Date.now() - this.lastActiveOrderSyncAt < 20_000) {
      return 0;
    }

    if (!filterOrderId && this.activeOrderSyncPromise) {
      return this.activeOrderSyncPromise;
    }

    const runSync = async (): Promise<number> => {
      const activeOrders = this.data.orders.filter((o) => {
        if (filterOrderId && o.id !== filterOrderId) return false;
        return o.status === 'Pending' || o.status === 'Processing' || o.status === 'In Progress';
      });
      if (!activeOrders.length) {
        if (!filterOrderId) this.lastActiveOrderSyncAt = Date.now();
        return 0;
      }

      let updatedCount = 0;

      // Group orders that have a providerOrderId by providerId to batch with multi-status API
      const ordersByProvider = new Map<string, SMMOrder[]>();
      for (const order of activeOrders) {
        if (order.providerId && order.providerOrderId) {
          const list = ordersByProvider.get(order.providerId) || [];
          list.push(order);
          ordersByProvider.set(order.providerId, list);
        }
      }

      for (const [providerId, providerOrders] of ordersByProvider.entries()) {
        const provider = this.getProviderById(providerId);
        if (!provider || !provider.apiUrl || !provider.apiKey) continue;
        if (isProviderInCooldown(provider.apiUrl)) continue;

        const batchIds = providerOrders.map((o) => o.providerOrderId!).filter(Boolean);
        let multiMap: Record<string, any> = {};
        if (batchIds.length > 1) {
          try {
            multiMap = await fetchMultiOrderStatus(provider.apiUrl, provider.apiKey, batchIds);
          } catch {
            multiMap = {};
          }
        }

        // Only query individually when batch failed or single order, and abort immediately if rate-limited
        for (const order of providerOrders) {
          const pOrdId = order.providerOrderId!;
          let statusRes: any = multiMap[pOrdId];

          if (!statusRes || (!statusRes.status && !statusRes.order_status)) {
            if (isProviderInCooldown(provider.apiUrl)) break;
            try {
              statusRes = await fetchProviderOrderStatus(provider.apiUrl, provider.apiKey, pOrdId);
              if (statusRes?.rateLimited) {
                break;
              }
            } catch (err) {
              console.error('Error syncing order status from provider:', err);
              continue;
            }
          }

          if (statusRes && (statusRes.status || statusRes.order_status) && !statusRes.error) {
            const didUpdate = this.applyProviderStatusUpdate(
              order,
              String(statusRes.status || statusRes.order_status),
              statusRes.start_count ?? statusRes.startCount,
              statusRes.remains
            );
            if (didUpdate) updatedCount++;
          }
        }
      }

      if (!filterOrderId) {
        this.lastActiveOrderSyncAt = Date.now();
      }
      if (updatedCount > 0) {
        this.saveStore();
      }
      return updatedCount;
    };

    if (!filterOrderId) {
      this.activeOrderSyncPromise = runSync().finally(() => {
        this.activeOrderSyncPromise = null;
      });
      return this.activeOrderSyncPromise;
    }

    return runSync();
  }

  public async refillOrder(
    orderId: string,
    requesterUsername?: string
  ): Promise<{ success: boolean; message: string; order?: SMMOrder }> {
    const order = this.getOrderById(orderId);
    if (!order) return { success: false, message: 'Order not found' };

    if (order.refillRequested) {
      return { success: false, message: `Refill already requested for Order #${order.id}.` };
    }

    if (order.status !== 'Completed' && order.status !== 'In Progress' && order.status !== 'Partial') {
      return {
        success: false,
        message: 'Refill is only available for Completed, Partial, or In Progress orders.',
      };
    }

    let note = `Refill requested by ${requesterUsername || order.username}`;
    if (order.providerId && order.providerOrderId) {
      const provider = this.getProviderById(order.providerId);
      if (provider && provider.apiUrl && provider.apiKey) {
        const provRes = await requestProviderRefill(
          provider.apiUrl,
          provider.apiKey,
          order.providerOrderId
        );
        if (!provRes.ok) {
          return {
            success: false,
            message: provRes.error || 'Provider rejected refill request.',
          };
        }
        note = provRes.refillId
          ? `Provider refill queued (#${provRes.refillId})`
          : 'Provider refill queued';
      }
    }

    order.refillRequested = true;
    this.appendOrderTimeline(order, order.status, note);
    this.saveStore();

    return {
      success: true,
      message: `⚡ Refill request for Order #${order.id} submitted (${note})!`,
      order,
    };
  }

  public async cancelOrder(
    orderId: string,
    requesterUsername?: string
  ): Promise<{ success: boolean; message: string; order?: SMMOrder }> {
    const order = this.getOrderById(orderId);
    if (!order) return { success: false, message: 'Order not found' };

    if (order.status === 'Completed' || order.status === 'Canceled') {
      return { success: false, message: `Order #${order.id} is already ${order.status}.` };
    }

    if (order.status !== 'Pending' && order.status !== 'Processing') {
      return { success: false, message: 'Only Pending or Processing orders can be canceled.' };
    }

    if (order.providerId && order.providerOrderId) {
      const provider = this.getProviderById(order.providerId);
      if (provider && provider.apiUrl && provider.apiKey) {
        const cancelRes = await cancelProviderOrder(
          provider.apiUrl,
          provider.apiKey,
          order.providerOrderId
        );
        if (!cancelRes.ok) {
          return {
            success: false,
            message: cancelRes.error || 'Provider does not allow canceling this active order.',
          };
        }
      }
    }

    order.status = 'Canceled';
    order.updatedAt = new Date().toISOString();
    this.refundOrderBalance(
      order,
      order.charge,
      `Canceled by ${requesterUsername || order.username}`
    );
    this.saveStore();

    return {
      success: true,
      message: `Order #${order.id} canceled and ₱${order.charge.toFixed(2)} refunded to balance.`,
      order,
    };
  }

  public getOrderTrackingDetails(orderId: string) {
    const order = this.getOrderById(orderId);
    if (!order) return null;

    const nowMs = Date.now();
    const createdMs = new Date(order.createdAt).getTime();
    const endMs =
      order.status === 'Completed'
        ? new Date(order.completedAt || order.updatedAt).getTime()
        : nowMs;

    const elapsedSeconds = Math.max(0, Math.round((endMs - createdMs) / 1000));
    const elapsedMinutes = parseFloat((elapsedSeconds / 60).toFixed(1));

    const svc = this.getServiceById(order.serviceId);
    const estimatedTotalMinutes =
      order.estimatedMinutes ??
      this.parseEstimatedMinutes(svc?.averageTime, order.serviceName);

    const remainingEstimatedMinutes =
      order.status === 'Completed' || order.status === 'Canceled'
        ? 0
        : Math.max(0.5, parseFloat((estimatedTotalMinutes - elapsedMinutes).toFixed(1)));

    const deliveredCount = Math.max(0, order.quantity - order.remains);
    const deliveredPercent =
      order.status === 'Completed'
        ? 100
        : order.quantity > 0
        ? Math.min(100, Math.round((deliveredCount / order.quantity) * 100))
        : 0;

    return {
      order,
      elapsedSeconds,
      elapsedMinutes,
      estimatedTotalMinutes,
      remainingEstimatedMinutes,
      deliveredCount,
      deliveredPercent,
      completionMinutes: this.getOrderDurationMinutes(order),
      timeline: order.statusHistory || [
        {
          status: order.status,
          timestamp: order.createdAt,
          note: 'Order created',
        },
      ],
    };
  }

  public updateOrderStatus(orderId: string, status: OrderStatus, adminUsername?: string): SMMOrder | null {
    const order = this.getOrderById(orderId);
    if (!order) return null;

    const oldStatus = order.status;
    const nowIso = new Date().toISOString();
    order.status = status;
    order.updatedAt = nowIso;

    if ((status === 'Processing' || status === 'In Progress') && !order.startedAt) {
      order.startedAt = nowIso;
    }

    if (status === 'Completed') {
      order.remains = 0;
      if (!order.completedAt) {
        order.completedAt = nowIso;
        const startMs = new Date(order.createdAt).getTime();
        const endMs = new Date(nowIso).getTime();
        if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
          order.processingSeconds = Math.max(1, Math.round((endMs - startMs) / 1000));
          order.completionMinutes = Math.max(
            0.1,
            parseFloat(((endMs - startMs) / 60000).toFixed(1))
          );
        }
      }
      this.appendOrderTimeline(
        order,
        'Completed',
        adminUsername ? `Marked Completed by @${adminUsername}` : 'Order Completed'
      );
      this.invalidateCatalogCache();
    } else if (status === 'Canceled') {
      this.refundOrderBalance(
        order,
        order.charge,
        adminUsername ? `Canceled by @${adminUsername}` : 'Order Canceled'
      );
    } else {
      this.appendOrderTimeline(
        order,
        status,
        adminUsername ? `Status set to ${status} by @${adminUsername}` : `Status set to ${status}`
      );
    }

    this.saveStore();

    if (adminUsername) {
      this.logAdminActivity(
        adminUsername,
        'Update Order Status',
        `Changed Order #${order.id} status from '${oldStatus}' to '${status}'.`
      );
    }

    return order;
  }

  // --- DEPOSIT & PAYMENT METHODS ---
  public createDeposit(
    userId: string,
    amount: number,
    method: 'gcash' | 'paymaya' | 'crypto' | 'paypal' | 'bank',
    referenceNo: string,
    submittedBy?: string
  ): PaymentDeposit {
    const user = this.getUserById(userId);
    if (!user) throw new Error('User not found');

    const cleanAmount = Math.round(Number(amount) * 100) / 100;
    if (isNaN(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Deposit amount must be greater than ₱0.');
    }

    // Calculate promotion bonus (10% bonus for deposits >= ₱500)
    const bonusAmount =
      cleanAmount >= 500 ? Math.round(cleanAmount * 0.1 * 100) / 100 : 0;

    const deposit: PaymentDeposit = {
      id: generateId('DEP-'),
      userId: user.id,
      username: user.username,
      amount: cleanAmount,
      bonusAmount,
      method,
      referenceNo: referenceNo.trim() || generateId('REF-'),
      status: 'Pending', // Requires Admin approval before balance is credited
      createdAt: new Date().toISOString(),
      receiptNumber: `REC-${method.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      submittedBy: submittedBy?.trim() || user.username,
    };

    this.data.deposits.unshift(deposit);
    this.saveStore();

    const byNote =
      deposit.submittedBy &&
      deposit.submittedBy.toLowerCase() !== user.username.toLowerCase()
        ? ` (submitted by @${deposit.submittedBy})`
        : '';

    this.logAdminActivity(
      'System',
      'Deposit Request Submitted',
      `@${user.username} submitted manual cash-in of ₱${cleanAmount.toFixed(2)} (Ref #${deposit.referenceNo})${byNote}. Awaiting Admin verification & approval.`,
      'WALLET_MOD',
      user.username
    );

    return deposit;
  }

  public approveDeposit(
    depositId: string,
    adminUsername: string,
    verifiedAmount?: number
  ): { deposit: PaymentDeposit; user: User } {
    const deposit = this.data.deposits.find((d) => d.id === depositId);
    if (!deposit) throw new Error('Deposit not found');
    if (deposit.status === 'Completed') throw new Error('Deposit is already completed and balance credited');

    const user = this.getUserById(deposit.userId);
    if (!user) throw new Error('User for deposit not found');

    if (verifiedAmount !== undefined && !isNaN(Number(verifiedAmount))) {
      const cleanVerified = Math.round(Number(verifiedAmount) * 100) / 100;
      if (cleanVerified <= 0) throw new Error('Approved deposit amount must be greater than ₱0.');
      deposit.amount = cleanVerified;
      deposit.bonusAmount =
        cleanVerified >= 500 ? Math.round(cleanVerified * 0.1 * 100) / 100 : 0;
    }

    const totalToCredit = Math.round((deposit.amount + (deposit.bonusAmount || 0)) * 100) / 100;
    user.balance = Math.round((user.balance + totalToCredit) * 100) / 100;
    this.updateUser(user);

    deposit.status = 'Completed';
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Approve Deposit Request',
      `Approved deposit #${deposit.id} (Ref: ${deposit.referenceNo}) for @${user.username}. Added ₱${totalToCredit.toFixed(2)} to wallet.`,
      'WALLET_MOD',
      user.username
    );

    this.broadcastNotification(
      'Deposit Approved & Credited',
      `Ang iyong cash-in na ₱${deposit.amount.toFixed(2)} (Ref: ${deposit.referenceNo}) ay na-approve na ni @${adminUsername} at na-credit sa iyong balance.`,
      'system',
      adminUsername,
      'Cash-In Approved',
      user.username
    );

    return { deposit, user };
  }

  public directVerifyAndCreditDeposit(
    username: string,
    amount: number,
    method: 'gcash' | 'paymaya' | 'crypto' | 'paypal' | 'bank',
    referenceNo: string,
    adminUsername: string
  ): { deposit: PaymentDeposit; user: User } {
    const user = this.getUserByUsername(username);
    if (!user) throw new Error(`Account "@${username}" not found`);

    const cleanAmount = Math.round(Number(amount) * 100) / 100;
    if (isNaN(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Deposit amount must be greater than ₱0.');
    }

    const bonusAmount =
      cleanAmount >= 500 ? Math.round(cleanAmount * 0.1 * 100) / 100 : 0;
    const ref = referenceNo.trim() || `ADM-${Date.now().toString().slice(-6)}`;

    const deposit: PaymentDeposit = {
      id: generateId('DEP-'),
      userId: user.id,
      username: user.username,
      amount: cleanAmount,
      bonusAmount,
      method,
      referenceNo: ref,
      status: 'Completed',
      createdAt: new Date().toISOString(),
      receiptNumber: `REC-${method.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      submittedBy: adminUsername,
    };

    const totalToCredit = Math.round((cleanAmount + bonusAmount) * 100) / 100;
    user.balance = Math.round((user.balance + totalToCredit) * 100) / 100;
    this.data.deposits.unshift(deposit);
    this.updateUser(user);

    this.logAdminActivity(
      adminUsername,
      'Direct Verify & Credit Deposit',
      `Verified @${user.username} and directly credited ₱${totalToCredit.toFixed(2)} (${method.toUpperCase()} Ref: ${ref}).`,
      'WALLET_MOD',
      user.username
    );

    this.broadcastNotification(
      'Balance Credited',
      `Na-verify at na-approve ni @${adminUsername} ang ₱${totalToCredit.toFixed(2)} sa wallet mo (Ref: ${ref}).`,
      'system',
      adminUsername,
      'Verified Cash-In',
      user.username
    );

    return { deposit, user };
  }

  public rejectDeposit(depositId: string, adminUsername: string): PaymentDeposit {
    const deposit = this.data.deposits.find((d) => d.id === depositId);
    if (!deposit) throw new Error('Deposit not found');
    if (deposit.status === 'Completed') throw new Error('Cannot reject an already completed deposit');

    deposit.status = 'Rejected';
    this.saveStore();

    const user = this.getUserById(deposit.userId);
    const targetUsername = user?.username || deposit.username;
    this.logAdminActivity(
      adminUsername,
      'Reject Deposit Request',
      `Rejected deposit #${deposit.id} (Ref: ${deposit.referenceNo}) of ₱${deposit.amount.toFixed(2)} for @${targetUsername}.`,
      'WALLET_MOD',
      targetUsername
    );

    this.broadcastNotification(
      'Deposit Request Rejected',
      `Ang iyong cash-in request (Ref: ${deposit.referenceNo}) ay na-reject ng Admin. Pakitingnan ang reference number o makipag-ugnayan sa support.`,
      'system',
      adminUsername,
      'Cash-In Rejected',
      targetUsername || 'all'
    );

    return deposit;
  }

  public getDeposits(userId?: string, username?: string): PaymentDeposit[] {
    if (userId) {
      const lowerName = username?.trim().toLowerCase();
      return this.data.deposits.filter(
        (d) =>
          d.userId === userId ||
          (lowerName && d.submittedBy?.toLowerCase() === lowerName)
      );
    }
    return this.data.deposits;
  }

  // --- API PROVIDERS METHODS (ADMIN "ANON" ONLY) ---
  public getProviders(): ApiProvider[] {
    return this.data.providers;
  }

  public getSavedApiUrls(): SavedApiEndpoint[] {
    return this.data.savedApiUrls || [];
  }

  public addSavedApiUrl(url: string, name?: string, key?: string): SavedApiEndpoint {
    if (!this.data.savedApiUrls) {
      this.data.savedApiUrls = [];
    }
    const cleanUrl = normalizeApiUrl(url);
    const existing = this.data.savedApiUrls.find((u) => u.apiUrl === cleanUrl);
    if (existing) {
      if (name) existing.name = name;
      if (key) existing.apiKey = key;
      this.saveStore();
      return existing;
    }
    let hostLabel = 'SMM Endpoint';
    try {
      hostLabel = new URL(cleanUrl).hostname;
    } catch {
      hostLabel = 'Saved API URL';
    }
    const endpoint: SavedApiEndpoint = {
      id: generateId('url_'),
      name: name || hostLabel,
      apiUrl: cleanUrl,
      apiKey: key,
      addedAt: new Date().toISOString(),
    };
    this.data.savedApiUrls.push(endpoint);
    this.saveStore();
    return endpoint;
  }

  public deleteSavedApiUrl(id: string): boolean {
    if (!this.data.savedApiUrls) return false;
    const initialLen = this.data.savedApiUrls.length;
    this.data.savedApiUrls = this.data.savedApiUrls.filter((u) => u.id !== id);
    if (this.data.savedApiUrls.length !== initialLen) {
      this.saveStore();
      return true;
    }
    return false;
  }

  public addProvider(provider: Omit<ApiProvider, 'id'>, adminUsername: string): ApiProvider {
    const newProv: ApiProvider = {
      ...provider,
      id: generateId('prov_'),
      lastSync: new Date().toISOString(),
      totalServicesSynced: 0,
    };
    this.data.providers.push(newProv);
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Add API Provider',
      `Added new API provider '${newProv.name}' (${newProv.apiUrl}) with ${newProv.marginPercent}% margin.`
    );
    return newProv;
  }

  public getProviderById(id: string): ApiProvider | undefined {
    return this.data.providers.find((p) => p.id === id);
  }

  public deleteProvider(id: string, adminUsername: string): boolean {
    const idx = this.data.providers.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    const removed = this.data.providers.splice(idx, 1)[0];
    this.saveStore();
    this.logAdminActivity(
      adminUsername,
      'Delete Provider',
      `Removed API provider '${removed.name}' (${removed.apiUrl}).`
    );
    return true;
  }

  public async saveAndSyncProvider(
    params: {
      providerId?: string;
      name?: string;
      apiUrl: string;
      apiKey: string;
      marginPercent?: number;
      replaceExistingServices?: boolean;
    },
    adminUsername: string
  ): Promise<{
    provider: ApiProvider;
    balance: string;
    currency: string;
    syncedCount: number;
    services: SMMService[];
  }> {
    const cleanUrl = normalizeApiUrl(params.apiUrl);
    const cleanKey = params.apiKey.trim();
    const margin = Number(params.marginPercent) >= 0 ? Number(params.marginPercent) : 20;
    const name = params.name?.trim() || 'Master SMM Provider';
    const replaceAll = params.replaceExistingServices !== false;

    // 1. Find or create provider and save immediately so credentials are stored
    let provider = params.providerId
      ? this.data.providers.find((p) => p.id === params.providerId)
      : this.data.providers.find((p) => normalizeApiUrl(p.apiUrl) === cleanUrl);

    if (provider) {
      provider.name = name;
      provider.apiUrl = cleanUrl;
      provider.apiKey = cleanKey;
      provider.marginPercent = margin;
      provider.status = 'active';
      provider.lastSync = new Date().toISOString();
    } else {
      provider = {
        id: generateId('prov_'),
        name,
        apiUrl: cleanUrl,
        apiKey: cleanKey,
        status: 'active',
        marginPercent: margin,
        lastSync: new Date().toISOString(),
        totalServicesSynced: 0,
        cachedBalance: '0.00',
        currency: 'USD',
      };
      this.data.providers.push(provider);
    }

    // Auto-save this URL in savedApiUrls for convenient switching
    this.addSavedApiUrl(cleanUrl, name, cleanKey);
    this.saveStore();

    // 2. Fetch real balance from provider API
    let balance = provider.cachedBalance || '0.00';
    let currency = provider.currency || 'USD';
    try {
      const balRes = await fetchProviderBalance(cleanUrl, cleanKey);
      balance = balRes.balance;
      currency = balRes.currency;
      provider.cachedBalance = balance;
      provider.currency = currency;
    } catch (balErr: any) {
      console.warn('Provider balance check warning:', balErr.message);
    }

    // 3. Fetch real services list from provider API
    let rawServices: any[] = [];
    try {
      rawServices = await fetchProviderServices(cleanUrl, cleanKey);
    } catch (srvErr: any) {
      console.warn('Provider services fetch warning:', srvErr.message);
      this.saveStore();
      throw new Error(`Connected and saved provider credentials, but could not load services list: ${srvErr.message}`);
    }

    const markupMultiplier = 1 + margin / 100;
    provider.totalServicesSynced = rawServices.length;

    // 4. Map provider services to SMMService
    const syncedList: SMMService[] = [];
    for (const raw of rawServices) {
      const baseRate = typeof raw.rate === 'string' ? parseFloat(raw.rate) : Number(raw.rate) || 0;
      const minQty = typeof raw.min === 'string' ? parseInt(raw.min, 10) : Number(raw.min) || 100;
      const maxQty = typeof raw.max === 'string' ? parseInt(raw.max, 10) : Number(raw.max) || 10000;

      const calculatedRate = parseFloat((baseRate * markupMultiplier).toFixed(2));
      const rawServiceId = typeof raw.service === 'string' ? parseInt(raw.service, 10) : Number(raw.service);
      const serviceNumericId = isNaN(rawServiceId) ? Math.floor(10000 + Math.random() * 89999) : rawServiceId;

      const plat = detectPlatform(raw.category || '', raw.name || '');

      const cleanDesc = this.cleanServiceDescription(raw.description);
      const rawAvgTime = raw.average_time ? String(raw.average_time).trim() : '';
      const service: SMMService = {
        id: serviceNumericId,
        name: raw.name || `Service #${serviceNumericId}`,
        category: raw.category || 'General Services',
        platform: plat,
        ratePer1000: calculatedRate,
        min: minQty,
        max: maxQty,
        description: cleanDesc
          ? cleanDesc
          : `Live SMM Node · Type: ${raw.type || 'Default'}${raw.refill ? ' · Auto-Refill Supported' : ''}`,
        averageTime: rawAvgTime,
        isActive: true,
        providerId: provider.id,
        originalServiceId: rawServiceId,
        originalRate: baseRate,
        refillAvailable: Boolean(raw.refill),
        cancelAvailable: Boolean(raw.cancel),
      };

      syncedList.push(service);
    }

    if (replaceAll && syncedList.length > 0) {
      this.data.services = syncedList;
    } else {
      for (const s of syncedList) {
        const idx = this.data.services.findIndex((orig) => orig.id === s.id);
        if (idx !== -1) {
          this.data.services[idx] = s;
        } else {
          this.data.services.push(s);
        }
      }
    }

    this.invalidateCatalogCache();
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Save & Sync API Provider',
      `Connected and synced ${syncedList.length} real services and live balance (${currency} ${balance}) from '${provider.name}' (${cleanUrl}).`
    );

    this.broadcastNotification(
      '🚀 Real Services & Provider Connected!',
      `Successfully loaded ${syncedList.length} real services from provider ${provider.name}. Live provider balance: ${currency} ${balance}.`,
      'service_update',
      adminUsername,
      'Real Services Active'
    );

    return {
      provider,
      balance,
      currency,
      syncedCount: syncedList.length,
      services: this.data.services,
    };
  }

  public async syncProviderServices(
    providerId: string,
    adminUsername: string
  ): Promise<{ syncedCount: number; services: SMMService[]; balance?: string; currency?: string }> {
    const existingSync = this.activeServiceSyncPromises.get(providerId);
    if (existingSync) {
      return existingSync;
    }

    const runServiceSync = async (): Promise<{
      syncedCount: number;
      services: SMMService[];
      balance?: string;
      currency?: string;
    }> => {
      const provider = this.data.providers.find((p) => p.id === providerId);
      if (!provider) throw new Error('Provider not found');

      if (!provider.apiUrl || !provider.apiKey) {
        throw new Error('Provider API URL and Key must be configured');
      }

    // Fetch real balance
    let balance = provider.cachedBalance || '0.00';
    let currency = provider.currency || 'USD';
    try {
      const balRes = await fetchProviderBalance(provider.apiUrl, provider.apiKey);
      balance = balRes.balance;
      currency = balRes.currency;
      provider.cachedBalance = balance;
      provider.currency = currency;
    } catch (balErr: any) {
      console.warn('Balance check warning during sync:', balErr.message);
    }

    // Fetch real services from the provider's API URL
    const rawServices = await fetchProviderServices(provider.apiUrl, provider.apiKey);
    const markupMultiplier = 1 + provider.marginPercent / 100;

    let count = 0;
    const syncedList: SMMService[] = [];

    for (const raw of rawServices) {
      const baseRate = typeof raw.rate === 'string' ? parseFloat(raw.rate) : Number(raw.rate) || 0;
      const minQty = typeof raw.min === 'string' ? parseInt(raw.min, 10) : Number(raw.min) || 100;
      const maxQty = typeof raw.max === 'string' ? parseInt(raw.max, 10) : Number(raw.max) || 10000;

      const calculatedRate = parseFloat((baseRate * markupMultiplier).toFixed(2));
      const rawServiceId = typeof raw.service === 'string' ? parseInt(raw.service, 10) : Number(raw.service);
      const serviceNumericId = isNaN(rawServiceId) ? Math.floor(10000 + Math.random() * 89999) : rawServiceId;

      const plat = detectPlatform(raw.category || '', raw.name || '');

      const cleanDesc = this.cleanServiceDescription(raw.description);
      const rawAvgTime = raw.average_time ? String(raw.average_time).trim() : '';
      const service: SMMService = {
        id: serviceNumericId,
        name: raw.name || `Service #${serviceNumericId}`,
        category: raw.category || 'General Services',
        platform: plat,
        ratePer1000: calculatedRate,
        min: minQty,
        max: maxQty,
        description: cleanDesc
          ? cleanDesc
          : `Live SMM Node · Type: ${raw.type || 'Default'}${raw.refill ? ' · Auto-Refill Supported' : ''}`,
        averageTime: rawAvgTime,
        isActive: true,
        providerId: provider.id,
        originalServiceId: rawServiceId,
        originalRate: baseRate,
        refillAvailable: Boolean(raw.refill),
        cancelAvailable: Boolean(raw.cancel),
      };

      const idx = this.data.services.findIndex((s) => s.id === service.id);
      if (idx !== -1) {
        this.data.services[idx] = service;
      } else {
        this.data.services.push(service);
      }
      syncedList.push(service);
      count++;
    }

    provider.lastSync = new Date().toISOString();
    provider.totalServicesSynced = count;
    this.invalidateCatalogCache();
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Sync Provider Services',
      `Fetched and synced ${count} real services from '${provider.name}' (${provider.apiUrl}) applying ${provider.marginPercent}% profit markup. Live balance: ${currency} ${balance}`
    );

      return { syncedCount: count, services: syncedList, balance, currency };
    };

    const syncPromise = runServiceSync().finally(() => {
      this.activeServiceSyncPromises.delete(providerId);
    });
    this.activeServiceSyncPromises.set(providerId, syncPromise);
    return syncPromise;
  }

  // --- LOGS & NOTIFICATIONS ---
  public logAdminActivity(
    adminUsername: string,
    action: string,
    details: string,
    tag?: 'PROMOTE' | 'DEMOTE' | 'DELETE_USER' | 'WALLET_MOD' | 'DISCOUNT_CHANGE' | 'SYSTEM' | string,
    targetUser?: string,
    ip?: string
  ): AdminActivityLog {
    const log: AdminActivityLog = {
      id: generateId('log_'),
      adminUsername,
      action,
      details,
      tag: tag || 'SYSTEM',
      targetUser,
      timestamp: new Date().toISOString(),
      ip,
    };
    this.data.activityLogs.unshift(log);
    // Keep max 200 logs
    if (this.data.activityLogs.length > 200) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 200);
    }
    this.saveStore();
    return log;
  }

  public getActivityLogs(): AdminActivityLog[] {
    return this.data.activityLogs;
  }

  public getNotifications(targetUser?: string): PushNotification[] {
    const lowerTarget = targetUser?.trim().toLowerCase();
    const list = !lowerTarget
      ? this.data.notifications.filter((n) => !n.targetUser || n.targetUser === 'all')
      : this.data.notifications.filter(
          (n) => !n.targetUser || n.targetUser === 'all' || n.targetUser.toLowerCase() === lowerTarget
        );

    return list.map((n) => ({
      ...n,
      isRead: Boolean(
        n.isRead || (lowerTarget && Array.isArray(n.readBy) && n.readBy.includes(lowerTarget))
      ),
    }));
  }

  public markNotificationsRead(username: string, notificationIds?: string[]): PushNotification[] {
    const lowerUser = username.trim().toLowerCase();
    if (!lowerUser) return this.getNotifications(username);

    const idFilter =
      Array.isArray(notificationIds) && notificationIds.length > 0
        ? new Set(notificationIds)
        : null;

    let changed = false;
    for (const notif of this.data.notifications) {
      if (idFilter && !idFilter.has(notif.id)) continue;
      const isVisible =
        !notif.targetUser ||
        notif.targetUser === 'all' ||
        notif.targetUser.toLowerCase() === lowerUser;
      if (!isVisible) continue;

      if (!Array.isArray(notif.readBy)) {
        notif.readBy = [];
      }
      if (!notif.readBy.includes(lowerUser)) {
        notif.readBy.push(lowerUser);
        changed = true;
      }
    }

    if (changed) {
      this.saveStore();
    }

    return this.getNotifications(username);
  }

  public broadcastNotification(
    title: string,
    message: string,
    category: 'promo' | 'service_update' | 'system' | 'order',
    adminUsername: string,
    badgeText?: string,
    targetUser = 'all'
  ): PushNotification {
    const notif: PushNotification = {
      id: generateId('notif_'),
      title,
      message,
      category,
      createdAt: new Date().toISOString(),
      targetUser,
      badgeText,
      readBy: [],
    };
    this.data.notifications.unshift(notif);
    this.saveStore();

    if (targetUser === 'all') {
      this.logAdminActivity(
        adminUsername,
        'Broadcast Notification',
        `Broadcasted push notification '${title}' to all users.`,
        'SYSTEM'
      );
    }

    return notif;
  }

  // --- TICKETS METHODS ---
  public getTickets(userId?: string): Ticket[] {
    if (userId) {
      return this.data.tickets.filter((t) => t.userId === userId);
    }
    return this.data.tickets;
  }

  public createTicket(
    userId: string,
    subject: string,
    category: Ticket['category'],
    message: string,
    orderId?: string
  ): Ticket {
    const user = this.getUserById(userId);
    if (!user) throw new Error('User not found');

    const ticket: Ticket = {
      id: generateId('TCK-'),
      userId: user.id,
      username: user.username,
      subject: subject.trim(),
      category,
      orderId: orderId?.trim() || undefined,
      status: 'Open',
      createdAt: new Date().toISOString(),
      replies: [
        {
          id: generateId('rep_'),
          sender: user.username,
          role: user.role,
          message: message.trim(),
          timestamp: new Date().toISOString(),
        },
      ],
    };

    this.data.tickets.unshift(ticket);
    this.saveStore();
    return ticket;
  }

  public replyTicket(
    ticketId: string,
    sender: string,
    role: 'user' | 'admin',
    message: string
  ): Ticket | null {
    const ticket = this.data.tickets.find((t) => t.id === ticketId);
    if (!ticket) return null;

    ticket.replies.push({
      id: generateId('rep_'),
      sender,
      role,
      message: message.trim(),
      timestamp: new Date().toISOString(),
    });

    ticket.status = role === 'admin' ? 'Answered' : 'Open';
    this.saveStore();
    return ticket;
  }

  // --- COMPREHENSIVE ANALYTICS & REPORTS ---
  public getAnalyticsReport(): AnalyticsReport {
    const totalRevenue = this.data.orders.reduce((sum, o) => sum + o.charge, 0);
    const totalOrders = this.data.orders.length;
    const totalUsers = this.data.users.length;
    const activeServicesCount = this.data.services.filter((s) => s.isActive).length;

    const statusDistribution: Record<OrderStatus, number> = {
      Pending: 0,
      Processing: 0,
      'In Progress': 0,
      Completed: 0,
      Partial: 0,
      Canceled: 0,
    };

    this.data.orders.forEach((o) => {
      if (statusDistribution[o.status] !== undefined) {
        statusDistribution[o.status]++;
      }
    });

    const platformSales: Record<Platform, number> = {
      instagram: 0,
      tiktok: 0,
      youtube: 0,
      facebook: 0,
      telegram: 0,
      twitter: 0,
      spotify: 0,
      twitch: 0,
      discord: 0,
      shopee: 0,
      lazada: 0,
      kick: 0,
      rumble: 0,
      other: 0,
    };

    this.data.orders.forEach((o) => {
      if (platformSales[o.platform] !== undefined) {
        platformSales[o.platform] += o.charge;
      }
    });

    // Daily revenue last 7 days
    const dailyMap: Record<string, { amount: number; ordersCount: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      dailyMap[dateStr] = { amount: 0, ordersCount: 0 };
    }

    this.data.orders.forEach((o) => {
      const dateStr = o.createdAt.split('T')[0];
      if (dailyMap[dateStr]) {
        dailyMap[dateStr].amount += o.charge;
        dailyMap[dateStr].ordersCount += 1;
      }
    });

    const dailyRevenue = Object.keys(dailyMap).map((date) => ({
      date,
      amount: parseFloat(dailyMap[date].amount.toFixed(2)),
      ordersCount: dailyMap[date].ordersCount,
    }));

    return {
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      totalOrders,
      totalUsers,
      activeServicesCount,
      statusDistribution,
      platformSales,
      dailyRevenue,
      recentAdminLogs: this.data.activityLogs.slice(0, 30),
    };
  }

  public getSiteConfig(): SiteConfig {
    if (!this.data.siteConfig) {
      this.data.siteConfig = {
        siteName: 'ChibiBoost SMM',
        siteSlogan: 'Philippines #1 Fast & Cheap SMM Panel Engine',
        currencySymbol: '₱',
        currencyCode: 'PHP',
        globalMarkupPercent: 20,
        adminDiscountRate: 25,
        minDepositAmount: 50,
        defaultSignupBalance: 0,
        maintenanceMode: false,
        autoForwardOrders: true,
        announcementText: '⚡ Super Admin Anon Config: All SMM Services updated with high speed delivery guarantees!',
        supportTelegram: 'https://t.me/chibiboost_support',
        supportEmail: 'support@chibiboost.ph',
        gcashNumber: '09918273645',
        gcashAccountName: 'SITE OWNER / CHIBIBOOST',
        mayaNumber: '09918273645',
        mayaAccountName: 'SITE OWNER / CHIBIBOOST',
        manualPaymentInstructions: 'I-send ang bayad sa GCash o Maya number ng site owner, kopyahin ang Reference Number mula sa resibo, at i-submit sa form para ma-verify at ma-credit ang balance.',
      };
      this.saveStore();
    }
    return this.data.siteConfig;
  }

  public updateSiteConfig(config: Partial<SiteConfig>, adminUsername: string): SiteConfig {
    const current = this.getSiteConfig();
    const numMarkup = config.globalMarkupPercent !== undefined ? Number(config.globalMarkupPercent) : current.globalMarkupPercent;
    const numMinDep = config.minDepositAmount !== undefined ? Number(config.minDepositAmount) : current.minDepositAmount;
    const numSignupBal = config.defaultSignupBalance !== undefined ? Number(config.defaultSignupBalance) : current.defaultSignupBalance;
    const numAdminDisc = config.adminDiscountRate !== undefined ? Number(config.adminDiscountRate) : current.adminDiscountRate;

    this.data.siteConfig = {
      ...current,
      siteName: config.siteName !== undefined ? String(config.siteName).trim() || current.siteName : current.siteName,
      siteSlogan: config.siteSlogan !== undefined ? String(config.siteSlogan).trim() : current.siteSlogan,
      currencySymbol: config.currencySymbol !== undefined ? String(config.currencySymbol).trim() || current.currencySymbol : current.currencySymbol,
      currencyCode: config.currencyCode !== undefined ? String(config.currencyCode).trim().toUpperCase() || current.currencyCode : current.currencyCode,
      globalMarkupPercent: !isNaN(numMarkup) ? Math.max(0, Math.min(500, numMarkup)) : current.globalMarkupPercent,
      minDepositAmount: !isNaN(numMinDep) ? Math.max(1, numMinDep) : current.minDepositAmount,
      defaultSignupBalance: !isNaN(numSignupBal) ? Math.max(0, numSignupBal) : current.defaultSignupBalance,
      adminDiscountRate: !isNaN(Number(numAdminDisc)) ? Math.max(0, Math.min(100, Number(numAdminDisc))) : current.adminDiscountRate,
      maintenanceMode: config.maintenanceMode !== undefined ? Boolean(config.maintenanceMode) : current.maintenanceMode,
      autoForwardOrders: config.autoForwardOrders !== undefined ? Boolean(config.autoForwardOrders) : current.autoForwardOrders,
      announcementText: config.announcementText !== undefined ? String(config.announcementText).trim() : current.announcementText,
      supportTelegram: config.supportTelegram !== undefined ? String(config.supportTelegram).trim() : current.supportTelegram,
      supportEmail: config.supportEmail !== undefined ? String(config.supportEmail).trim() : current.supportEmail,
      gcashNumber: config.gcashNumber !== undefined ? String(config.gcashNumber).trim() : current.gcashNumber,
      gcashAccountName: config.gcashAccountName !== undefined ? String(config.gcashAccountName).trim() : current.gcashAccountName,
      mayaNumber: config.mayaNumber !== undefined ? String(config.mayaNumber).trim() : current.mayaNumber,
      mayaAccountName: config.mayaAccountName !== undefined ? String(config.mayaAccountName).trim() : current.mayaAccountName,
      manualPaymentInstructions: config.manualPaymentInstructions !== undefined ? String(config.manualPaymentInstructions).trim() : current.manualPaymentInstructions,
    };
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Update Site Config',
      `Super Admin @${adminUsername} updated global platform configuration settings.`,
      'SYSTEM'
    );

    return this.data.siteConfig;
  }

  public setAdminDiscountRate(percent: number, adminUsername: string): number {
    const cleanPercent = Math.min(100, Math.max(0, Math.round((Number(percent) || 0) * 100) / 100));
    const config = this.getSiteConfig();
    config.adminDiscountRate = cleanPercent;
    this.data.siteConfig = config;

    // Apply wholesale discount to all current admin profiles
    this.data.users.forEach((u) => {
      if (u.role === 'admin') {
        u.customDiscount = cleanPercent;
      }
    });

    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      `@${adminUsername} ⚡ changed wholesale discount`,
      `Applied wholesale Admin Discount rate of ${cleanPercent}% across active admin roles.`,
      'DISCOUNT_CHANGE',
      'admin'
    );

    return cleanPercent;
  }

  public updateUserCustomDiscount(userId: string, discountPercent: number, adminUsername: string): User | null {
    const user = this.getUserById(userId);
    if (!user) return null;

    const val = Math.min(100, Math.max(0, Number(discountPercent) || 0));
    user.customDiscount = val;
    this.updateUser(user);

    this.logAdminActivity(
      adminUsername,
      `@${adminUsername} ⚡ updated discount for @${user.username}`,
      `Set custom discount rate for @${user.username} to ${val}%.`,
      'DISCOUNT_CHANGE',
      user.username
    );

    return user;
  }

  public createAdminUser(username: string, _password: string, adminUsername: string): User {
    const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
    if (cleanUsername.length < 3 || !/^[a-z0-9_.-]+$/.test(cleanUsername)) {
      throw new Error('Username must be at least 3 characters (letters, numbers, _, ., -).');
    }

    const existing = this.data.users.find((u) => u.username.toLowerCase() === cleanUsername);
    if (existing) {
      existing.role = 'admin';
      if (existing.customDiscount === undefined) {
        existing.customDiscount = this.data.siteConfig?.adminDiscountRate || 25;
      }
      this.saveStore();
      this.logAdminActivity(
        adminUsername,
        `@${adminUsername} ⚡ promoted @${existing.username}`,
        `Promoted existing member @${existing.username} to Staff Admin role.`,
        'PROMOTE',
        existing.username
      );
      return existing;
    }

    const newUser: User = {
      id: generateId('u_adm_'),
      username: cleanUsername,
      balance: 0.0,
      apiKey: generateApiKey(),
      role: 'admin',
      createdAt: new Date().toISOString(),
      customDiscount: this.data.siteConfig?.adminDiscountRate || 25,
      avatarChibi: 'kitsune',
      isBlocked: false,
      totalSpent: 0,
      totalOrders: 0,
    };
    this.data.users.push(newUser);
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      `@${adminUsername} ⚡ created staff @${newUser.username}`,
      `Registered a new Staff Admin account: @${newUser.username}`,
      'PROMOTE',
      newUser.username
    );

    return newUser;
  }

  public deleteUser(userId: string, adminUsername: string): { success: boolean; deletedUsername?: string } {
    if (adminUsername.toLowerCase() !== 'anon') {
      throw new Error('Only Super Admin @anon has permission to permanently delete user accounts.');
    }
    const idx = this.data.users.findIndex((u) => u.id === userId);
    if (idx === -1) return { success: false };

    const targetUser = this.data.users[idx];
    if (targetUser.username === 'anon') {
      throw new Error('Cannot delete Super Admin @anon.');
    }

    const deleted = this.data.users.splice(idx, 1)[0];
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      `@${adminUsername} ⚡ changed @${deleted.username}`,
      `Permanently destroyed account of @${deleted.username} containing remaining balance of ₱${deleted.balance.toFixed(2)}`,
      'DELETE_USER',
      deleted.username
    );

    return { success: true, deletedUsername: deleted.username };
  }

  public deleteService(serviceId: number, adminUsername: string): boolean {
    const initialLen = this.data.services.length;
    this.data.services = this.data.services.filter((s) => s.id !== serviceId);
    if (this.data.services.length < initialLen) {
      this.invalidateCatalogCache();
      this.saveStore();
      this.logAdminActivity(
        adminUsername,
        'Delete Service',
        `Deleted service ID #${serviceId}`,
        'SYSTEM'
      );
      return true;
    }
    return false;
  }

  public updateUserRole(userId: string, role: 'user' | 'admin', adminUsername: string): boolean {
    const user = this.data.users.find((u) => u.id === userId);
    if (user) {
      if (user.username === 'anon' && role !== 'admin') {
        throw new Error('Super Admin @anon cannot be demoted.');
      }
      user.role = role;
      if (role === 'admin') {
        user.customDiscount = this.data.siteConfig?.adminDiscountRate || 25;
      }
      this.saveStore();

      if (role === 'admin') {
        this.logAdminActivity(
          adminUsername,
          `@${adminUsername} ⚡ changed @${user.username}`,
          `Registered a new secondary Admin account: @${user.username}`,
          'PROMOTE',
          user.username
        );
      } else {
        this.logAdminActivity(
          adminUsername,
          `@${adminUsername} ⚡ changed @${user.username}`,
          `Changed role of @${user.username} to MEMBER`,
          'DEMOTE',
          user.username
        );
      }
      return true;
    }
    return false;
  }

  public bulkUpdateServicePrices(multiplier: number, adminUsername: string): number {
    let count = 0;
    this.data.services.forEach((s) => {
      s.ratePer1000 = parseFloat((s.ratePer1000 * multiplier).toFixed(2));
      count++;
    });
    this.invalidateCatalogCache();
    this.saveStore();

    this.logAdminActivity(
      adminUsername,
      'Bulk Price Update',
      `Applied ${multiplier}x price adjustment across all ${count} services.`,
      'SYSTEM'
    );

    return count;
  }

  // --- CHATWORLD & PUBLIC PROFILE METHODS ---
  private enrichChatMessage(msg: ChatMessage): ChatMessage {
    const liveUser = this.data.users.find((u) => u.id === msg.userId);
    if (!liveUser) return msg;
    const liveAvatar = liveUser.avatarChibi || '';
    const msgAvatar = msg.avatarChibi || '';
    const resolvedAvatar =
      liveAvatar && (liveAvatar !== 'neko' || !msgAvatar || msgAvatar === 'neko')
        ? liveAvatar
        : msgAvatar || 'neko';
    return {
      ...msg,
      username: liveUser.username,
      avatarChibi: resolvedAvatar,
      role: liveUser.role || msg.role,
    };
  }

  public getChatMessages(limit = 100): ChatMessage[] {
    const sorted = [...(this.data.chatMessages || [])].sort(
      (a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
    );
    return sorted.slice(-limit).map((msg) => this.enrichChatMessage(msg));
  }

  public addChatMessage(msg: ChatMessage): ChatMessage {
    if (!this.data.chatMessages) {
      this.data.chatMessages = [];
    }
    if (msg.clientTempId) {
      const existing = this.data.chatMessages.find(
        (m) => m.clientTempId === msg.clientTempId && m.userId === msg.userId
      );
      if (existing) {
        return this.enrichChatMessage(existing);
      }
    }
    const existingById = this.data.chatMessages.find((m) => m.id === msg.id);
    if (existingById) return this.enrichChatMessage(existingById);

    this.data.chatMessages.push(msg);
    this.data.chatMessages.sort(
      (a, b) => (Date.parse(a.createdAt || '') || 0) - (Date.parse(b.createdAt || '') || 0)
    );
    if (this.data.chatMessages.length > 150) {
      this.data.chatMessages = this.data.chatMessages.slice(-150);
    }
    this.saveStore();

    // Persist chat message immediately to Firestore so other instances receive it right away
    const db = getFirestoreDb();
    if (db && !this.isQuotaCoolingDown()) {
      setDoc(doc(db, 'chatMessages', msg.id), cleanUndefined(msg))
        .then(() => {
          this.syncedCache.set(`chatMessages_${msg.id}`, JSON.stringify(msg));
        })
        .catch(() => {
          // fallback covered by debounced sync
        });
    }
    return this.enrichChatMessage(msg);
  }

  public deleteChatMessage(id: string, actorUser: User): { deleted: boolean; error?: string } {
    if (!this.data.chatMessages) return { deleted: false, error: 'Message not found' };
    const idx = this.data.chatMessages.findIndex((m) => m.id === id);
    if (idx === -1) return { deleted: false, error: 'Message not found' };

    const target = this.data.chatMessages[idx];
    const isSuperAdmin = ['anon', 'owner'].includes(actorUser.username.toLowerCase());
    if (target.userId !== actorUser.id && actorUser.role !== 'admin' && !isSuperAdmin) {
      return { deleted: false, error: 'You can only delete your own messages' };
    }

    this.data.chatMessages.splice(idx, 1);
    this.syncedCache.delete(`chatMessages_${id}`);
    this.saveStore();

    const db = getFirestoreDb();
    if (db && !this.isQuotaCoolingDown()) {
      deleteDoc(doc(db, 'chatMessages', id)).catch(() => {
        // ignore; local deletion already committed
      });
    }
    return { deleted: true };
  }

  public getPublicUserProfile(identifier: string): PublicUserProfile | null {
    const clean = (identifier || '').trim().toLowerCase().replace(/^@/, '');
    if (!clean) return null;
    const found = this.data.users.find(
      (u) => u.id.toLowerCase() === clean || u.username.toLowerCase() === clean
    );
    if (!found) return null;
    return {
      id: found.id,
      username: found.username,
      avatarChibi: found.avatarChibi || 'neko',
      role: found.role,
      createdAt: found.createdAt,
      totalOrders: found.totalOrders || 0,
    };
  }
}

export const chibiStore = new ChibiStore();

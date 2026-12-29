export type Role = 'user' | 'admin';

export type Platform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'telegram'
  | 'twitter'
  | 'spotify'
  | 'twitch'
  | 'discord'
  | 'shopee'
  | 'lazada'
  | 'kick'
  | 'rumble'
  | 'other';

export type OrderStatus =
  | 'Pending'
  | 'Processing'
  | 'In Progress'
  | 'Completed'
  | 'Partial'
  | 'Canceled';

export interface User {
  id: string;
  username: string;
  balance: number;
  apiKey: string;
  role: Role;
  createdAt: string;
  customDiscount: number; // e.g. 5 means 5% off
  avatarChibi: string; // e.g. 'neko' | 'sakura' | 'mecha' | 'dragon' | 'idol'
  isBlocked: boolean;
  totalSpent: number;
  totalOrders: number;
  lastActive?: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface PlatformRateSummary {
  platform: Platform;
  label: string;
  totalServices: number;
  cheapestRate: number;
  avgMinutes: number | null;
  topServices: {
    id: number;
    name: string;
    category: string;
    ratePer1000: number;
    avgCompletionMinutes?: number;
    avgCompletionText?: string;
    estimatedMinutes?: number;
    isRecommended?: boolean;
    isCheapest?: boolean;
    isFastest?: boolean;
    refillAvailable?: boolean;
  }[];
}

export interface ServiceInsights {
  globalAvgMinutes: number | null;
  globalAvgSampleCount: number;
  recommendedIds: number[];
  cheapestIds: number[];
  fastestIds: number[];
  platformRates: PlatformRateSummary[];
}

export interface SMMService {
  id: number;
  name: string;
  category: string;
  platform: Platform;
  ratePer1000: number; // in PHP
  min: number;
  max: number;
  description: string;
  averageTime: string;
  isActive: boolean;
  providerId?: string; // stored internally in DB, hidden from members
  originalServiceId?: number | string; // original provider service id
  originalRate?: number; // stored internally in DB, hidden from members
  refillAvailable: boolean;
  cancelAvailable: boolean;
  avgCompletionMinutes?: number;
  avgCompletionText?: string;
  completedSamples?: number;
  totalOrdersCount?: number;
  successRate?: number;
  isRecommended?: boolean;
  recommendReason?: string;
  isCheapest?: boolean;
  isFastest?: boolean;
  estimatedMinutes?: number;
  avgSource?: 'telemetry' | 'provider_api' | 'api_specs' | 'manual' | 'pending';
  specSpeedLabel?: string;
  avgBenchmarkQty?: number;
}

export interface SMMOrder {
  id: string;
  userId: string;
  username: string;
  serviceId: number;
  serviceName: string;
  platform: Platform;
  link: string;
  quantity: number;
  charge: number;
  startCount: number;
  remains: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  processingSeconds?: number;
  completionMinutes?: number;
  estimatedMinutes?: number;
  providerError?: string;
  refundedAmount?: number;
  statusHistory?: OrderTimelineEntry[];
  mode: 'single' | 'mass' | 'api';
  providerOrderId?: string;
  providerId?: string;
  refillRequested?: boolean;
}

export interface PaymentDeposit {
  id: string;
  userId: string;
  username: string;
  amount: number;
  bonusAmount: number;
  method: 'gcash' | 'paymaya' | 'crypto' | 'paypal' | 'bank';
  referenceNo: string;
  status: 'Completed' | 'Pending' | 'Failed' | 'Rejected';
  createdAt: string;
  receiptNumber: string;
  submittedBy?: string;
}

export type Deposit = PaymentDeposit;

export interface SavedApiEndpoint {
  id: string;
  name: string;
  apiUrl: string;
  url?: string;
  apiKey?: string;
  key?: string;
  addedAt: string;
}

export interface ApiProvider {
  id: string;
  name: string;
  apiUrl: string;
  apiKey: string;
  status: 'active' | 'inactive';
  lastSync?: string;
  totalServicesSynced?: number;
  marginPercent: number; // default e.g. 25% markup
  cachedBalance?: string;
  currency?: string;
}

export interface AdminActivityLog {
  id: string;
  adminUsername: string;
  action: string;
  details: string;
  timestamp: string;
  tag?: 'PROMOTE' | 'DEMOTE' | 'DELETE_USER' | 'WALLET_MOD' | 'DISCOUNT_CHANGE' | 'SYSTEM' | string;
  targetUser?: string;
  ip?: string;
}

export interface PushNotification {
  id: string;
  title: string;
  message: string;
  category: 'promo' | 'service_update' | 'system' | 'order';
  createdAt: string;
  isRead?: boolean;
  readBy?: string[];
  targetUser?: string; // 'all' or username
  badgeText?: string;
}

export interface TicketReply {
  id: string;
  sender: string;
  role: Role;
  message: string;
  timestamp: string;
}

export interface Ticket {
  id: string;
  userId: string;
  username: string;
  subject: string;
  category: 'Order Issue' | 'Refill Request' | 'Payment / Deposit' | 'API Question' | 'Other';
  orderId?: string;
  status: 'Open' | 'Answered' | 'Closed';
  createdAt: string;
  replies: TicketReply[];
}

export interface SiteConfig {
  siteName: string;
  siteSlogan: string;
  currencySymbol: string;
  currencyCode: string;
  globalMarkupPercent: number;
  adminDiscountRate?: number; // wholesale discount % for admin role
  minDepositAmount: number;
  defaultSignupBalance: number;
  maintenanceMode: boolean;
  autoForwardOrders: boolean;
  announcementText: string;
  supportTelegram: string;
  supportEmail: string;
  // Manual Cash-In (GCash / Maya) Settings
  gcashNumber?: string;
  gcashAccountName?: string;
  mayaNumber?: string;
  mayaAccountName?: string;
  manualPaymentInstructions?: string;
}

export interface AnalyticsReport {
  totalRevenue: number;
  totalOrders: number;
  totalUsers: number;
  activeServicesCount: number;
  statusDistribution: Record<OrderStatus, number>;
  platformSales: Record<Platform, number>;
  dailyRevenue: { date: string; amount: number; ordersCount: number }[];
  recentAdminLogs: AdminActivityLog[];
}

export type ThemeMode = 'dark' | 'light' | 'pink' | 'cyber';

export interface ThemeConfig {
  mode: ThemeMode;
}

export interface ChatMessage {
  id: string;
  clientTempId?: string;
  userId: string;
  username: string;
  avatarChibi: string;
  role: Role;
  text: string;
  mediaUrl?: string;
  createdAt: string;
  replyToId?: string;
  replyToUsername?: string;
  replyToPreview?: string;
}

export interface PublicUserProfile {
  id: string;
  username: string;
  avatarChibi: string;
  role: Role;
  createdAt: string;
  totalOrders: number;
  isOnline?: boolean;
}


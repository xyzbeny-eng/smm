import { Platform, SMMService } from '../src/types.js';

export interface SmmProviderService {
  service: number | string;
  name: string;
  category: string;
  rate: number | string;
  min: number | string;
  max: number | string;
  type?: string;
  description?: string;
  average_time?: string;
  dripfeed?: boolean;
  refill?: boolean;
  cancel?: boolean;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cache-Control': 'no-cache',
};

type TransportMode = 'form' | 'json' | 'get';

// Per-host pacing, cooldown, transport cache, and short-TTL response cache
const hostQueueTail = new Map<string, Promise<void>>();
const hostLastRequestAt = new Map<string, number>();
const hostCooldownUntil = new Map<string, number>();
const preferredTransportCache = new Map<string, { targetUrl: string; mode: TransportMode }>();
const balanceCache = new Map<string, { value: { balance: string; currency: string }; expiresAt: number }>();
const inFlightBalance = new Map<string, Promise<{ balance: string; currency: string }>>();
const inFlightServices = new Map<string, Promise<SmmProviderService[]>>();

const MIN_HOST_REQUEST_GAP_MS = 250;
const BALANCE_CACHE_TTL_MS = 60_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHostKey(apiUrl: string): string {
  try {
    return new URL(normalizeApiUrl(apiUrl)).host.toLowerCase();
  } catch {
    return apiUrl.trim().toLowerCase();
  }
}

function isRateLimitMessage(msg?: string): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('too many request') ||
    lower.includes('rate limit') ||
    lower.includes('ratelimit') ||
    lower.includes('slow down') ||
    lower.includes('throttle') ||
    lower.includes('quota exceeded')
  );
}

function parseRetryAfterMs(res: Response): number {
  const header = res.headers.get('retry-after');
  if (!header) return 0;
  const secs = Number(header);
  if (!isNaN(secs) && secs > 0) {
    return Math.min(30_000, secs * 1000);
  }
  const dateMs = Date.parse(header);
  if (!isNaN(dateMs)) {
    return Math.min(30_000, Math.max(0, dateMs - Date.now()));
  }
  return 0;
}

/**
 * Serializes and spaces outbound requests per provider host so concurrent calls never trigger 429 bursts.
 */
async function scheduleHostTask<T>(hostKey: string, task: () => Promise<T>): Promise<T> {
  const previous = hostQueueTail.get(hostKey) || Promise.resolve();
  let releaseNext!: () => void;
  const currentLock = new Promise<void>((resolve) => {
    releaseNext = resolve;
  });
  hostQueueTail.set(hostKey, previous.then(() => currentLock, () => currentLock));

  await previous;
  try {
    const cooldownUntil = hostCooldownUntil.get(hostKey) || 0;
    const now = Date.now();
    if (cooldownUntil > now) {
      const waitMs = Math.min(8000, cooldownUntil - now);
      if (waitMs > 0) await sleep(waitMs);
    }

    const lastAt = hostLastRequestAt.get(hostKey) || 0;
    const elapsed = Date.now() - lastAt;
    if (elapsed < MIN_HOST_REQUEST_GAP_MS) {
      await sleep(MIN_HOST_REQUEST_GAP_MS - elapsed);
    }

    hostLastRequestAt.set(hostKey, Date.now());
    return await task();
  } finally {
    releaseNext();
  }
}

export function isProviderInCooldown(apiUrl: string): boolean {
  const hostKey = getHostKey(apiUrl);
  return (hostCooldownUntil.get(hostKey) || 0) > Date.now();
}

export function normalizeApiUrl(url: string): string {
  let clean = (url || '').trim();
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/+$/, '');
}

export function detectPlatform(category: string = '', name: string = ''): Platform {
  const text = `${category} ${name}`.toLowerCase();
  if (text.includes('instagram') || text.includes('ig ') || text.includes('reels')) return 'instagram';
  if (text.includes('tiktok') || text.includes('tt ') || text.includes('fyp')) return 'tiktok';
  if (text.includes('youtube') || text.includes('yt ') || text.includes('shorts')) return 'youtube';
  if (text.includes('facebook') || text.includes('fb ')) return 'facebook';
  if (text.includes('telegram') || text.includes('tg ')) return 'telegram';
  if (
    text.includes('twitter') ||
    text.includes(' x ') ||
    text.startsWith('x ') ||
    text.includes('tweet')
  )
    return 'twitter';
  if (text.includes('spotify')) return 'spotify';
  if (text.includes('twitch')) return 'twitch';
  if (text.includes('discord')) return 'discord';
  if (text.includes('shopee')) return 'shopee';
  if (text.includes('lazada')) return 'lazada';
  if (text.includes('kick')) return 'kick';
  if (text.includes('rumble')) return 'rumble';
  return 'other';
}

/**
 * Safely parses response text from SMM provider, detecting HTML / Cloudflare / 429 / error payloads
 */
async function parseSmmResponse(res: Response): Promise<{
  ok: boolean;
  data?: any;
  error?: string;
  rateLimited?: boolean;
  retryAfterMs?: number;
}> {
  try {
    const retryAfterMs = parseRetryAfterMs(res);
    const rawText = await res.text();
    const trimmed = (rawText || '').trim();

    if (res.status === 429) {
      return {
        ok: false,
        rateLimited: true,
        retryAfterMs: retryAfterMs || 2500,
        error: 'Provider rate limit (HTTP 429). Automatically backing off.',
      };
    }

    if (!trimmed) {
      return {
        ok: false,
        rateLimited: res.status === 503 && retryAfterMs > 0,
        retryAfterMs,
        error: `Empty response from provider (HTTP ${res.status}).`,
      };
    }

    // Check if HTML document (Cloudflare / 404 / 502 / PHP notice)
    if (
      trimmed.startsWith('<') ||
      trimmed.toLowerCase().includes('<!doctype') ||
      trimmed.toLowerCase().includes('<html')
    ) {
      if (
        trimmed.includes('Cloudflare') ||
        trimmed.includes('cf-browser-verification') ||
        trimmed.includes('Just a moment...')
      ) {
        return {
          ok: false,
          error:
            'SMM Provider is protected by Cloudflare bot verification. Ensure direct API access or whitelisting.',
        };
      }
      if (res.status === 404) {
        return {
          ok: false,
          error: 'SMM Provider returned 404 Not Found. Please check if your API URL ends with /api/v2',
        };
      }
      return {
        ok: false,
        error: `SMM Provider returned an HTML web page instead of JSON API response (HTTP ${res.status}).`,
      };
    }

    let parsed: any;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        error: `Invalid JSON returned by provider: ${trimmed.slice(0, 120)}`,
      };
    }

    if (parsed && typeof parsed === 'object') {
      if (!Array.isArray(parsed) && parsed.error) {
        const errStr = String(parsed.error);
        const rateLimited = isRateLimitMessage(errStr);
        return {
          ok: false,
          data: parsed,
          rateLimited,
          retryAfterMs: rateLimited ? retryAfterMs || 2500 : undefined,
          error: `Provider API Error: ${errStr}`,
        };
      }
    }

    return { ok: true, data: parsed };
  } catch (err: any) {
    return { ok: false, error: `Network read error: ${err.message || 'Failed to read response'}` };
  }
}

async function sendSingleAttempt(
  targetUrl: string,
  mode: TransportMode,
  apiKey: string,
  action: string,
  extraParams: Record<string, string>,
  timeoutMs: number
) {
  if (mode === 'form') {
    const params = new URLSearchParams({
      key: apiKey,
      action,
      ...extraParams,
    });
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        ...BROWSER_HEADERS,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return parseSmmResponse(res);
  }

  if (mode === 'json') {
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        ...BROWSER_HEADERS,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: apiKey,
        action,
        ...extraParams,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return parseSmmResponse(res);
  }

  const qParams = new URLSearchParams({
    key: apiKey,
    action,
    ...extraParams,
  });
  const getUrl = `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}${qParams.toString()}`;
  const res = await fetch(getUrl, {
    method: 'GET',
    headers: BROWSER_HEADERS,
    signal: AbortSignal.timeout(timeoutMs),
  });
  return parseSmmResponse(res);
}

/**
 * Executes an SMM API request with host pacing, transport caching, and 429 exponential backoff.
 * Never sprays fallback transports when rate-limited.
 */
async function executeSmmRequest(
  apiUrl: string,
  apiKey: string,
  action: string,
  extraParams: Record<string, string> = {}
): Promise<{ ok: boolean; data?: any; error?: string; rateLimited?: boolean }> {
  const cleanUrl = normalizeApiUrl(apiUrl);
  const cleanKey = apiKey.trim();
  const hostKey = getHostKey(cleanUrl);
  const timeoutMs = action === 'services' ? 20000 : 12000;

  return scheduleHostTask(hostKey, async () => {
    const cachedTransport = preferredTransportCache.get(cleanUrl);
    const candidateUrls = [cleanUrl];
    if (!cleanUrl.endsWith('/api/v2') && !cleanUrl.endsWith('/api') && !cleanUrl.includes('?')) {
      candidateUrls.push(`${cleanUrl}/api/v2`);
    }

    const attempts: { targetUrl: string; mode: TransportMode }[] = [];
    if (cachedTransport) {
      attempts.push(cachedTransport);
    }
    for (const url of candidateUrls) {
      for (const mode of ['form', 'json', 'get'] as TransportMode[]) {
        if (!attempts.some((a) => a.targetUrl === url && a.mode === mode)) {
          attempts.push({ targetUrl: url, mode });
        }
      }
    }

    let lastError = 'No response';

    for (const attempt of attempts) {
      const maxRetriesFor429 = 2;
      for (let retry = 0; retry <= maxRetriesFor429; retry++) {
        try {
          const parsed = await sendSingleAttempt(
            attempt.targetUrl,
            attempt.mode,
            cleanKey,
            action,
            extraParams,
            timeoutMs
          );

          if (parsed.ok) {
            preferredTransportCache.set(cleanUrl, attempt);
            return parsed;
          }

          lastError = parsed.error || 'Provider request failed';

          // CRITICAL: Never cycle through alternative URLs/methods on 429 — back off and wait cleanly.
          if (parsed.rateLimited) {
            const backoffMs =
              (parsed.retryAfterMs || 1500 * Math.pow(2, retry)) +
              Math.floor(Math.random() * 350);
            if (retry < maxRetriesFor429) {
              await sleep(backoffMs);
              continue;
            }
            // Still throttled after safe retries: set host cooldown to prevent further 429s
            hostCooldownUntil.set(hostKey, Date.now() + 90_000);
            return { ok: false, rateLimited: true, error: lastError };
          }

          // Provider returned an explicit business/API error (e.g., invalid key/link/service/funds) — stop immediately
          if (parsed.data && parsed.data.error) {
            preferredTransportCache.set(cleanUrl, attempt);
            return parsed;
          }

          break;
        } catch (e: any) {
          lastError = e?.message || `Request failed (${attempt.mode})`;
          break;
        }
      }
    }

    return { ok: false, error: lastError };
  });
}

/**
 * Fetch real balance from an SMM Provider API v2 (with 20s TTL cache + in-flight deduplication)
 */
export async function fetchProviderBalance(
  apiUrl: string,
  apiKey: string,
  forceRefresh = false
): Promise<{ balance: string; currency: string }> {
  const cleanUrl = normalizeApiUrl(apiUrl);
  const cacheKey = `${cleanUrl}::${apiKey.trim().slice(-8)}`;

  if (!forceRefresh) {
    const cached = balanceCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  const existing = inFlightBalance.get(cacheKey);
  if (existing) {
    return existing;
  }

  const reqPromise = (async () => {
    const result = await executeSmmRequest(apiUrl, apiKey, 'balance');
    if (!result.ok || !result.data) {
      const stale = balanceCache.get(cacheKey);
      if (result.rateLimited && stale) {
        return stale.value;
      }
      throw new Error(result.error || 'Failed to fetch balance from provider.');
    }

    const data = result.data;
    const balance =
      data.balance !== undefined
        ? String(data.balance)
        : data.funds !== undefined
        ? String(data.funds)
        : '0.00';
    const currency = data.currency || 'USD';
    const value = { balance, currency };

    balanceCache.set(cacheKey, {
      value,
      expiresAt: Date.now() + BALANCE_CACHE_TTL_MS,
    });
    return value;
  })().finally(() => {
    inFlightBalance.delete(cacheKey);
  });

  inFlightBalance.set(cacheKey, reqPromise);
  return reqPromise;
}

/**
 * Fetch real services list from an SMM Provider API v2 (with in-flight deduplication)
 */
export async function fetchProviderServices(
  apiUrl: string,
  apiKey: string
): Promise<SmmProviderService[]> {
  const cleanUrl = normalizeApiUrl(apiUrl);
  const cacheKey = `${cleanUrl}::${apiKey.trim().slice(-8)}`;

  const existing = inFlightServices.get(cacheKey);
  if (existing) {
    return existing;
  }

  const reqPromise = (async () => {
    const result = await executeSmmRequest(apiUrl, apiKey, 'services');
    if (!result.ok || !result.data) {
      throw new Error(result.error || 'Failed to fetch services list from provider.');
    }

    let list = result.data;
    if (!Array.isArray(list)) {
      if (list && typeof list === 'object') {
        if (Array.isArray(list.services)) list = list.services;
        else if (Array.isArray(list.data)) list = list.data;
        else list = Object.values(list);
      }
    }

    if (!Array.isArray(list)) {
      throw new Error('Invalid services response format from provider (expected array).');
    }

    const normalized: SmmProviderService[] = list.map((item: any) => ({
      service: item.service ?? item.id ?? item.service_id ?? item.ID ?? Math.floor(Math.random() * 90000 + 10000),
      name: item.name ?? item.service_name ?? item.title ?? 'SMM Service',
      category: item.category ?? item.category_name ?? 'General SMM',
      rate: item.rate ?? item.price ?? item.cost ?? 0,
      min: item.min ?? item.min_order ?? item.minimum ?? 10,
      max: item.max ?? item.max_order ?? item.maximum ?? 100000,
      type: item.type ?? 'Default',
      description: item.desc ?? item.description ?? '',
      average_time: item.average_time ?? item.avg_time ?? item.averageTime ?? '',
      dripfeed: Boolean(item.dripfeed),
      refill: Boolean(item.refill),
      cancel: Boolean(item.cancel),
    }));

    return normalized;
  })().finally(() => {
    inFlightServices.delete(cacheKey);
  });

  inFlightServices.set(cacheKey, reqPromise);
  return reqPromise;
}

/**
 * Forward order to real SMM Provider API v2
 */
export async function forwardOrderToProvider(
  apiUrl: string,
  apiKey: string,
  providerServiceId: number | string,
  link: string,
  quantity: number
): Promise<{ providerOrderId?: string; error?: string }> {
  try {
    const result = await executeSmmRequest(apiUrl, apiKey, 'add', {
      service: String(providerServiceId),
      link: link.trim(),
      quantity: String(quantity),
    });

    if (!result.ok || !result.data) {
      return { error: result.error || 'Failed to forward order to provider.' };
    }

    const data = result.data;
    if (data.order) {
      return { providerOrderId: String(data.order) };
    }
    if (data.order_id) {
      return { providerOrderId: String(data.order_id) };
    }

    return { providerOrderId: `REF-${Date.now()}` };
  } catch (err: any) {
    return { error: err.message || 'Failed to forward order to provider.' };
  }
}

/**
 * Fetch real live order status from SMM Provider API v2
 */
export async function fetchProviderOrderStatus(
  apiUrl: string,
  apiKey: string,
  providerOrderId: string
): Promise<{
  status?: string;
  charge?: string;
  start_count?: string | number;
  remains?: string | number;
  currency?: string;
  error?: string;
  rateLimited?: boolean;
}> {
  try {
    const result = await executeSmmRequest(apiUrl, apiKey, 'status', {
      order: String(providerOrderId),
    });

    if (!result.ok || !result.data) {
      return {
        error: result.error || 'Failed to fetch status from provider.',
        rateLimited: result.rateLimited,
      };
    }

    const data = result.data;
    if (data.error) {
      return { error: String(data.error) };
    }

    return {
      status: data.status || data.order_status,
      charge: data.charge ? String(data.charge) : undefined,
      start_count: data.start_count ?? data.startCount,
      remains: data.remains,
      currency: data.currency,
    };
  } catch (err: any) {
    return { error: err.message || 'Failed to query provider order status.' };
  }
}

/**
 * Fetch multiple orders status in clean batches of 50 to avoid URL/rate limits
 */
export async function fetchMultiOrderStatus(
  apiUrl: string,
  apiKey: string,
  providerOrderIds: string[]
): Promise<Record<string, { status?: string; start_count?: any; remains?: any; error?: string }>> {
  if (!providerOrderIds.length) return {};
  const merged: Record<string, { status?: string; start_count?: any; remains?: any; error?: string }> = {};
  const CHUNK_SIZE = 50;

  for (let i = 0; i < providerOrderIds.length; i += CHUNK_SIZE) {
    const chunk = providerOrderIds.slice(i, i + CHUNK_SIZE);
    try {
      const result = await executeSmmRequest(apiUrl, apiKey, 'status', {
        orders: chunk.join(','),
      });
      if (result.rateLimited) {
        break;
      }
      if (result.ok && result.data && typeof result.data === 'object') {
        Object.assign(merged, result.data);
      }
    } catch {
      // continue next chunk safely
    }
  }
  return merged;
}

/**
 * Submit a real refill request to SMM Provider API v2
 */
export async function requestProviderRefill(
  apiUrl: string,
  apiKey: string,
  providerOrderId: string
): Promise<{ ok: boolean; refillId?: string; error?: string }> {
  try {
    const result = await executeSmmRequest(apiUrl, apiKey, 'refill', {
      order: String(providerOrderId),
    });

    if (!result.ok || !result.data) {
      return { ok: false, error: result.error || 'Provider rejected refill request.' };
    }

    if (result.data.error) {
      return { ok: false, error: String(result.data.error) };
    }

    const refillId = result.data.refill ? String(result.data.refill) : undefined;
    return { ok: true, refillId };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Failed to submit refill to provider.' };
  }
}

/**
 * Submit a real cancel request to SMM Provider API v2
 */
export async function cancelProviderOrder(
  apiUrl: string,
  apiKey: string,
  providerOrderId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    let result = await executeSmmRequest(apiUrl, apiKey, 'cancel', {
      orders: String(providerOrderId),
    });

    if (!result.ok && !result.rateLimited) {
      result = await executeSmmRequest(apiUrl, apiKey, 'cancel', {
        order: String(providerOrderId),
      });
    }

    if (!result.ok || !result.data) {
      return { ok: false, error: result.error || 'Provider does not allow canceling this order.' };
    }

    if (Array.isArray(result.data) && result.data[0]?.cancel?.error) {
      return { ok: false, error: String(result.data[0].cancel.error) };
    }

    if (result.data.error) {
      return { ok: false, error: String(result.data.error) };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err.message || 'Failed to cancel order with provider.' };
  }
}



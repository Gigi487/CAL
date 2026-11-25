import NetInfo from '@react-native-community/netinfo';
import { AppError } from '@/utils/errors';

export async function isOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    return true;
  }
}

export interface FetchOptions extends RequestInit {
  timeoutMs?: number;
  /** External signal (e.g. screen unmounted) combined with the timeout. */
  signal?: AbortSignal;
  /** Return HTTP error responses instead of mapping them, so the caller can read the body. */
  rawErrors?: boolean;
}

/**
 * fetch with timeout, offline detection and HTTP errors mapped to AppError codes.
 * Response bodies of failed requests are kept out of user-facing messages.
 */
export async function fetchWithTimeout(url: string, options: FetchOptions = {}): Promise<Response> {
  const { timeoutMs = 20000, signal, rawErrors = false, ...init } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (rawErrors) return res;
    if (res.status === 401 || res.status === 403) throw new AppError('provider_auth', `HTTP ${res.status}`);
    if (res.status === 429) throw new AppError('rate_limited', 'HTTP 429');
    if (res.status >= 500) throw new AppError('provider_unavailable', `HTTP ${res.status}`);
    return res;
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (controller.signal.aborted) {
      throw new AppError(signal?.aborted ? 'unknown' : 'timeout', 'Request aborted', { cause: e });
    }
    const online = await isOnline();
    throw new AppError(online ? 'provider_unavailable' : 'offline', String(e), { cause: e });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Retries retryable failures with exponential backoff and jitter. */
export async function withRetry<T>(fn: (attempt: number) => Promise<T>, attempts = 3, baseDelayMs = 600): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn(i);
    } catch (e) {
      last = e;
      const retryable = e instanceof AppError ? e.retryable && e.code !== 'offline' : false;
      if (!retryable || i === attempts - 1) break;
      const delay = baseDelayMs * 2 ** i + Math.random() * 250;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw last;
}

/** Token bucket per host, so bursts (search-as-you-type) never exceed an API's limits. */
export class RateLimiter {
  private tokens: number;
  private last = Date.now();
  private queue: (() => void)[] = [];

  constructor(
    private readonly capacity: number,
    private readonly refillPerMinute: number,
  ) {
    this.tokens = capacity;
  }

  private refill() {
    const now = Date.now();
    const add = ((now - this.last) / 60000) * this.refillPerMinute;
    this.tokens = Math.min(this.capacity, this.tokens + add);
    this.last = now;
  }

  async take(): Promise<void> {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }
    const waitMs = ((1 - this.tokens) / this.refillPerMinute) * 60000;
    if (waitMs > 15000) throw new AppError('rate_limited', 'Local rate limit');
    await new Promise<void>((resolve) => {
      this.queue.push(resolve);
      setTimeout(() => {
        this.queue = this.queue.filter((r) => r !== resolve);
        this.refill();
        this.tokens = Math.max(0, this.tokens - 1);
        resolve();
      }, waitMs);
    });
  }
}

// Bounded Network Stream, Timeout, URL Safety & Free AI Quota Guard (v6.2.0)
// Inspired by OpenMAIC's bounded-download.ts, fetch-with-timeout.ts, urlSafety.ts & quota.ts.

export const AI_QUOTA_STORAGE_KEY = 'bharatgst_ai_daily_quota_v1';
export const DEFAULT_DAILY_AI_CALL_LIMIT = 150;
export const DEFAULT_MAX_RESPONSE_BYTES = 12 * 1024 * 1024; // 12 MB ceiling

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export class DownloadSizeLimitError extends Error {
  constructor(maxBytes) {
    super(`Response exceeded safe download limit of ${maxBytes} bytes.`);
    this.name = 'DownloadSizeLimitError';
    this.maxBytes = maxBytes;
  }
}

export class DownloadByteBudget {
  constructor(maxBytes = DEFAULT_MAX_RESPONSE_BYTES) {
    this.maxBytes = Math.max(1024, Number(maxBytes) || DEFAULT_MAX_RESPONSE_BYTES);
    this.usedBytes = 0;
  }

  consume(byteCount = 0) {
    const add = Math.max(0, Number(byteCount) || 0);
    if (this.usedBytes + add > this.maxBytes) {
      throw new DownloadSizeLimitError(this.maxBytes);
    }
    this.usedBytes += add;
    return this.remaining();
  }

  remaining() {
    return Math.max(0, this.maxBytes - this.usedBytes);
  }
}

/**
 * `fetch` wrapper with automatic AbortController timeout cleanup.
 */
export function isAllowedRequestUrl(rawUrl, baseUrl = globalThis.location?.origin || 'https://localhost') {
  const raw = String(rawUrl || '').trim();
  if (!raw || raw.startsWith('//')) return false;
  try {
    const parsed = new URL(raw, baseUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function fetchWithTimeout(url, init = {}, timeoutMs = 20_000, fetchImpl = globalThis.fetch) {
  if (!isAllowedRequestUrl(url)) throw new TypeError('Request URL must use HTTP or HTTPS.');
  if (typeof fetchImpl !== 'function') throw new TypeError('Fetch is unavailable in this environment.');
  const controller = new AbortController();
  const ms = Math.max(500, Number(timeoutMs) || 20_000);
  const externalSignal = init?.signal;
  const relayAbort = () => controller.abort(externalSignal?.reason || new Error('Request aborted'));
  if (externalSignal?.aborted) relayAbort();
  else externalSignal?.addEventListener?.('abort', relayAbort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${ms}ms`)), ms);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener?.('abort', relayAbort);
  }
}

/**
 * Reads a Response body safely within a strict byte budget.
 */
export async function readResponseTextBounded(response, maxBytes = DEFAULT_MAX_RESPONSE_BYTES) {
  const budget = new DownloadByteBudget(maxBytes);
  const contentLength = Number(response?.headers?.get?.('content-length') || 0);
  if (contentLength > 0 && contentLength > budget.maxBytes) {
    try { await response?.body?.cancel?.(); } catch { /* ignore */ }
    throw new DownloadSizeLimitError(budget.maxBytes);
  }
  if (!response?.body || typeof response.body.getReader !== 'function') {
    const txt = await response.text();
    budget.consume(new TextEncoder().encode(txt).byteLength);
    return txt;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parts = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        try {
          budget.consume(value.byteLength);
        } catch (error) {
          await reader.cancel().catch(() => {});
          throw error;
        }
        parts.push(decoder.decode(value, { stream: true }));
      }
    }
    parts.push(decoder.decode());
    return parts.join('');
  } finally {
    reader.releaseLock?.();
  }
}

export async function fetchJsonBounded(url, init = {}, {
  timeoutMs = 20_000,
  maxBytes = DEFAULT_MAX_RESPONSE_BYTES,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!isAllowedRequestUrl(url)) throw new TypeError('Request URL must use HTTP or HTTPS.');
  if (typeof fetchImpl !== 'function') throw new TypeError('Fetch is unavailable in this environment.');
  const controller = new AbortController();
  const ms = Math.max(500, Number(timeoutMs) || 20_000);
  const externalSignal = init?.signal;
  const relayAbort = () => controller.abort(externalSignal?.reason || new Error('Request aborted'));
  if (externalSignal?.aborted) relayAbort();
  else externalSignal?.addEventListener?.('abort', relayAbort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${ms}ms`)), ms);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal });
    const text = await readResponseTextBounded(response, maxBytes);
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { throw new Error('Server returned invalid JSON.'); }
    return { response, data };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener?.('abort', relayAbort);
  }
}

function todayKey(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getAiDailyQuotaStatus(now = new Date()) {
  const day = todayKey(now);
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(AI_QUOTA_STORAGE_KEY) || 'null');
    const limit = Math.max(10, Number(raw?.limit) || DEFAULT_DAILY_AI_CALL_LIMIT);
    const used = raw?.day === day ? Math.max(0, Number(raw?.used) || 0) : 0;
    const tokens = raw?.day === day ? Math.max(0, Number(raw?.tokens) || 0) : 0;
    return {
      day,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      tokens,
      exhausted: used >= limit,
    };
  } catch {
    return {
      day,
      used: 0,
      limit: DEFAULT_DAILY_AI_CALL_LIMIT,
      remaining: DEFAULT_DAILY_AI_CALL_LIMIT,
      tokens: 0,
      exhausted: false,
    };
  }
}

export function setAiDailyQuotaLimit(limit = DEFAULT_DAILY_AI_CALL_LIMIT, now = new Date()) {
  const cur = getAiDailyQuotaStatus(now);
  const cleanLimit = Math.min(5000, Math.max(10, Number(limit) || DEFAULT_DAILY_AI_CALL_LIMIT));
  const next = { day: cur.day, used: cur.used, tokens: cur.tokens, limit: cleanLimit };
  try {
    globalThis.localStorage?.setItem(AI_QUOTA_STORAGE_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return getAiDailyQuotaStatus(now);
}

export function recordAiQuotaUsage({ calls = 1, estimatedTokens = 0, now = new Date() } = {}) {
  const cur = getAiDailyQuotaStatus(now);
  const next = {
    day: cur.day,
    used: cur.used + Math.max(0, Number(calls) || 0),
    tokens: cur.tokens + Math.max(0, Number(estimatedTokens) || 0),
    limit: cur.limit,
  };
  try {
    globalThis.localStorage?.setItem(AI_QUOTA_STORAGE_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return getAiDailyQuotaStatus(now);
}

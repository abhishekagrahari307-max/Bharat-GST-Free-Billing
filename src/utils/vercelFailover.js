// ============================================================================
// Bharat GST Free Billing — Vercel -> GitHub Pages Automatic Failover Engine
// Handles:
//   1. High traffic / concurrent user load shedding (RPM + in-flight + 5xx streak)
//   2. Loop-free URL mapping from *.vercel.app -> abhishekagrahari307-max.github.io
//   3. Data-safe client failover (auto-redirect on clean session, backup-safe
//      banner when local IndexedDB bills or unsaved invoice drafts exist)
// NOTE: Pure JS module — zero React/DOM imports at top level so Node, Edge
//       Middleware, Serverless API, and Automated Tests share the exact logic.
// ============================================================================

export const GITHUB_MIRROR_ORIGIN = 'https://abhishekagrahari307-max.github.io';
export const GITHUB_MIRROR_BASE_PATH = '/Bharat-GST-Free-Billing';
export const GITHUB_MIRROR_URL = `${GITHUB_MIRROR_ORIGIN}${GITHUB_MIRROR_BASE_PATH}/`;

export function isVercelHostname(hostname = '') {
  return /\.vercel\.app$/i.test(String(hostname || '').trim());
}

export function isGitHubMirrorHostname(hostname = '') {
  return /\.github\.io$/i.test(String(hostname || '').trim());
}

export function shouldBypassFailover(searchOrParams = '') {
  const params = searchOrParams instanceof URLSearchParams
    ? searchOrParams
    : new URLSearchParams(String(searchOrParams || '').replace(/^\?/, ''));
  return params.get('stay') === 'vercel' || params.get('nofailover') === '1';
}

export function isForcedFailoverRequest(searchOrParams = '', env = {}) {
  if (String(env?.FORCE_GITHUB_FAILOVER || '').trim() === '1') return true;
  const params = searchOrParams instanceof URLSearchParams
    ? searchOrParams
    : new URLSearchParams(String(searchOrParams || '').replace(/^\?/, ''));
  return params.get('simulate_failover') === '1' || params.get('force_github') === '1';
}

/**
 * Maps any incoming Vercel URL onto the canonical GitHub Pages mirror URL
 * while preserving subpaths (e.g. `/user-guide/...`), query params (`?view=new`),
 * and hash fragments, and stripping one-shot simulation params to prevent loops.
 */
export function buildGitHubFailoverUrl(rawHref = '/', { reason = 'vercel-overload' } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawHref || '/'), 'https://bharat-gst-free-billing.vercel.app');
  } catch {
    return `${GITHUB_MIRROR_URL}?failover_from=vercel&failover_reason=${encodeURIComponent(reason)}`;
  }

  let subPath = parsed.pathname || '/';
  // Avoid duplicating /Bharat-GST-Free-Billing if already prefixed
  if (subPath.startsWith(GITHUB_MIRROR_BASE_PATH)) {
    subPath = subPath.slice(GITHUB_MIRROR_BASE_PATH.length) || '/';
  }
  // Never redirect an API endpoint to a non-existent /api/* path on GitHub Pages
  if (subPath === '/api' || subPath.startsWith('/api/')) {
    subPath = '/';
  }
  if (!subPath.startsWith('/')) subPath = `/${subPath}`;

  const target = new URL(`${GITHUB_MIRROR_ORIGIN}${GITHUB_MIRROR_BASE_PATH}${subPath}`);
  for (const [k, v] of parsed.searchParams.entries()) {
    if (k === 'simulate_failover' || k === 'force_github' || k === '__path') continue;
    target.searchParams.set(k, v);
  }
  target.searchParams.set('failover_from', 'vercel');
  target.searchParams.set('failover_reason', String(reason || 'vercel-overload').slice(0, 48));
  target.hash = parsed.hash || '';
  return target.toString();
}

/**
 * Sliding-window traffic + active concurrency + upstream 5xx error-streak guard
 * for Vercel Edge Middleware and Serverless Functions.
 */
export function createLoadSheddingGuard({
  maxConcurrent = 35,
  maxRequestsPerWindow = 900,
  windowMs = 60_000,
  maxConsecutiveErrors = 5,
  errorCooldownMs = 30_000,
  nowFn = () => Date.now(),
} = {}) {
  let inFlight = 0;
  let consecutiveErrors = 0;
  let circuitOpenUntil = 0;
  const timestamps = [];

  function prune(now) {
    const cutoff = now - windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }
  }

  function snapshot(now = nowFn()) {
    prune(now);
    const circuitOpen = circuitOpenUntil > now;
    let reason = null;
    if (circuitOpen) reason = 'upstream-error-streak';
    else if (inFlight >= maxConcurrent) reason = 'max-concurrency-exceeded';
    else if (timestamps.length >= maxRequestsPerWindow) reason = 'high-traffic-rpm-exceeded';

    return {
      overloaded: Boolean(reason),
      reason,
      inFlight,
      maxConcurrent,
      requestsInWindow: timestamps.length,
      maxRequestsPerWindow,
      consecutiveErrors,
      circuitOpen,
    };
  }

  return {
    check(now = nowFn()) {
      return snapshot(now);
    },
    enter() {
      const now = nowFn();
      const pre = snapshot(now);
      timestamps.push(now);
      inFlight += 1;
      const post = snapshot(now);
      const overloaded = pre.overloaded || timestamps.length > maxRequestsPerWindow || inFlight > maxConcurrent;
      const reason = pre.reason
        || (inFlight > maxConcurrent ? 'max-concurrency-exceeded' : null)
        || (timestamps.length > maxRequestsPerWindow ? 'high-traffic-rpm-exceeded' : null);
      return {
        ...post,
        overloaded,
        reason,
      };
    },
    exit({ isError = false } = {}) {
      const now = nowFn();
      inFlight = Math.max(0, inFlight - 1);
      if (isError) {
        consecutiveErrors += 1;
        if (consecutiveErrors >= maxConsecutiveErrors) {
          circuitOpenUntil = now + errorCooldownMs;
        }
      } else {
        consecutiveErrors = 0;
      }
      return snapshot(now);
    },
    reset() {
      inFlight = 0;
      consecutiveErrors = 0;
      circuitOpenUntil = 0;
      timestamps.length = 0;
    },
  };
}

export function isFailoverTriggerStatus(status) {
  const code = Number(status) || 0;
  return code === 429 || code === 500 || code === 502 || code === 503 || code === 504;
}

/**
 * Decides whether a browser tab on `*.vercel.app` should auto-redirect immediately
 * to GitHub Pages or keep the local workspace open with a data-safe failover banner.
 */
export function evaluateClientFailover({
  hostname = '',
  search = '',
  status = 200,
  failoverHeader = '',
  consecutiveFailures = 0,
  failureThreshold = 2,
  hasLocalData = false,
  githubReachable = true,
} = {}) {
  if (!isVercelHostname(hostname) || isGitHubMirrorHostname(hostname)) {
    return { action: 'none', reason: 'not-vercel-host' };
  }
  if (shouldBypassFailover(search)) {
    return { action: 'none', reason: 'stay-vercel-override' };
  }
  if (isForcedFailoverRequest(search)) {
    return {
      action: githubReachable ? 'redirect' : 'none',
      reason: 'manual-simulation',
    };
  }

  const headerSignaled = String(failoverHeader || '').toLowerCase() === 'github-pages';
  const statusTriggered = isFailoverTriggerStatus(status) && consecutiveFailures >= failureThreshold;

  if (!headerSignaled && !statusTriggered) {
    return { action: 'none', reason: 'healthy' };
  }
  if (!githubReachable) {
    return { action: 'none', reason: 'github-unreachable-stay-offline' };
  }

  const reason = headerSignaled ? 'server-overload-signal' : `vercel-http-${status}`;
  if (hasLocalData) {
    // Protect unsaved drafts / local IndexedDB invoices on vercel.app origin!
    return { action: 'banner', reason };
  }
  return { action: 'redirect', reason };
}

export async function probeGitHubMirrorReachable(fetchImpl = globalThis.fetch, timeoutMs = 3500) {
  if (typeof fetchImpl !== 'function') return false;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  timer?.unref?.();
  try {
    const res = await fetchImpl(`${GITHUB_MIRROR_URL}version.json?probe=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: ctrl?.signal,
    });
    return Boolean(res && res.ok);
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

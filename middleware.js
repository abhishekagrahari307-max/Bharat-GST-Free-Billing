// ============================================================================
// Bharat GST Free Billing — Vercel Edge WAF + Rate Limiter + Auto-Failover
// Runs in < 1ms at Vercel Edge before static/serverless execution:
//   1. Blocks exploit probes (/.env, /.git, /wp-admin, SQLi, XSS, SSRF, scanners)
//   2. Blocks untrusted cross-origin API mutations (CSRF / Origin Shield)
//   3. Enforces Per-IP Sliding-Window Rate Limiting (429 Too Many Requests)
//   4. Redirects legitimate viral traffic surges (307) to GitHub Mirror
// ============================================================================
import {
  buildSecurityHeaders,
  createIpRateLimiter,
  extractClientIp,
  inspectWafRequest,
  isTrustedOrigin,
} from './src/utils/websiteSecurityShield.js';

const GITHUB_MIRROR_ORIGIN = 'https://abhishekagrahari307-max.github.io';
const GITHUB_MIRROR_BASE_PATH = '/Bharat-GST-Free-Billing';
const WINDOW_MS = 60_000;

const edgeTimestamps = [];
const edgeIpLimiter = createIpRateLimiter({
  maxRequests: 240,
  windowMs: WINDOW_MS,
  maxTrackedIps: 5000,
});

function getEnv(key) {
  try {
    return globalThis.process?.env?.[key] || '';
  } catch {
    return '';
  }
}

function buildMirrorRedirect(requestUrl, reason) {
  let subPath = requestUrl.pathname || '/';
  if (subPath.startsWith(GITHUB_MIRROR_BASE_PATH)) {
    subPath = subPath.slice(GITHUB_MIRROR_BASE_PATH.length) || '/';
  }
  if (subPath === '/api' || subPath.startsWith('/api/')) {
    subPath = '/';
  }
  if (!subPath.startsWith('/')) subPath = `/${subPath}`;

  const dest = new URL(`${GITHUB_MIRROR_ORIGIN}${GITHUB_MIRROR_BASE_PATH}${subPath}`);
  for (const [k, v] of requestUrl.searchParams.entries()) {
    if (k === 'simulate_failover' || k === 'force_github') continue;
    dest.searchParams.set(k, v);
  }
  dest.searchParams.set('failover_from', 'vercel');
  dest.searchParams.set('failover_reason', reason);
  return dest.toString();
}

function jsonBlockResponse(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildSecurityHeaders(),
      ...extraHeaders,
    },
  });
}

export default function middleware(request) {
  const url = new URL(request.url);
  const method = (request.method || 'GET').toUpperCase();
  const userAgent = request.headers.get('user-agent') || '';

  // 1. Heuristic edge request filter: block known probe patterns and TRACE.
  // This is not a complete WAF and must not be treated as DDoS protection.
  const waf = inspectWafRequest({
    method,
    pathname: url.pathname,
    search: url.search,
    rawUrl: request.url,
    userAgent,
  });
  if (waf.blocked) {
    return jsonBlockResponse(
      waf.status,
      { ok: false, blocked: true, error: 'Request blocked by Bharat Security WAF.', reason: waf.reason },
      { 'X-Bharat-WAF': waf.reason }
    );
  }

  const isStaticAsset = /\.(?:js|mjs|css|woff2?|png|jpe?g|svg|ico|webp|mp3|wasm|webmanifest)$/i.test(url.pathname);
  const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');

  // 2. Untrusted Cross-Origin Mutation Guard on /api/*
  if (isApi && (method === 'POST' || method === 'PUT' || method === 'DELETE')) {
    const origin = request.headers.get('origin') || '';
    if (origin && !isTrustedOrigin(origin, getEnv('ALLOWED_CORS_ORIGINS'))) {
      return jsonBlockResponse(
        403,
        { ok: false, blocked: true, error: 'Untrusted cross-origin request blocked.' },
        { 'X-Bharat-WAF': 'untrusted-origin' }
      );
    }
  }

  // 3. Best-effort per-runtime per-IP burst limit. This in-memory counter resets
  // on runtime restarts and is not shared across scaled instances; use a provider
  // rate-limit/WAF product for distributed traffic mitigation.
  if (!isStaticAsset) {
    const clientIp = extractClientIp(request.headers);
    if (clientIp !== 'unknown-ip') {
      const rl = edgeIpLimiter.consume(clientIp);
      if (!rl.allowed) {
        return jsonBlockResponse(
          429,
          {
            ok: false,
            error: 'Too many requests from this IP. Please wait a moment and retry.',
            retryAfterSeconds: rl.retryAfterSec,
          },
          {
            'Retry-After': String(rl.retryAfterSec),
            'X-RateLimit-Limit': String(rl.limit),
            'X-RateLimit-Remaining': '0',
          }
        );
      }
    }
  }

  // Only GET/HEAD page navigations participate in GitHub Mirror failover redirects
  if (method !== 'GET' && method !== 'HEAD') return undefined;
  if (url.searchParams.get('stay') === 'vercel' || url.searchParams.get('nofailover') === '1') {
    return undefined;
  }

  // 4. Sliding-window aggregate traffic surge + emergency failover redirect
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  while (edgeTimestamps.length > 0 && edgeTimestamps[0] <= cutoff) {
    edgeTimestamps.shift();
  }
  if (!isStaticAsset) {
    edgeTimestamps.push(now);
  }

  const maxRpm = Math.max(60, Number(getEnv('VERCEL_MAX_RPM')) || 1200);
  const envForced = getEnv('FORCE_GITHUB_FAILOVER') === '1';
  const queryForced = url.searchParams.get('simulate_failover') === '1' || url.searchParams.get('force_github') === '1';
  const overloaded = edgeTimestamps.length > maxRpm;

  if (!envForced && !queryForced && !overloaded) {
    return undefined;
  }

  const reason = queryForced
    ? 'simulated-failover'
    : envForced
      ? 'maintenance-failover'
      : 'high-traffic-overload';

  const accept = (request.headers.get('accept') || '').toLowerCase();
  const wantsHtml = accept.includes('text/html') || queryForced;

  if (!isApi && !isStaticAsset && wantsHtml) {
    const targetUrl = buildMirrorRedirect(url, reason);
    return new Response(null, {
      status: 307,
      headers: {
        Location: targetUrl,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Bharat-Failover': 'github-pages',
        'X-Bharat-Failover-Reason': reason,
        ...buildSecurityHeaders(),
      },
    });
  }

  return undefined;
}

export const config = {
  matcher: ['/((?!assets/|icons/|tesseract/).*)'],
};

// ============================================================================
// Bharat GST Free Billing — Vercel Edge Middleware (Zero-Downtime GitHub Failover)
// Automatically redirects incoming browser traffic on *.vercel.app to the
// GitHub Pages High-Availability Mirror (`abhishekagrahari307-max.github.io`)
// when:
//   1. High concurrent user surge exceeds VERCEL_MAX_RPM (default 1200 req/min)
//   2. Admin enables emergency `FORCE_GITHUB_FAILOVER=1` env var on Vercel
//   3. `?simulate_failover=1` or `?force_github=1` is requested for live testing
// Pass `?stay=vercel` anytime to bypass redirect and stay on Vercel directly.
// ============================================================================

const GITHUB_MIRROR_ORIGIN = 'https://abhishekagrahari307-max.github.io';
const GITHUB_MIRROR_BASE_PATH = '/Bharat-GST-Free-Billing';
const WINDOW_MS = 60_000;

const edgeTimestamps = [];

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

export default function middleware(request) {
  const url = new URL(request.url);

  // Never interfere with non-GET mutations or explicit admin override (?stay=vercel)
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined;
  if (url.searchParams.get('stay') === 'vercel' || url.searchParams.get('nofailover') === '1') {
    return undefined;
  }

  // Skip static sub-resources (.js, .css, .woff2, .png, .svg, sw.js) unless forced
  const isStaticAsset = /\.(?:js|mjs|css|woff2?|png|jpe?g|svg|ico|webp|mp3|wasm|webmanifest)$/i.test(url.pathname);
  const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');

  // Track sliding-window Edge traffic across page & API hits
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
      },
    });
  }

  return undefined;
}

export const config = {
  matcher: ['/((?!assets/|icons/|tesseract/).*)'],
};

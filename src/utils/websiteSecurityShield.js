// ============================================================================
// Bharat GST Free Billing — website security defense-in-depth helpers
// Shared pure security primitives for:
//   1. Heuristic request filtering (not a managed WAF or complete exploit detector)
//   2. Best-effort in-memory per-IP request limiting (not distributed DDoS protection)
//   3. Trusted-origin checks for cross-origin API mutations
//   4. HTTP security headers (HSTS, XFO, Permissions-Policy, COOP, etc.)
//   5. Recursive prototype-pollution and JSON-depth defenses
//   6. Browser-side navigation and clickjacking safeguards
// NOTE: These controls are defense-in-depth and do not replace provider controls,
// monitoring, dependency review, backups, or authorized security testing.
// Zero React/DOM top-level imports so Node, Edge, Browser & Tests share it.
// ============================================================================

export const OFFICIAL_TRUSTED_ORIGINS = [
  'https://bharat-gst-free-billing.vercel.app',
  'https://abhishekagrahari307-max.github.io',
];

const RESERVED_TENANT_IDS = new Set([
  'default-firm',
  'default',
  'demo',
  'test',
  'admin',
  'root',
  'public',
  'guest',
  'sample',
  'anonymous',
]);

// High-confidence exploit & vulnerability-scanner path signatures
const BLOCKED_PATH_PATTERNS = [
  /(?:^|\/)\.(?:env|git|aws|ssh|svn|hg|DS_Store|htaccess|htpasswd|npmrc|dockerenv)(?:$|\/|\.)/i,
  /(?:^|\/)(?:wp-admin|wp-login\.php|wp-content|wp-includes|xmlrpc\.php)(?:$|\/)/i,
  /(?:^|\/)(?:phpmyadmin|pma|myadmin|mysqladmin|adminer\.php)(?:$|\/)/i,
  /(?:^|\/)(?:vendor\/phpunit|actuator|cgi-bin|server-status|server-info|config\.php|shell\.php|eval-stdin\.php)(?:$|\/)/i,
  /(?:^|\/)(?:etc\/passwd|etc\/shadow|proc\/self|windows\/win\.ini)(?:$|\/)/i,
  /(?:\.\.\/|\/\.\.|%2e%2e|%252e|%00|\0)/i,
];

// High-confidence SQLi / XSS / SSRF / Command-Injection query probe signatures
const BLOCKED_QUERY_PATTERNS = [
  /<\s*\/?\s*(?:script|iframe|svg|object|embed)\b/i,
  /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i,
  /\bon(?:error|load|mouseover|focus|click)\s*=/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\binformation_schema\b/i,
  /(?:;\s*(?:drop|delete|truncate)\s+table\b)/i,
  /(?:\b(?:sleep|benchmark|pg_sleep)\s*\(\s*\d+\s*\))/i,
  /(?:\/etc\/passwd|\/proc\/self\/environ|169\.254\.169\.254)/i,
];

// Known malicious vulnerability scanners & exploit frameworks
const BLOCKED_SCANNER_UA_REGEX = /\b(?:sqlmap|nikto|acunetix|nessus|masscan|zgrab|nuclei|dirbuster|gobuster|wpscan|havij|commix|feroxbuster|openvas)\b/i;

const ALLOWED_HTTP_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS']);

export function inspectWafRequest({
  method = 'GET',
  pathname = '/',
  search = '',
  rawUrl = '',
  userAgent = '',
} = {}) {
  const upperMethod = String(method || 'GET').toUpperCase();
  if (!ALLOWED_HTTP_METHODS.has(upperMethod)) {
    return { blocked: true, status: 405, reason: 'disallowed-http-method' };
  }

  let decodedPath = String(pathname || '/');
  let decodedQuery = String(search || '');
  try { decodedPath = decodeURIComponent(decodedPath); } catch { /* keep raw */ }
  try { decodedQuery = decodeURIComponent(decodedQuery); } catch { /* keep raw */ }

  for (const rx of BLOCKED_PATH_PATTERNS) {
    if (rx.test(pathname) || rx.test(decodedPath) || (rawUrl && rx.test(rawUrl))) {
      return { blocked: true, status: 403, reason: 'waf-blocked-exploit-path' };
    }
  }

  for (const rx of BLOCKED_QUERY_PATTERNS) {
    if (rx.test(search) || rx.test(decodedQuery)) {
      return { blocked: true, status: 403, reason: 'waf-blocked-malicious-query' };
    }
  }

  if (userAgent && BLOCKED_SCANNER_UA_REGEX.test(String(userAgent))) {
    return { blocked: true, status: 403, reason: 'waf-blocked-scanner-ua' };
  }

  return { blocked: false, status: 200, reason: 'clean' };
}

export function extractClientIp(headersLike = {}) {
  const getHdr = (name) => {
    if (!headersLike) return '';
    if (typeof headersLike.get === 'function') return headersLike.get(name) || '';
    return headersLike[name] || headersLike[name.toLowerCase()] || '';
  };
  const raw =
    getHdr('x-vercel-forwarded-for') ||
    getHdr('cf-connecting-ip') ||
    getHdr('x-real-ip') ||
    getHdr('x-forwarded-for') ||
    '';
  const first = String(raw).split(',')[0].trim();
  return first ? first.slice(0, 64) : 'unknown-ip';
}

export function createIpRateLimiter({
  maxRequests = 120,
  windowMs = 60_000,
  maxTrackedIps = 5000,
  nowFn = () => Date.now(),
} = {}) {
  const buckets = new Map();

  return {
    consume(ip = 'unknown-ip') {
      const key = String(ip || 'unknown-ip').slice(0, 64);
      const now = nowFn();
      const cutoff = now - windowMs;

      if (buckets.size > maxTrackedIps && !buckets.has(key)) {
        // Evict oldest bucket so attacker IP rotation can never exhaust memory
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }

      let hits = buckets.get(key);
      if (!hits) {
        hits = [];
        buckets.set(key, hits);
      }
      while (hits.length > 0 && hits[0] <= cutoff) {
        hits.shift();
      }

      if (hits.length >= maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil(((hits[0] + windowMs) - now) / 1000));
        return {
          allowed: false,
          remaining: 0,
          limit: maxRequests,
          retryAfterSec,
        };
      }

      hits.push(now);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - hits.length),
        limit: maxRequests,
        retryAfterSec: 0,
      };
    },
    reset() {
      buckets.clear();
    },
  };
}

export function isTrustedOrigin(originHeader = '', extraAllowedCsv = '') {
  const origin = String(originHeader || '').trim().replace(/\/+$/, '');
  // Same-origin non-CORS browser navigations / server-to-server calls omit Origin
  if (!origin) return true;
  if (origin === 'null') return false;

  if (OFFICIAL_TRUSTED_ORIGINS.includes(origin)) return true;

  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    // Local desktop server & dev server
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
    // Project-scoped Vercel preview deployments ONLY for bharat-gst-free-billing
    if (
      parsed.protocol === 'https:' &&
      /^bharat-gst-free-billing(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(host)
    ) {
      return true;
    }
  } catch {
    return false;
  }

  if (extraAllowedCsv) {
    const extras = String(extraAllowedCsv)
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    if (extras.includes(origin)) return true;
  }

  return false;
}

export function buildSecurityHeaders({ includeHsts = true } = {}) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'accelerometer=(), autoplay=(self), camera=(self), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(self), midi=(), payment=(), picture-in-picture=(), publickey-credentials-get=(self), screen-wake-lock=(self), serial=(self), usb=(), browsing-topics=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Cross-Origin-Resource-Policy': 'same-site',
    'X-DNS-Prefetch-Control': 'off',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'X-XSS-Protection': '0',
  };
  if (includeHsts) {
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }
  return headers;
}

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeJsonObject(input, { maxDepth = 32, _depth = 0 } = {}) {
  if (_depth > maxDepth) {
    throw new Error('Security Shield: JSON nesting depth exceeded maximum safe limit.');
  }
  if (input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeJsonObject(item, { maxDepth, _depth: _depth + 1 }));
  }
  const clean = {};
  for (const [key, val] of Object.entries(input)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
    clean[key] = sanitizeJsonObject(val, { maxDepth, _depth: _depth + 1 });
  }
  return clean;
}

export function isReservedSharedTenant(tenantId = '') {
  const normalized = String(tenantId || '').trim().toLowerCase();
  return !normalized || RESERVED_TENANT_IDS.has(normalized);
}

export function isDangerousNavigationUrl(href = '') {
  const trimmed = String(href || '').trim();
  return /^(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i.test(trimmed);
}

/**
 * Installs runtime browser-side protections:
 *  - Anti-Clickjacking frame check (protects static mirrors like GitHub Pages)
 *  - Reverse-Tabnabbing guard (`rel="noopener noreferrer"` on external `_blank` links)
 *  - Dangerous protocol click blocker (`javascript:` / `data:text/html`)
 *  - Self-XSS DevTools Console warning for shopkeepers
 */
export function installWebsiteSecurityShield() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__bharatSecurityShieldInstalled) return;
  window.__bharatSecurityShieldInstalled = true;

  // 1. Anti-Clickjacking guard (allows Arena/localhost dev preview, blocks foreign framing on prod)
  try {
    if (window.self !== window.top) {
      const host = String(window.location.hostname || '');
      const isProdPublicHost = /\.github\.io$|^bharat-gst-free-billing\.vercel\.app$/i.test(host);
      if (isProdPublicHost) {
        let sameOriginParent = false;
        try {
          sameOriginParent = window.top.location.origin === window.location.origin;
        } catch {
          sameOriginParent = false;
        }
        if (!sameOriginParent) {
          document.documentElement.style.display = 'none';
          window.top.location = window.self.location.href;
          return;
        }
      }
    }
  } catch { /* cross-origin top frame blocked by browser; handled above */ }

  // 2. Reverse-Tabnabbing & Dangerous Protocol Click Guard
  document.addEventListener('click', (event) => {
    const anchor = event.target?.closest?.('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') || '';
    if (isDangerousNavigationUrl(rawHref)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (anchor.getAttribute('target') === '_blank') {
      const existingRel = (anchor.getAttribute('rel') || '').toLowerCase();
      if (!existingRel.includes('noopener') || !existingRel.includes('noreferrer')) {
        anchor.setAttribute('rel', 'noopener noreferrer');
      }
    }
  }, true);

  // 3. Self-XSS Console Protection Notice
  try {
    console.log(
      '%c🛡️ BHARAT GST SECURITY SHIELD ACTIVE',
      'color:#059669;font-size:15px;font-weight:800;'
    );
    console.log(
      '%cसावधान / STOP: किसी अनजान व्यक्ति के कहने पर यहाँ कोई कोड पेस्ट न करें। अपना Vault PIN, Recovery Key या Cloud Secret किसी से साझा न करें।',
      'color:#dc2626;font-size:12px;font-weight:600;'
    );
  } catch { /* ignore */ }
}

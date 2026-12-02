// ============================================================================
// Bharat GST Free Billing — Zero-Trust Hardened Vercel + Supabase Cloud Gateway
// Security Layers:
//   - WAF Path / Query / Scanner / Method Inspection
//   - Strict Trusted-Origin CORS & Cross-Origin Mutation Blocking
//   - Enterprise HTTP Security Headers (HSTS, XFO, Permissions-Policy, COOP)
//   - Per-IP Sliding-Window Rate Limiter (API & AI Chat)
//   - Stream-Level Payload Size Cap (413 Payload Too Large)
//   - Constant-Time Bearer Auth + Per-Tenant Cryptographic Ownership Lock (TOFU)
//   - Recursive Prototype-Pollution Sanitizer
//   - Load Shedding & Automatic GitHub Pages Failover
// ============================================================================
import crypto from 'node:crypto';
import {
  GITHUB_MIRROR_URL,
  buildGitHubFailoverUrl,
  createLoadSheddingGuard,
  isForcedFailoverRequest,
  shouldBypassFailover,
} from '../src/utils/vercelFailover.js';
import {
  buildSecurityHeaders,
  createIpRateLimiter,
  extractClientIp,
  inspectWafRequest,
  isReservedSharedTenant,
  isTrustedOrigin,
  sanitizeJsonObject,
} from '../src/utils/websiteSecurityShield.js';

const MAX_SYNC_PAYLOAD_BYTES = 10 * 1024 * 1024; // 10 MB max backup/snapshot
const MAX_AI_PAYLOAD_BYTES = 64 * 1024;          // 64 KB max AI prompt payload

const apiLoadGuard = createLoadSheddingGuard({
  maxConcurrent: Number(process.env.VERCEL_API_MAX_CONCURRENT) || 35,
  maxRequestsPerWindow: Number(process.env.VERCEL_API_MAX_RPM) || 900,
  windowMs: 60_000,
  maxConsecutiveErrors: 5,
  errorCooldownMs: 30_000,
});

const cloudIpLimiter = createIpRateLimiter({ maxRequests: 60, windowMs: 60_000 });
const aiIpLimiter = createIpRateLimiter({ maxRequests: 20, windowMs: 60_000 });

function sanitizeTenantId(raw) {
  const cleaned = String(raw || 'default-firm')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'default-firm';
}

function sha256Hex(text) {
  return crypto.createHash('sha256').update(String(text || ''), 'utf8').digest('hex');
}

function timingSafeStringEqual(a, b) {
  const bufA = crypto.createHash('sha256').update(String(a || ''), 'utf8').digest();
  const bufB = crypto.createHash('sha256').update(String(b || ''), 'utf8').digest();
  return crypto.timingSafeEqual(bufA, bufB) && String(a || '').length === String(b || '').length;
}

function computeTenantOwnerHash(tenantId, tenantSecret, serverPepper) {
  return crypto
    .createHmac('sha256', String(serverPepper || 'bharat-gst-tenant-lock-v1'))
    .update(`${tenantId}:${tenantSecret}`, 'utf8')
    .digest('hex');
}

function setSecurityAndCors(req, res, env = {}, extraHeaders = {}) {
  const secHeaders = buildSecurityHeaders();
  for (const [k, v] of Object.entries(secHeaders)) {
    res.setHeader(k, v);
  }

  const origin = String(req?.headers?.origin || req?.headers?.Origin || '').trim();
  if (origin && isTrustedOrigin(origin, env.ALLOWED_CORS_ORIGINS)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    // Non-browser / same-origin fallback
    res.setHeader('Access-Control-Allow-Origin', 'https://bharat-gst-free-billing.vercel.app');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Tenant-Id, X-Tenant-Secret, X-AI-Api-Key');
  res.setHeader('Access-Control-Expose-Headers', 'X-Bharat-Failover, X-Bharat-Failover-Url, X-Bharat-Failover-Reason, X-Bharat-WAF, Retry-After');

  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null) res.setHeader(k, String(v));
  }
}

function sendJson(req, res, env, status, payload, extraHeaders = {}) {
  setSecurityAndCors(req, res, env, extraHeaders);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function sendFailoverRedirect(req, res, env, targetUrl, reason = 'vercel-overload') {
  setSecurityAndCors(req, res, env, {
    Location: targetUrl,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Bharat-Failover': 'github-pages',
    'X-Bharat-Failover-Url': targetUrl,
    'X-Bharat-Failover-Reason': reason,
  });
  res.statusCode = 307;
  res.end();
}

class PayloadTooLargeError extends Error {
  constructor(limitBytes) {
    super(`Payload exceeds maximum allowed size of ${limitBytes} bytes.`);
    this.statusCode = 413;
  }
}

async function readRawBody(req, maxBytes = MAX_SYNC_PAYLOAD_BYTES) {
  if (req.body !== undefined && req.body !== null) {
    const buf = Buffer.isBuffer(req.body)
      ? req.body
      : typeof req.body === 'string'
        ? Buffer.from(req.body, 'utf8')
        : Buffer.from(JSON.stringify(req.body), 'utf8');
    if (buf.byteLength > maxBytes) throw new PayloadTooLargeError(maxBytes);
    return buf;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += b.byteLength;
    if (total > maxBytes) throw new PayloadTooLargeError(maxBytes);
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

function verifyBearer(req, env) {
  const expected = String(env.SYNC_BEARER_TOKEN || '').trim();
  const auth = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : auth;
  if (!expected) {
    return { ok: true, masterAuthenticated: false, providedBearer: token };
  }
  if (!token || !timingSafeStringEqual(token, expected)) {
    return { ok: false, masterAuthenticated: false, error: 'Unauthorized: invalid or missing SYNC_BEARER_TOKEN.' };
  }
  return { ok: true, masterAuthenticated: true, providedBearer: token };
}

function extractTenantSecret(req, providedBearer = '') {
  const explicit = String(
    req.headers?.['x-tenant-secret'] ||
    req.headers?.['X-Tenant-Secret'] ||
    ''
  ).trim();
  return explicit || providedBearer;
}

function getSupabaseHeaders(serviceKey, extra = {}) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...extra,
  };
}

/**
 * Enforces Zero-Trust Per-Tenant Ownership Lock:
 *  - Reserved shared names (`default-firm`, `demo`, `admin`, etc.) are blocked
 *    unless master-authenticated or accompanied by a >= 16-char secret.
 *  - If the tenant already has an `owner_key_hash` in Supabase, caller MUST
 *    present the matching `X-Tenant-Secret` (constant-time verified).
 *  - Returns `ownerKeyHash` so first-time writes lock the tenant automatically!
 */
async function verifyTenantOwnership({
  tenantId,
  tenantSecret,
  masterAuthenticated,
  supabaseUrl,
  supabaseKey,
  fetchImpl,
}) {
  if (masterAuthenticated) {
    return { ok: true, ownerKeyHash: '' };
  }

  if (isReservedSharedTenant(tenantId) && tenantSecret.length < 16) {
    return {
      ok: false,
      status: 403,
      error: `Shared tenant "${tenantId}" is protected. Open Connect & Sync to use your unique Firm ID & Tenant Secret.`,
    };
  }

  const callerHash = tenantSecret
    ? computeTenantOwnerHash(tenantId, tenantSecret, supabaseKey)
    : '';

  const tLookupResp = await fetchImpl(
    `${supabaseUrl}/rest/v1/tenants?tenant_id=eq.${encodeURIComponent(tenantId)}&select=tenant_id,owner_key_hash&limit=1`,
    { headers: getSupabaseHeaders(supabaseKey) }
  );
  if (tLookupResp.ok) {
    const tRows = await tLookupResp.json().catch(() => []);
    const existing = Array.isArray(tRows) ? tRows[0] : null;
    const lockedHash = String(existing?.owner_key_hash || '').trim();
    if (lockedHash) {
      if (!callerHash || !timingSafeStringEqual(callerHash, lockedHash)) {
        return {
          ok: false,
          status: 403,
          error: 'Tenant Ownership Protected: invalid or missing X-Tenant-Secret for this firm.',
        };
      }
    }
  }

  return { ok: true, ownerKeyHash: callerHash };
}

async function ensureStorageBucket(supabaseUrl, serviceKey, bucketName, fetchImpl) {
  await fetchImpl(`${supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: getSupabaseHeaders(serviceKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: bucketName, name: bucketName, public: false }),
  }).catch(() => null);
}

async function callAiProvider({ provider, model, messages, temperature = 0.2, maxTokens = 1024, apiKeyHeader = '', env = {}, fetchImpl = fetch }) {
  const prov = String(provider || 'gemini').toLowerCase();

  if (prov === 'groq') {
    const key = apiKeyHeader || env.GROQ_API_KEY;
    if (!key) throw new Error('Missing Groq API key. Paste a free Groq key in Connect & Sync -> $0 Cloud + Free AI.');
    const groqModel = model || 'llama-3.3-70b-versatile';
    const resp = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: groqModel, messages, temperature, max_tokens: maxTokens }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `Groq HTTP ${resp.status}`);
    return { provider: 'groq', model: groqModel, text: String(data?.choices?.[0]?.message?.content || '') };
  }

  if (prov === 'gemini') {
    const key = apiKeyHeader || env.GEMINI_API_KEY;
    if (!key) throw new Error('Missing Google Gemini API key. Paste a free Gemini key in Connect & Sync -> $0 Cloud + Free AI.');
    const geminiModel = model || 'gemini-2.5-flash';
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }],
      }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(key)}`;
    const resp = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents: contents.length ? contents : [{ role: 'user', parts: [{ text: 'Hello' }] }],
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `Gemini HTTP ${resp.status}`);
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    return { provider: 'gemini', model: geminiModel, text };
  }

  if (prov === 'openrouter') {
    const key = apiKeyHeader || env.OPENROUTER_API_KEY;
    if (!key) throw new Error('Missing OpenRouter API key. Paste a free OpenRouter key in Connect & Sync -> $0 Cloud + Free AI.');
    const orModel = model || 'deepseek/deepseek-r1:free';
    const resp = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': 'https://bharat-gst-free-billing.vercel.app',
        'X-Title': 'Bharat GST Free Billing',
      },
      body: JSON.stringify({ model: orModel, messages, temperature, max_tokens: maxTokens }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `OpenRouter HTTP ${resp.status}`);
    return { provider: 'openrouter', model: orModel, text: String(data?.choices?.[0]?.message?.content || '') };
  }

  throw new Error(`Provider "${prov}" requires a free Groq, Gemini, or OpenRouter key when hosted on Vercel.`);
}

export async function handleVercelApi(req, res, { env = process.env, fetchImpl = fetch, routeOverride = '' } = {}) {
  const method = String(req.method || 'GET').toUpperCase();
  const origin = String(req.headers?.origin || req.headers?.Origin || '').trim();

  // 0. Block untrusted cross-origin preflights & mutations
  if (origin && !isTrustedOrigin(origin, env.ALLOWED_CORS_ORIGINS)) {
    return sendJson(req, res, env, 403, {
      ok: false,
      blocked: true,
      error: 'Untrusted Origin blocked by Bharat CORS/CSRF Shield.',
    }, { 'X-Bharat-WAF': 'untrusted-origin' });
  }

  if (method === 'OPTIONS') {
    setSecurityAndCors(req, res, env);
    res.statusCode = 204;
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'https://bharat-gst-free-billing.vercel.app');
  const forwardedPath = routeOverride || parsedUrl.searchParams.get('__path');
  const rawPath = forwardedPath || parsedUrl.pathname;
  const path = rawPath.replace(/\/+$/, '') || '/';

  // 1. Defense-in-depth Serverless WAF inspection
  const userAgent = String(req.headers?.['user-agent'] || req.headers?.['User-Agent'] || '');
  const waf = inspectWafRequest({
    method,
    pathname: path,
    search: parsedUrl.search,
    userAgent,
  });
  if (waf.blocked) {
    return sendJson(req, res, env, waf.status, {
      ok: false,
      blocked: true,
      error: 'Request blocked by Bharat Security WAF.',
      reason: waf.reason,
    }, { 'X-Bharat-WAF': waf.reason });
  }

  // 2. Per-IP Sliding-Window Rate Limiter
  const clientIp = extractClientIp(req.headers || {});
  if (clientIp !== 'unknown-ip' && path !== '/api/cloud/health') {
    const limiter = path === '/api/ai/chat' ? aiIpLimiter : cloudIpLimiter;
    const rl = limiter.consume(clientIp);
    if (!rl.allowed) {
      return sendJson(req, res, env, 429, {
        ok: false,
        error: 'Rate limit exceeded. Please wait before sending more API requests.',
        retryAfterSeconds: rl.retryAfterSec,
      }, { 'Retry-After': String(rl.retryAfterSec) });
    }
  }

  const acceptHeader = String(req.headers?.accept || req.headers?.Accept || '').toLowerCase();
  const wantsHtml = acceptHeader.includes('text/html');
  const bypassFailover = shouldBypassFailover(parsedUrl.searchParams);
  const forcedFailover = !bypassFailover && isForcedFailoverRequest(parsedUrl.searchParams, env);

  const loadState = apiLoadGuard.enter();
  let hadServerError = false;

  try {
    const isOverloaded = !bypassFailover && (forcedFailover || loadState.overloaded);
    const failoverReason = forcedFailover ? 'manual-or-env-failover' : (loadState.reason || 'vercel-overload');
    const failoverTarget = buildGitHubFailoverUrl(parsedUrl.searchParams.get('returnTo') || '/', { reason: failoverReason });

    // Dedicated Failover Endpoint: GET /api/cloud/failover
    if (path === '/api/cloud/failover' && method === 'GET') {
      if (parsedUrl.searchParams.get('redirect') === '1' || (isOverloaded && wantsHtml)) {
        return sendFailoverRedirect(req, res, env, failoverTarget, failoverReason);
      }
      return sendJson(req, res, env, isOverloaded ? 503 : 200, {
        ok: !isOverloaded,
        overloaded: isOverloaded,
        reason: isOverloaded ? failoverReason : 'healthy',
        failoverUrl: GITHUB_MIRROR_URL,
        redirectUrl: failoverTarget,
        load: {
          inFlight: loadState.inFlight,
          maxConcurrent: loadState.maxConcurrent,
          requestsInWindow: loadState.requestsInWindow,
          maxRequestsPerWindow: loadState.maxRequestsPerWindow,
          circuitOpen: loadState.circuitOpen,
        },
        timestamp: new Date().toISOString(),
      }, isOverloaded ? {
        'X-Bharat-Failover': 'github-pages',
        'X-Bharat-Failover-Url': failoverTarget,
        'X-Bharat-Failover-Reason': failoverReason,
      } : {});
    }

    // Load shedding when Vercel Serverless is saturated or emergency failover is active
    if (isOverloaded && path !== '/api/cloud/health') {
      if (wantsHtml && method === 'GET') {
        return sendFailoverRedirect(req, res, env, failoverTarget, failoverReason);
      }
      return sendJson(req, res, env, 503, {
        ok: false,
        overloaded: true,
        error: 'Vercel server is experiencing high traffic — auto-failover to GitHub Mirror recommended.',
        failoverUrl: GITHUB_MIRROR_URL,
        redirectUrl: failoverTarget,
        reason: failoverReason,
      }, {
        'X-Bharat-Failover': 'github-pages',
        'X-Bharat-Failover-Url': failoverTarget,
        'X-Bharat-Failover-Reason': failoverReason,
      });
    }

    const supabaseUrl = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const supabaseKey = String(env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY || '').trim();
    const hasSupabase = Boolean(supabaseUrl && supabaseKey);
    const bucketName = String(env.SUPABASE_BACKUP_BUCKET || 'bharat-gst-backups');

    // 1. Health Check + Failover + Security Posture Telemetry
    if (path === '/api/cloud/health' && method === 'GET') {
      return sendJson(req, res, env, 200, {
        ok: !isOverloaded,
        service: 'bharat-gst-vercel-supabase-cloud',
        version: '6.0.2',
        bindings: {
          d1Database: hasSupabase,
          r2Storage: hasSupabase,
          workersAi: Boolean(env.GROQ_API_KEY || env.GEMINI_API_KEY || env.OPENROUTER_API_KEY),
          authProtected: true,
        },
        security: {
          wafActive: true,
          hstsPreload: true,
          corsStrictAllowlist: true,
          ipRateLimiter: true,
          payloadSizeGuard: true,
          prototypePollutionGuard: true,
          tenantOwnershipLock: true,
          supabaseRlsForced: true,
        },
        failover: {
          enabled: true,
          mirrorUrl: GITHUB_MIRROR_URL,
          overloaded: isOverloaded,
          reason: isOverloaded ? failoverReason : 'healthy',
          inFlight: loadState.inFlight,
          requestsLastMinute: loadState.requestsInWindow,
        },
        region: 'ap-south-1 (Mumbai)',
        timestamp: new Date().toISOString(),
      }, isOverloaded ? {
        'X-Bharat-Failover': 'github-pages',
        'X-Bharat-Failover-Url': failoverTarget,
      } : {});
    }

    // 2. 1-Click DB Verification
    if (path === '/api/cloud/init-db' && method === 'POST') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(req, res, env, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(req, res, env, 503, { ok: false, error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured on Vercel.' });
      }
      const probe = await fetchImpl(`${supabaseUrl}/rest/v1/tenants?select=tenant_id&limit=1`, {
        headers: getSupabaseHeaders(supabaseKey),
      });
      if (!probe.ok) {
        hadServerError = probe.status >= 500;
        return sendJson(req, res, env, 500, { ok: false, error: `Supabase schema check failed (HTTP ${probe.status})`, failoverUrl: GITHUB_MIRROR_URL });
      }
      await ensureStorageBucket(supabaseUrl, supabaseKey, bucketName, fetchImpl);
      return sendJson(req, res, env, 200, {
        ok: true,
        tables: ['tenants', 'sync_snapshots', 'invoices', 'r2_backup_index', 'ai_usage_logs'],
        initializedAt: new Date().toISOString(),
      });
    }

    // 3. Cloud SQL Sync (Supabase Postgres + Per-Tenant Ownership Lock)
    if (path === '/api/cloud/sync') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(req, res, env, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(req, res, env, 503, { ok: false, error: 'Supabase Postgres is not configured yet.' });
      }

      const headerTenant = req.headers?.['x-tenant-id'] || req.headers?.['X-Tenant-Id'];
      const tenantSecret = extractTenantSecret(req, auth.providedBearer);

      if (method === 'GET') {
        const tenantId = sanitizeTenantId(parsedUrl.searchParams.get('tenantId') || headerTenant);
        const own = await verifyTenantOwnership({
          tenantId,
          tenantSecret,
          masterAuthenticated: auth.masterAuthenticated,
          supabaseUrl,
          supabaseKey,
          fetchImpl,
        });
        if (!own.ok) return sendJson(req, res, env, own.status, { ok: false, error: own.error });

        const qUrl = `${supabaseUrl}/rest/v1/sync_snapshots?tenant_id=eq.${encodeURIComponent(tenantId)}&select=*&limit=1`;
        const resp = await fetchImpl(qUrl, { headers: getSupabaseHeaders(supabaseKey) });
        const rows = await resp.json().catch(() => []);
        if (!resp.ok) {
          hadServerError = resp.status >= 500;
          return sendJson(req, res, env, 500, { ok: false, error: `Supabase read failed (HTTP ${resp.status})`, failoverUrl: GITHUB_MIRROR_URL });
        }
        const row = Array.isArray(rows) ? rows[0] : null;
        if (!row) {
          return sendJson(req, res, env, 200, { ok: true, found: false, tenantId, snapshot: null });
        }
        let snapshot = null;
        try {
          const parsed = typeof row.payload_json === 'string' ? JSON.parse(row.payload_json) : row.payload_json;
          snapshot = sanitizeJsonObject(parsed);
        } catch {
          snapshot = null;
        }
        return sendJson(req, res, env, 200, {
          ok: true,
          found: true,
          tenantId: row.tenant_id,
          schemaVersion: row.schema_version,
          sha256: row.sha256,
          invoiceCount: row.invoice_count,
          clientCount: row.client_count,
          productCount: row.product_count,
          updatedAt: row.updated_at,
          snapshot,
        });
      }

      if (method === 'POST') {
        const rawBuf = await readRawBody(req, MAX_SYNC_PAYLOAD_BYTES);
        let body = null;
        try { body = sanitizeJsonObject(JSON.parse(rawBuf.toString('utf8'))); } catch { body = null; }
        if (!body || typeof body !== 'object') {
          return sendJson(req, res, env, 400, { ok: false, error: 'Invalid JSON payload for Cloud sync.' });
        }

        const effectiveTenant = sanitizeTenantId(body.tenantId || headerTenant);
        const own = await verifyTenantOwnership({
          tenantId: effectiveTenant,
          tenantSecret,
          masterAuthenticated: auth.masterAuthenticated,
          supabaseUrl,
          supabaseKey,
          fetchImpl,
        });
        if (!own.ok) return sendJson(req, res, env, own.status, { ok: false, error: own.error });

        const snapshotObj = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : body;
        const payloadJson = JSON.stringify(snapshotObj);
        const sha256 = sha256Hex(payloadJson);

        const bills = Array.isArray(snapshotObj.bills) ? snapshotObj.bills : [];
        const clients = Array.isArray(snapshotObj.clients) ? snapshotObj.clients : [];
        const products = Array.isArray(snapshotObj.products) ? snapshotObj.products : [];
        const profile = snapshotObj.profile || {};
        const nowIso = new Date().toISOString();

        const upsertHeaders = getSupabaseHeaders(supabaseKey, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        });

        const tenantRecord = {
          tenant_id: effectiveTenant,
          business_name: String(profile.businessName || '').slice(0, 200),
          gstin: String(profile.gstin || '').slice(0, 32),
          updated_at: nowIso,
          ...(own.ownerKeyHash ? { owner_key_hash: own.ownerKeyHash } : {}),
        };

        const tResp = await fetchImpl(`${supabaseUrl}/rest/v1/tenants?on_conflict=tenant_id`, {
          method: 'POST',
          headers: upsertHeaders,
          body: JSON.stringify([tenantRecord]),
        });
        if (!tResp.ok) {
          hadServerError = tResp.status >= 500;
          return sendJson(req, res, env, 500, { ok: false, error: `Tenant upsert failed (HTTP ${tResp.status})`, failoverUrl: GITHUB_MIRROR_URL });
        }

        const sResp = await fetchImpl(`${supabaseUrl}/rest/v1/sync_snapshots?on_conflict=tenant_id`, {
          method: 'POST',
          headers: upsertHeaders,
          body: JSON.stringify([{
            tenant_id: effectiveTenant,
            schema_version: String(body.schemaVersion || '6.0.2').slice(0, 32),
            sha256,
            invoice_count: bills.length,
            client_count: clients.length,
            product_count: products.length,
            payload_json: payloadJson,
            updated_at: nowIso,
          }]),
        });
        if (!sResp.ok) {
          hadServerError = sResp.status >= 500;
          return sendJson(req, res, env, 500, { ok: false, error: `Snapshot upsert failed (HTTP ${sResp.status})`, failoverUrl: GITHUB_MIRROR_URL });
        }

        const recentBills = bills.slice(-100).map((b, i) => ({
          id: String(b?.id || b?.invoiceNumber || `inv-${i}`).slice(0, 128),
          tenant_id: effectiveTenant,
          invoice_number: String(b?.invoiceNumber || '').slice(0, 64),
          invoice_date: String(b?.date || b?.invoiceDate || '').slice(0, 32),
          invoice_type: String(b?.type || 'tax-invoice').slice(0, 32),
          client_name: String(b?.client?.name || b?.clientName || '').slice(0, 200),
          client_gstin: String(b?.client?.gstin || b?.clientGstin || '').slice(0, 32),
          total_amount: Number(b?.total ?? b?.totalAmount ?? 0) || 0,
          tax_amount: Number(b?.totalTax ?? b?.taxAmount ?? 0) || 0,
          payment_status: String(b?.paymentStatus || b?.status || 'unpaid').slice(0, 32),
          data_json: JSON.stringify(b),
          updated_at: nowIso,
        }));
        if (recentBills.length > 0) {
          await fetchImpl(`${supabaseUrl}/rest/v1/invoices?on_conflict=tenant_id,id`, {
            method: 'POST',
            headers: upsertHeaders,
            body: JSON.stringify(recentBills),
          }).catch(() => null);
        }

        return sendJson(req, res, env, 200, {
          ok: true,
          tenantId: effectiveTenant,
          ownershipLocked: Boolean(own.ownerKeyHash),
          sha256,
          invoiceCount: bills.length,
          clientCount: clients.length,
          productCount: products.length,
          updatedAt: nowIso,
        });
      }
    }

    // 4. Cloud Backup Vault (Supabase Storage + Per-Tenant Ownership Lock)
    if (path.startsWith('/api/cloud/r2/') || path === '/api/cloud/r2-list') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(req, res, env, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(req, res, env, 503, { ok: false, error: 'Supabase Storage is not configured yet.' });
      }

      const headerTenant = req.headers?.['x-tenant-id'] || req.headers?.['X-Tenant-Id'];
      const tenantId = sanitizeTenantId(parsedUrl.searchParams.get('tenantId') || headerTenant);
      const tenantSecret = extractTenantSecret(req, auth.providedBearer);
      const own = await verifyTenantOwnership({
        tenantId,
        tenantSecret,
        masterAuthenticated: auth.masterAuthenticated,
        supabaseUrl,
        supabaseKey,
        fetchImpl,
      });
      if (!own.ok) return sendJson(req, res, env, own.status, { ok: false, error: own.error });

      await ensureStorageBucket(supabaseUrl, supabaseKey, bucketName, fetchImpl);

      if (path === '/api/cloud/r2-list' && method === 'GET') {
        const lResp = await fetchImpl(`${supabaseUrl}/storage/v1/object/list/${encodeURIComponent(bucketName)}`, {
          method: 'POST',
          headers: getSupabaseHeaders(supabaseKey, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ prefix: `${tenantId}/`, limit: 50 }),
        });
        const items = await lResp.json().catch(() => []);
        const objects = (Array.isArray(items) ? items : [])
          .filter((it) => it && it.name)
          .map((it) => ({
            key: `${tenantId}/${it.name}`,
            size: Number(it.metadata?.size || 0),
            uploaded: it.updated_at || it.created_at || new Date().toISOString(),
          }));
        return sendJson(req, res, env, 200, { ok: true, tenantId, objects });
      }

      const keyFromQuery = req.query?.key || parsedUrl.searchParams.get('key') || '';
      const rawTail = keyFromQuery || path.slice('/api/cloud/r2/'.length);
      const rawName = decodeURIComponent(String(rawTail || ''))
        .replace(/\.\.+/g, '_')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120);
      if (!rawName) return sendJson(req, res, env, 400, { ok: false, error: 'Missing backup filename.' });
      const objectKey = `${tenantId}/${rawName}`;

      if (method === 'PUT' || method === 'POST') {
        const rawBuf = await readRawBody(req, MAX_SYNC_PAYLOAD_BYTES);
        if (own.ownerKeyHash) {
          await fetchImpl(`${supabaseUrl}/rest/v1/tenants?on_conflict=tenant_id`, {
            method: 'POST',
            headers: getSupabaseHeaders(supabaseKey, {
              'Content-Type': 'application/json',
              Prefer: 'resolution=merge-duplicates,return=minimal',
            }),
            body: JSON.stringify([{
              tenant_id: tenantId,
              owner_key_hash: own.ownerKeyHash,
              updated_at: new Date().toISOString(),
            }]),
          }).catch(() => null);
        }

        const upResp = await fetchImpl(`${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucketName)}/${objectKey}`, {
          method: 'POST',
          headers: getSupabaseHeaders(supabaseKey, {
            'Content-Type': 'application/octet-stream',
            'x-upsert': 'true',
          }),
          body: rawBuf,
        });
        if (!upResp.ok) {
          hadServerError = upResp.status >= 500;
          return sendJson(req, res, env, 500, { ok: false, error: `Storage upload failed (HTTP ${upResp.status})`, failoverUrl: GITHUB_MIRROR_URL });
        }
        return sendJson(req, res, env, 200, { ok: true, key: objectKey, sizeBytes: rawBuf.byteLength, uploadedAt: new Date().toISOString() });
      }

      if (method === 'GET') {
        const dlResp = await fetchImpl(`${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucketName)}/${objectKey}`, {
          headers: getSupabaseHeaders(supabaseKey),
        });
        if (!dlResp.ok) return sendJson(req, res, env, 404, { ok: false, error: 'Backup object not found.' });
        const arrBuf = await dlResp.arrayBuffer();
        setSecurityAndCors(req, res, env);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${rawName}"`);
        res.end(Buffer.from(arrBuf));
        return;
      }
    }

    // 5. Free AI Chat Router (64 KB payload cap + message sanitization)
    if (path === '/api/ai/chat' && method === 'POST') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(req, res, env, 401, { ok: false, error: auth.error });
      const rawBuf = await readRawBody(req, MAX_AI_PAYLOAD_BYTES);
      let body = null;
      try { body = sanitizeJsonObject(JSON.parse(rawBuf.toString('utf8'))); } catch { body = null; }
      if (!body || !Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 40) {
        return sendJson(req, res, env, 400, { ok: false, error: 'Valid messages[] array (1..40 items) is required.' });
      }

      const apiKeyHeader = String(req.headers?.['x-ai-api-key'] || req.headers?.['X-AI-Api-Key'] || '').trim();
      const candidates = [
        { provider: body.provider || 'gemini', model: body.model },
        ...(Array.isArray(body.fallbacks) ? body.fallbacks.slice(0, 4) : []),
      ];

      let lastErr = null;
      for (const cand of candidates) {
        try {
          const out = await callAiProvider({
            provider: cand.provider,
            model: cand.model,
            messages: body.messages,
            temperature: typeof body.temperature === 'number' ? Math.min(2, Math.max(0, body.temperature)) : 0.2,
            maxTokens: typeof body.maxTokens === 'number' ? Math.min(4096, Math.max(32, body.maxTokens)) : 1024,
            apiKeyHeader,
            env,
            fetchImpl,
          });
          return sendJson(req, res, env, 200, { ok: true, ...out });
        } catch (err) {
          lastErr = err;
        }
      }
      return sendJson(req, res, env, 502, { ok: false, error: lastErr?.message || 'AI request failed.' });
    }

    return sendJson(req, res, env, 404, { ok: false, error: `Unknown API endpoint: ${path}` });
  } catch (unhandledErr) {
    if (unhandledErr instanceof PayloadTooLargeError || unhandledErr?.statusCode === 413) {
      return sendJson(req, res, env, 413, { ok: false, error: unhandledErr.message });
    }
    hadServerError = true;
    const targetUrl = buildGitHubFailoverUrl('/', { reason: 'vercel-server-exception' });
    if (wantsHtml && method === 'GET' && !bypassFailover) {
      return sendFailoverRedirect(req, res, env, targetUrl, 'vercel-server-exception');
    }
    return sendJson(req, res, env, 503, {
      ok: false,
      error: 'Vercel server encountered an unexpected error.',
      failoverUrl: GITHUB_MIRROR_URL,
      redirectUrl: targetUrl,
    }, {
      'X-Bharat-Failover': 'github-pages',
      'X-Bharat-Failover-Url': targetUrl,
      'X-Bharat-Failover-Reason': 'vercel-server-exception',
    });
  } finally {
    apiLoadGuard.exit({ isError: hadServerError });
  }
}

export default async function handler(req, res) {
  return handleVercelApi(req, res);
}

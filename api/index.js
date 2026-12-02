// ============================================================================
// Bharat GST Free Billing — $0/Month Vercel + Supabase Serverless API Gateway
// + Automatic Load-Shedding & GitHub Pages Failover Engine
//   - GET  /api/cloud/health
//   - GET  /api/cloud/failover (live load status & 307 GitHub redirect trigger)
//   - POST /api/cloud/init-db
//   - GET  /api/cloud/sync?tenantId=...
//   - POST /api/cloud/sync
//   - PUT/GET /api/cloud/r2/:key & GET /api/cloud/r2-list
//   - POST /api/ai/chat (Groq, Google Gemini, OpenRouter :free)
// ============================================================================
import crypto from 'node:crypto';
import {
  GITHUB_MIRROR_URL,
  buildGitHubFailoverUrl,
  createLoadSheddingGuard,
  isForcedFailoverRequest,
  shouldBypassFailover,
} from '../src/utils/vercelFailover.js';

const apiLoadGuard = createLoadSheddingGuard({
  maxConcurrent: Number(process.env.VERCEL_API_MAX_CONCURRENT) || 35,
  maxRequestsPerWindow: Number(process.env.VERCEL_API_MAX_RPM) || 900,
  windowMs: 60_000,
  maxConsecutiveErrors: 5,
  errorCooldownMs: 30_000,
});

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

function setCors(res, extraHeaders = {}) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Tenant-Id, X-AI-Api-Key');
  res.setHeader('Access-Control-Expose-Headers', 'X-Bharat-Failover, X-Bharat-Failover-Url, X-Bharat-Failover-Reason');
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v !== undefined && v !== null) res.setHeader(k, String(v));
  }
}

function sendJson(res, status, payload, extraHeaders = {}) {
  setCors(res, extraHeaders);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function sendFailoverRedirect(res, targetUrl, reason = 'vercel-overload') {
  setCors(res, {
    Location: targetUrl,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Bharat-Failover': 'github-pages',
    'X-Bharat-Failover-Url': targetUrl,
    'X-Bharat-Failover-Reason': reason,
  });
  res.statusCode = 307;
  res.end();
}

async function readRawBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function verifyBearer(req, env) {
  const expected = String(env.SYNC_BEARER_TOKEN || '').trim();
  if (!expected) return { ok: true };
  const auth = String(req.headers?.authorization || req.headers?.Authorization || '').trim();
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : auth;
  if (!token || token !== expected) {
    return { ok: false, error: 'Unauthorized: invalid or missing SYNC_BEARER_TOKEN.' };
  }
  return { ok: true };
}

function getSupabaseHeaders(serviceKey, extra = {}) {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    ...extra,
  };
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
  if (req.method === 'OPTIONS') {
    setCors(res);
    res.statusCode = 204;
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'https://bharat-gst-free-billing.vercel.app');
  const forwardedPath = routeOverride || parsedUrl.searchParams.get('__path');
  const rawPath = forwardedPath || parsedUrl.pathname;
  const path = rawPath.replace(/\/+$/, '') || '/';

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
    if (path === '/api/cloud/failover' && req.method === 'GET') {
      if (parsedUrl.searchParams.get('redirect') === '1' || (isOverloaded && wantsHtml)) {
        return sendFailoverRedirect(res, failoverTarget, failoverReason);
      }
      return sendJson(res, isOverloaded ? 503 : 200, {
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
      if (wantsHtml && req.method === 'GET') {
        return sendFailoverRedirect(res, failoverTarget, failoverReason);
      }
      return sendJson(res, 503, {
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

    // 1. Health Check + Failover Telemetry
    if (path === '/api/cloud/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: !isOverloaded,
        service: 'bharat-gst-vercel-supabase-cloud',
        version: '6.0.1',
        bindings: {
          d1Database: hasSupabase,
          r2Storage: hasSupabase,
          workersAi: Boolean(env.GROQ_API_KEY || env.GEMINI_API_KEY || env.OPENROUTER_API_KEY),
          authProtected: Boolean(env.SYNC_BEARER_TOKEN),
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
    if (path === '/api/cloud/init-db' && req.method === 'POST') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(res, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(res, 503, { ok: false, error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured on Vercel.' });
      }
      const probe = await fetchImpl(`${supabaseUrl}/rest/v1/tenants?select=tenant_id&limit=1`, {
        headers: getSupabaseHeaders(supabaseKey),
      });
      if (!probe.ok) {
        hadServerError = probe.status >= 500;
        const errText = await probe.text().catch(() => '');
        return sendJson(res, 500, { ok: false, error: `Supabase schema check failed: ${errText}`, failoverUrl: GITHUB_MIRROR_URL });
      }
      await ensureStorageBucket(supabaseUrl, supabaseKey, bucketName, fetchImpl);
      return sendJson(res, 200, {
        ok: true,
        tables: ['tenants', 'sync_snapshots', 'invoices', 'r2_backup_index', 'ai_usage_logs'],
        initializedAt: new Date().toISOString(),
      });
    }

    // 3. Cloud SQL Sync (Supabase Postgres)
    if (path === '/api/cloud/sync') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(res, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(res, 503, { ok: false, error: 'Supabase Postgres is not configured yet.' });
      }

      const headerTenant = req.headers?.['x-tenant-id'] || req.headers?.['X-Tenant-Id'];
      const tenantId = sanitizeTenantId(parsedUrl.searchParams.get('tenantId') || headerTenant);

      if (req.method === 'GET') {
        const qUrl = `${supabaseUrl}/rest/v1/sync_snapshots?tenant_id=eq.${encodeURIComponent(tenantId)}&select=*&limit=1`;
        const resp = await fetchImpl(qUrl, { headers: getSupabaseHeaders(supabaseKey) });
        const rows = await resp.json().catch(() => []);
        if (!resp.ok) {
          hadServerError = resp.status >= 500;
          return sendJson(res, 500, { ok: false, error: `Supabase read failed (HTTP ${resp.status})`, failoverUrl: GITHUB_MIRROR_URL });
        }
        const row = Array.isArray(rows) ? rows[0] : null;
        if (!row) {
          return sendJson(res, 200, { ok: true, found: false, tenantId, snapshot: null });
        }
        let snapshot = null;
        try {
          snapshot = typeof row.payload_json === 'string' ? JSON.parse(row.payload_json) : row.payload_json;
        } catch {
          snapshot = null;
        }
        return sendJson(res, 200, {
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

      if (req.method === 'POST') {
        const rawBuf = await readRawBody(req);
        let body = null;
        try { body = JSON.parse(rawBuf.toString('utf8')); } catch { body = null; }
        if (!body || typeof body !== 'object') {
          return sendJson(res, 400, { ok: false, error: 'Invalid JSON payload for Cloud sync.' });
        }

        const effectiveTenant = sanitizeTenantId(body.tenantId || tenantId);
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

        const tResp = await fetchImpl(`${supabaseUrl}/rest/v1/tenants?on_conflict=tenant_id`, {
          method: 'POST',
          headers: upsertHeaders,
          body: JSON.stringify([{
            tenant_id: effectiveTenant,
            business_name: String(profile.businessName || ''),
            gstin: String(profile.gstin || ''),
            updated_at: nowIso,
          }]),
        });
        if (!tResp.ok) {
          hadServerError = tResp.status >= 500;
          const msg = await tResp.text().catch(() => '');
          return sendJson(res, 500, { ok: false, error: `Tenant upsert failed: ${msg}`, failoverUrl: GITHUB_MIRROR_URL });
        }

        const sResp = await fetchImpl(`${supabaseUrl}/rest/v1/sync_snapshots?on_conflict=tenant_id`, {
          method: 'POST',
          headers: upsertHeaders,
          body: JSON.stringify([{
            tenant_id: effectiveTenant,
            schema_version: String(body.schemaVersion || '6.0.1'),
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
          const msg = await sResp.text().catch(() => '');
          return sendJson(res, 500, { ok: false, error: `Snapshot upsert failed: ${msg}`, failoverUrl: GITHUB_MIRROR_URL });
        }

        const recentBills = bills.slice(-100).map((b, i) => ({
          id: String(b?.id || b?.invoiceNumber || `inv-${i}`),
          tenant_id: effectiveTenant,
          invoice_number: String(b?.invoiceNumber || ''),
          invoice_date: String(b?.date || b?.invoiceDate || ''),
          invoice_type: String(b?.type || 'tax-invoice'),
          client_name: String(b?.client?.name || b?.clientName || ''),
          client_gstin: String(b?.client?.gstin || b?.clientGstin || ''),
          total_amount: Number(b?.total ?? b?.totalAmount ?? 0) || 0,
          tax_amount: Number(b?.totalTax ?? b?.taxAmount ?? 0) || 0,
          payment_status: String(b?.paymentStatus || b?.status || 'unpaid'),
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

        return sendJson(res, 200, {
          ok: true,
          tenantId: effectiveTenant,
          sha256,
          invoiceCount: bills.length,
          clientCount: clients.length,
          productCount: products.length,
          updatedAt: nowIso,
        });
      }
    }

    // 4. Cloud Backup Vault (Supabase Storage)
    if (path.startsWith('/api/cloud/r2/') || path === '/api/cloud/r2-list') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(res, 401, { ok: false, error: auth.error });
      if (!hasSupabase) {
        return sendJson(res, 503, { ok: false, error: 'Supabase Storage is not configured yet.' });
      }

      const headerTenant = req.headers?.['x-tenant-id'] || req.headers?.['X-Tenant-Id'];
      const tenantId = sanitizeTenantId(parsedUrl.searchParams.get('tenantId') || headerTenant);
      await ensureStorageBucket(supabaseUrl, supabaseKey, bucketName, fetchImpl);

      if (path === '/api/cloud/r2-list' && req.method === 'GET') {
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
        return sendJson(res, 200, { ok: true, tenantId, objects });
      }

      const keyFromQuery = req.query?.key || parsedUrl.searchParams.get('key') || '';
      const rawTail = keyFromQuery || path.slice('/api/cloud/r2/'.length);
      const rawName = decodeURIComponent(String(rawTail || '')).replace(/[^a-zA-Z0-9._-]/g, '_');
      if (!rawName) return sendJson(res, 400, { ok: false, error: 'Missing backup filename.' });
      const objectKey = `${tenantId}/${rawName}`;

      if (req.method === 'PUT' || req.method === 'POST') {
        const rawBuf = await readRawBody(req);
        const upResp = await fetchImpl(`${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucketName)}/${objectKey}`, {
          method: 'POST',
          headers: getSupabaseHeaders(supabaseKey, {
            'Content-Type': req.headers?.['content-type'] || 'application/octet-stream',
            'x-upsert': 'true',
          }),
          body: rawBuf,
        });
        if (!upResp.ok) {
          hadServerError = upResp.status >= 500;
          const msg = await upResp.text().catch(() => '');
          return sendJson(res, 500, { ok: false, error: `Storage upload failed: ${msg}`, failoverUrl: GITHUB_MIRROR_URL });
        }
        return sendJson(res, 200, { ok: true, key: objectKey, sizeBytes: rawBuf.byteLength, uploadedAt: new Date().toISOString() });
      }

      if (req.method === 'GET') {
        const dlResp = await fetchImpl(`${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucketName)}/${objectKey}`, {
          headers: getSupabaseHeaders(supabaseKey),
        });
        if (!dlResp.ok) return sendJson(res, 404, { ok: false, error: 'Backup object not found.' });
        const arrBuf = await dlResp.arrayBuffer();
        setCors(res);
        res.statusCode = 200;
        res.setHeader('Content-Type', dlResp.headers.get('content-type') || 'application/octet-stream');
        res.end(Buffer.from(arrBuf));
        return;
      }
    }

    // 5. Free AI Chat Router
    if (path === '/api/ai/chat' && req.method === 'POST') {
      const auth = verifyBearer(req, env);
      if (!auth.ok) return sendJson(res, 401, { ok: false, error: auth.error });
      const rawBuf = await readRawBody(req);
      let body = null;
      try { body = JSON.parse(rawBuf.toString('utf8')); } catch { body = null; }
      if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
        return sendJson(res, 400, { ok: false, error: 'messages[] array is required.' });
      }

      const apiKeyHeader = String(req.headers?.['x-ai-api-key'] || req.headers?.['X-AI-Api-Key'] || '').trim();
      const candidates = [
        { provider: body.provider || 'gemini', model: body.model },
        ...(Array.isArray(body.fallbacks) ? body.fallbacks : []),
      ];

      let lastErr = null;
      for (const cand of candidates) {
        try {
          const out = await callAiProvider({
            provider: cand.provider,
            model: cand.model,
            messages: body.messages,
            temperature: typeof body.temperature === 'number' ? body.temperature : 0.2,
            maxTokens: typeof body.maxTokens === 'number' ? body.maxTokens : 1024,
            apiKeyHeader,
            env,
            fetchImpl,
          });
          return sendJson(res, 200, { ok: true, ...out });
        } catch (err) {
          lastErr = err;
        }
      }
      return sendJson(res, 502, { ok: false, error: lastErr?.message || 'AI request failed.' });
    }

    return sendJson(res, 404, { ok: false, error: `Unknown API endpoint: ${path}` });
  } catch (unhandledErr) {
    hadServerError = true;
    const targetUrl = buildGitHubFailoverUrl('/', { reason: 'vercel-server-exception' });
    if (wantsHtml && req.method === 'GET' && !bypassFailover) {
      return sendFailoverRedirect(res, targetUrl, 'vercel-server-exception');
    }
    return sendJson(res, 503, {
      ok: false,
      error: unhandledErr?.message || 'Vercel server encountered an unexpected error.',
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

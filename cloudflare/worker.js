// ============================================================================
// Bharat GST Free Billing — $0/Month Cloudflare Full-Stack Edge Worker
// Supports:
//   1. Static PWA Frontend via env.ASSETS (Cloudflare Workers/Pages)
//   2. Serverless SQL Sync via env.DB (Cloudflare D1)
//   3. Zero-Egress Encrypted Backup Storage via env.BACKUP_BUCKET (Cloudflare R2)
//   4. Unified Free-Tier AI Gateway via env.AI (Workers AI) + Groq + Gemini + OpenRouter
// ============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Tenant-Id, X-AI-Api-Key',
};

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function computeSha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeTenantId(raw) {
  const cleaned = String(raw || 'default-firm')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'default-firm';
}

function verifyBearerIfConfigured(request, env) {
  const expected = String(env?.SYNC_BEARER_TOKEN || '').trim();
  if (!expected) return { ok: true };
  const auth = String(request.headers.get('Authorization') || '').trim();
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : auth;
  if (!token || token !== expected) {
    return { ok: false, error: 'Unauthorized: invalid or missing SYNC_BEARER_TOKEN.' };
  }
  return { ok: true };
}

const D1_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS tenants (
    tenant_id TEXT PRIMARY KEY,
    business_name TEXT NOT NULL DEFAULT '',
    gstin TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS sync_snapshots (
    tenant_id TEXT PRIMARY KEY,
    schema_version TEXT NOT NULL DEFAULT '5.6.1',
    sha256 TEXT NOT NULL DEFAULT '',
    invoice_count INTEGER NOT NULL DEFAULT 0,
    client_count INTEGER NOT NULL DEFAULT 0,
    product_count INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id TEXT NOT NULL,
    tenant_id TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    invoice_date TEXT NOT NULL DEFAULT '',
    invoice_type TEXT NOT NULL DEFAULT 'tax-invoice',
    client_name TEXT NOT NULL DEFAULT '',
    client_gstin TEXT NOT NULL DEFAULT '',
    total_amount REAL NOT NULL DEFAULT 0,
    tax_amount REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (tenant_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_invoices_tenant_date ON invoices (tenant_id, invoice_date DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_invoices_tenant_number ON invoices (tenant_id, invoice_number)`,
  `CREATE TABLE IF NOT EXISTS r2_backup_index (
    object_key TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    sha256 TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_r2_tenant_created ON r2_backup_index (tenant_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS ai_usage_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id TEXT NOT NULL DEFAULT 'anonymous',
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    task TEXT NOT NULL DEFAULT 'chat',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

async function ensureD1Schema(db) {
  if (!db || typeof db.prepare !== 'function') return;
  for (const sql of D1_SCHEMA_STATEMENTS) {
    const stmt = db.prepare(sql);
    const runnable = typeof stmt.run === 'function' ? stmt : stmt.bind();
    await runnable.run();
  }
}

async function callProviderFromWorker({ provider, model, messages, temperature = 0.2, maxTokens = 1024, apiKeyHeader = '', env = {} }) {
  const prov = String(provider || 'cloudflare').toLowerCase();

  if (prov === 'cloudflare') {
    if (!env?.AI || typeof env.AI.run !== 'function') {
      throw new Error('Cloudflare Workers AI binding (env.AI) is not attached. Enable [ai] binding = "AI" in wrangler.toml.');
    }
    const cfModel = model || env.DEFAULT_CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    const out = await env.AI.run(cfModel, {
      messages,
      temperature,
      max_tokens: maxTokens,
    });
    const text = out?.response ?? out?.result?.response ?? out?.choices?.[0]?.message?.content ?? '';
    return { provider: 'cloudflare', model: cfModel, text: String(text || '') };
  }

  if (prov === 'groq') {
    const key = apiKeyHeader || env?.GROQ_API_KEY;
    if (!key) throw new Error('Missing Groq API key. Pass X-AI-Api-Key or set GROQ_API_KEY via wrangler secret put.');
    const groqModel = model || 'llama-3.3-70b-versatile';
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ model: groqModel, messages, temperature, max_tokens: maxTokens }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `Groq HTTP ${resp.status}`);
    return { provider: 'groq', model: groqModel, text: String(data?.choices?.[0]?.message?.content || '') };
  }

  if (prov === 'gemini') {
    const key = apiKeyHeader || env?.GEMINI_API_KEY;
    if (!key) throw new Error('Missing Google Gemini API key. Pass X-AI-Api-Key or set GEMINI_API_KEY via wrangler secret put.');
    const geminiModel = model || 'gemini-2.5-flash';
    const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }],
      }));
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(key)}`;
    const resp = await fetch(url, {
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
    const key = apiKeyHeader || env?.OPENROUTER_API_KEY;
    if (!key) throw new Error('Missing OpenRouter API key. Pass X-AI-Api-Key or set OPENROUTER_API_KEY via wrangler secret put.');
    const orModel = model || 'deepseek/deepseek-r1:free';
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': 'https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing',
        'X-Title': 'Bharat GST Free Billing',
      },
      body: JSON.stringify({ model: orModel, messages, temperature, max_tokens: maxTokens }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error?.message || `OpenRouter HTTP ${resp.status}`);
    return { provider: 'openrouter', model: orModel, text: String(data?.choices?.[0]?.message?.content || '') };
  }

  throw new Error(`Unsupported AI provider "${provider}". Choose cloudflare, groq, gemini, or openrouter.`);
}

export async function handleApiRequest(request, env = {}) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const path = url.pathname;

  // 1. Health & Free-Tier Stack Status
  if (path === '/api/cloud/health' && request.method === 'GET') {
    return jsonResponse({
      ok: true,
      service: 'Bharat GST Cloudflare $0/Month Edge Stack',
      version: '5.6.0',
      bindings: {
        d1Database: Boolean(env?.DB),
        r2Storage: Boolean(env?.BACKUP_BUCKET),
        workersAi: Boolean(env?.AI),
        groqConfigured: Boolean(env?.GROQ_API_KEY),
        geminiConfigured: Boolean(env?.GEMINI_API_KEY),
        openrouterConfigured: Boolean(env?.OPENROUTER_API_KEY),
        authProtected: Boolean(env?.SYNC_BEARER_TOKEN),
      },
      freeTierLimits: {
        workersRequestsPerDay: 100000,
        d1StorageGb: 5,
        d1RowsReadPerDay: 5000000,
        d1RowsWrittenPerDay: 100000,
        r2StorageGb: 10,
        r2EgressCostUsd: 0,
        workersAiNeuronsPerDay: 10000,
      },
      timestamp: new Date().toISOString(),
    });
  }

  // 1b. Browser-driven 1-Click D1 Schema Initialization (Zero CLI Needed!)
  if (path === '/api/cloud/init-db' && request.method === 'POST') {
    const auth = verifyBearerIfConfigured(request, env);
    if (!auth.ok) return jsonResponse({ ok: false, error: auth.error }, 401);
    if (!env?.DB) {
      return jsonResponse({
        ok: false,
        error: 'Cloudflare D1 binding (DB) is not attached yet. In dash.cloudflare.com -> Workers & Pages -> Settings -> Bindings, add a D1 Database binding named DB.',
      }, 503);
    }
    await ensureD1Schema(env.DB);
    return jsonResponse({
      ok: true,
      tables: ['tenants', 'sync_snapshots', 'invoices', 'r2_backup_index', 'ai_usage_logs'],
      initializedAt: new Date().toISOString(),
    });
  }

  // 2. D1 SQL Workspace Pull / Push
  if (path === '/api/cloud/sync') {
    const auth = verifyBearerIfConfigured(request, env);
    if (!auth.ok) return jsonResponse({ ok: false, error: auth.error }, 401);
    if (!env?.DB) {
      return jsonResponse({
        ok: false,
        error: 'Cloudflare D1 binding (DB) is not configured yet. Bind DB in dash.cloudflare.com -> Settings -> Bindings or uncomment [[d1_databases]] in wrangler.toml.',
      }, 503);
    }

    await ensureD1Schema(env.DB);
    const tenantId = sanitizeTenantId(url.searchParams.get('tenantId') || request.headers.get('X-Tenant-Id'));

    if (request.method === 'GET') {
      const row = await env.DB.prepare(
        'SELECT tenant_id, schema_version, sha256, invoice_count, client_count, product_count, payload_json, updated_at FROM sync_snapshots WHERE tenant_id = ?1'
      ).bind(tenantId).first();

      if (!row) {
        return jsonResponse({ ok: true, found: false, tenantId, snapshot: null });
      }
      let parsed = null;
      try { parsed = JSON.parse(row.payload_json); } catch { parsed = null; }
      return jsonResponse({
        ok: true,
        found: true,
        tenantId: row.tenant_id,
        schemaVersion: row.schema_version,
        sha256: row.sha256,
        invoiceCount: row.invoice_count,
        clientCount: row.client_count,
        productCount: row.product_count,
        updatedAt: row.updated_at,
        snapshot: parsed,
      });
    }

    if (request.method === 'POST') {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object') {
        return jsonResponse({ ok: false, error: 'Invalid JSON payload for D1 sync.' }, 400);
      }
      const effectiveTenant = sanitizeTenantId(body.tenantId || tenantId);
      const snapshotObj = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : body;
      const payloadJson = JSON.stringify(snapshotObj);
      const sha256 = await computeSha256Hex(payloadJson);

      const bills = Array.isArray(snapshotObj.bills) ? snapshotObj.bills : [];
      const clients = Array.isArray(snapshotObj.clients) ? snapshotObj.clients : [];
      const products = Array.isArray(snapshotObj.products) ? snapshotObj.products : [];
      const profile = snapshotObj.profile || {};
      const nowIso = new Date().toISOString();

      await env.DB.prepare(
        `INSERT INTO tenants (tenant_id, business_name, gstin, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(tenant_id) DO UPDATE SET business_name = excluded.business_name, gstin = excluded.gstin, updated_at = excluded.updated_at`
      ).bind(effectiveTenant, String(profile.businessName || ''), String(profile.gstin || ''), nowIso).run();

      await env.DB.prepare(
        `INSERT INTO sync_snapshots (tenant_id, schema_version, sha256, invoice_count, client_count, product_count, payload_json, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(tenant_id) DO UPDATE SET
           schema_version = excluded.schema_version,
           sha256 = excluded.sha256,
           invoice_count = excluded.invoice_count,
           client_count = excluded.client_count,
           product_count = excluded.product_count,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      ).bind(
        effectiveTenant,
        String(body.schemaVersion || '5.6.0'),
        sha256,
        bills.length,
        clients.length,
        products.length,
        payloadJson,
        nowIso
      ).run();

      // Index up to latest 100 invoices in relational `invoices` table for SQL reporting while staying well under D1 free row limits
      const recentBills = bills.slice(0, 100);
      for (const b of recentBills) {
        if (!b || !b.id) continue;
        await env.DB.prepare(
          `INSERT INTO invoices (id, tenant_id, invoice_number, invoice_date, invoice_type, client_name, client_gstin, total_amount, tax_amount, payment_status, data_json, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
           ON CONFLICT(tenant_id, id) DO UPDATE SET
             invoice_number = excluded.invoice_number,
             invoice_date = excluded.invoice_date,
             total_amount = excluded.total_amount,
             tax_amount = excluded.tax_amount,
             payment_status = excluded.payment_status,
             data_json = excluded.data_json,
             updated_at = excluded.updated_at`
        ).bind(
          String(b.id),
          effectiveTenant,
          String(b.invoiceNumber || ''),
          String(b.invoiceDate || ''),
          String(b.invoiceType || b?.data?.invoiceType || 'tax-invoice'),
          String(b.clientName || b?.data?.client?.name || ''),
          String(b?.data?.client?.gstin || ''),
          Number(b.total ?? b.totalAmount ?? b?.data?.totals?.total ?? 0) || 0,
          Number(b.totalTaxAmount ?? b?.data?.totals?.totalTaxAmount ?? 0) || 0,
          String(b.paymentStatus || b.status || 'unpaid'),
          JSON.stringify(b),
          nowIso
        ).run();
      }

      return jsonResponse({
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

  // 3. Cloudflare R2 Object Storage (Encrypted Backups / PDFs — $0 egress)
  if (path === '/api/cloud/r2-list' && request.method === 'GET') {
    const auth = verifyBearerIfConfigured(request, env);
    if (!auth.ok) return jsonResponse({ ok: false, error: auth.error }, 401);
    if (!env?.BACKUP_BUCKET) {
      return jsonResponse({ ok: false, error: 'Cloudflare R2 binding (BACKUP_BUCKET) is not configured in wrangler.toml.' }, 503);
    }
    const tenantId = sanitizeTenantId(url.searchParams.get('tenantId') || request.headers.get('X-Tenant-Id'));
    const listed = await env.BACKUP_BUCKET.list({ prefix: `${tenantId}/`, limit: 50 });
    const objects = (listed?.objects || []).map((o) => ({
      key: o.key,
      size: o.size,
      uploaded: o.uploaded,
      etag: o.etag,
    }));
    return jsonResponse({ ok: true, tenantId, objects });
  }

  if (path.startsWith('/api/cloud/r2/')) {
    const auth = verifyBearerIfConfigured(request, env);
    if (!auth.ok) return jsonResponse({ ok: false, error: auth.error }, 401);
    if (!env?.BACKUP_BUCKET) {
      return jsonResponse({ ok: false, error: 'Cloudflare R2 binding (BACKUP_BUCKET) is not configured in wrangler.toml.' }, 503);
    }
    const tenantId = sanitizeTenantId(url.searchParams.get('tenantId') || request.headers.get('X-Tenant-Id'));
    const rawName = decodeURIComponent(path.slice('/api/cloud/r2/'.length)).replace(/[^a-zA-Z0-9._-]+/g, '_');
    const objectKey = `${tenantId}/${rawName || 'backup.fgsb'}`;

    if (request.method === 'PUT') {
      const payload = await request.arrayBuffer();
      const contentType = request.headers.get('Content-Type') || 'application/octet-stream';
      await env.BACKUP_BUCKET.put(objectKey, payload, {
        httpMetadata: { contentType },
      });
      return jsonResponse({
        ok: true,
        key: objectKey,
        sizeBytes: payload.byteLength,
        uploadedAt: new Date().toISOString(),
      });
    }

    if (request.method === 'GET') {
      const obj = await env.BACKUP_BUCKET.get(objectKey);
      if (!obj) return jsonResponse({ ok: false, error: 'R2 object not found.' }, 404);
      return new Response(obj.body, {
        status: 200,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          ...CORS_HEADERS,
        },
      });
    }

    if (request.method === 'DELETE') {
      await env.BACKUP_BUCKET.delete(objectKey);
      return jsonResponse({ ok: true, deleted: objectKey });
    }
  }

  // 4. Unified Free-Tier AI Chat & Invoice Parser Gateway
  if (path === '/api/ai/chat' && request.method === 'POST') {
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      return jsonResponse({ ok: false, error: 'messages[] array is required.' }, 400);
    }
    const apiKeyHeader = String(request.headers.get('X-AI-Api-Key') || '').trim();
    const fallbacks = Array.isArray(body.fallbacks) ? body.fallbacks : [];
    const attempts = [{ provider: body.provider || 'cloudflare', model: body.model }, ...fallbacks];
    const errors = [];

    for (const attempt of attempts) {
      try {
        const result = await callProviderFromWorker({
          provider: attempt.provider,
          model: attempt.model,
          messages: body.messages,
          temperature: body.temperature ?? 0.2,
          maxTokens: body.maxTokens ?? 1024,
          apiKeyHeader,
          env,
        });
        if (env?.DB) {
          env.DB.prepare('INSERT INTO ai_usage_logs (tenant_id, provider, model, task) VALUES (?1, ?2, ?3, ?4)')
            .bind(sanitizeTenantId(request.headers.get('X-Tenant-Id')), result.provider, result.model, String(body.task || 'chat'))
            .run()
            .catch(() => {});
        }
        return jsonResponse({ ok: true, ...result });
      } catch (err) {
        errors.push(`${attempt.provider}: ${err.message}`);
      }
    }

    return jsonResponse({ ok: false, error: errors.join(' | ') }, 502);
  }

  return jsonResponse({ ok: false, error: `Unknown API endpoint: ${path}` }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/cloud/') || url.pathname.startsWith('/api/ai/')) {
      return handleApiRequest(request, env, ctx);
    }
    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return jsonResponse({
      ok: true,
      message: 'Bharat GST Free Billing Cloudflare Worker is live. Build ./dist (`npm run build`) to serve static PWA assets.',
    });
  },
};

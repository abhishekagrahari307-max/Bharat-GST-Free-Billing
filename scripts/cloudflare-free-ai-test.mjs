import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import workerDefault, { handleApiRequest } from '../cloudflare/worker.js';
import { onRequest as pagesFunctionHandler } from '../functions/api/[[path]].js';
import { handleVercelApi } from '../api/index.js';
import {
  FREE_AI_PROVIDERS,
  FREE_AI_MODELS,
  getModelsByProvider,
  invokeFreeAiChat,
  parseInvoiceWithFreeAi,
  askAiCaMunim,
} from '../src/utils/freeAiModels.js';
import {
  CLOUDFLARE_FREE_STACK_LAYERS,
  checkCloudflareStackHealth,
  initCloudflareD1Schema,
  pushWorkspaceToD1,
  pullWorkspaceFromD1,
  uploadBackupToR2,
  listR2Backups,
  estimateCloudflareFreeTierUsage,
} from '../src/utils/cloudflareSyncClient.js';

console.log('=== Running Cloudflare $0/Month Full-Stack & 24+ Free AI Models Test Suite ===');

// 1. Infrastructure & Guide Files Verification
assert.ok(existsSync('wrangler.toml'), 'wrangler.toml must exist');
assert.ok(existsSync('.node-version'), '.node-version must exist so Cloudflare builds run Node 22 LTS');
assert.ok(readFileSync('wrangler.toml', 'utf8').includes('run_worker_first'), 'wrangler.toml must route /api/* to Worker first');
assert.ok(existsSync('cloudflare/d1-schema.sql'), 'cloudflare/d1-schema.sql must exist');
assert.ok(existsSync('cloudflare/worker.js'), 'cloudflare/worker.js must exist');
assert.ok(existsSync('functions/api/[[path]].js'), 'Cloudflare Pages Function adapter must exist');
assert.ok(existsSync('docs/CLOUDFLARE_ZERO_COST_FULLSTACK_GUIDE.md'), 'Full-stack $0/mo guide must exist');

const schemaSql = readFileSync('cloudflare/d1-schema.sql', 'utf8');
for (const table of ['tenants', 'sync_snapshots', 'invoices', 'r2_backup_index', 'ai_usage_logs']) {
  assert.ok(schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${table}`), `D1 schema must define ${table}`);
}

// 2. 6-Layer $0/Month Stack Blueprint & Free-Tier Estimator
assert.equal(CLOUDFLARE_FREE_STACK_LAYERS.length, 6, 'Must document all 6 $0/month stack layers');
const smallShopQuota = estimateCloudflareFreeTierUsage({
  dailyApiRequests: 2500,
  dailyD1Reads: 20000,
  dailyD1Writes: 1500,
  d1StorageMb: 45,
  r2StorageGb: 1.2,
  dailyWorkersAiPrompts: 50,
});
assert.equal(smallShopQuota.staysWithinFreeTier, true);
assert.equal(smallShopQuota.estimatedMonthlyCostUsd, 0);

const heavyQuota = estimateCloudflareFreeTierUsage({ dailyApiRequests: 250000 });
assert.equal(heavyQuota.staysWithinFreeTier, false);

// 3. 24+ Free AI Models Catalog Coverage
assert.equal(FREE_AI_PROVIDERS.length, 4, 'Must support Groq, Gemini, Cloudflare Workers AI, and OpenRouter');
assert.ok(FREE_AI_MODELS.length >= 24, `Expected >= 24 free models, got ${FREE_AI_MODELS.length}`);

const allLabelsAndIds = FREE_AI_MODELS.map((m) => `${m.id} ${m.label}`).join(' | ');
for (const requiredFamily of [
  'Gemini 2.5 Flash',
  'Gemini 2.5 Flash-Lite',
  'Gemini 3.1 Flash-Lite',
  'Gemini 3.5 Flash-Lite',
  'Gemini 3.6 Flash',
  'Gemini 3.8 Flash',
  'Gemma 4 31B',
  'Gemma 4 26B A4B',
  'Llama 4 Scout',
  'Llama 3.3 70B',
  'GPT-OSS 120B',
  'GPT-OSS 20B',
  'DeepSeek R1',
  'Mistral Small 3.1',
  'Qwen 3.8',
  'Qwen 3 32B',
  'Qwen 2.5 72B',
  'Nemotron 3',
  'GLM 4.7',
  'QwQ 32B',
]) {
  assert.ok(allLabelsAndIds.includes(requiredFamily), `Catalog must include ${requiredFamily}`);
}

for (const p of FREE_AI_PROVIDERS) {
  assert.ok(getModelsByProvider(p.id).length >= 5, `Provider ${p.id} must expose >= 5 free models`);
}

// 4. Direct Provider Router + Automatic Fallback Retry Test
{
  let callCount = 0;
  const mockGeminiFetch = async (url) => {
    callCount += 1;
    // Simulate preview model 404 on first attempt, then Gemini 2.5 Flash fallback succeeding!
    if (callCount === 1 && url.includes('gemini-3.8-flash')) {
      return new Response('Model not yet rolled out in region', { status: 404 });
    }
    return new Response(
      JSON.stringify({
        candidates: [
          { content: { parts: [{ text: 'Sec 44AD allows 6% digital presumptive profit up to ₹3 Crore.' }] } },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const reply = await askAiCaMunim('Explain Sec 44AD ₹3Cr limit', {
    settings: {
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      apiKeys: { gemini: 'test-gemini-key' },
    },
    fetchImpl: mockGeminiFetch,
  });
  assert.equal(reply.provider, 'gemini');
  assert.equal(reply.model, 'gemini-2.5-flash');
  assert.ok(reply.text.includes('Sec 44AD'));
}

// 5. Voice Billing Free LLM JSON Extraction + Offline Fallback Test
{
  const mockGroqJsonFetch = async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                clientName: 'Sharma Kirana',
                items: [
                  { description: 'Basmati Rice 25Kg', quantity: 4, unit: 'BAG', rate: 2150, gstRate: 5, hsn: '10063020' },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const aiVoice = await parseInvoiceWithFreeAi('Sharma Kirana ko 4 katta Basmati Rice 2150 ke bhaav', {
    products: [{ id: 'p1', name: 'Basmati Rice 25Kg', price: 2100, gstRate: 5, hsn: '10063020', unit: 'BAG' }],
    clients: [{ id: 'c1', name: 'Sharma Kirana Store', gstin: '09ABCDE1234F1Z5' }],
    settings: { provider: 'groq', model: 'llama-3.3-70b-versatile', apiKeys: { groq: 'gsk_test' } },
    fetchImpl: mockGroqJsonFetch,
  });
  assert.equal(aiVoice.source, 'free-ai');
  assert.equal(aiVoice.matchedClient.id, 'c1');
  assert.equal(aiVoice.items.length, 1);
  assert.equal(aiVoice.items[0].quantity, 4);
  assert.equal(aiVoice.items[0].rate, 2150);
  assert.equal(aiVoice.items[0].matchedFromCatalog, true);

  // Offline fallback when no key is configured
  const offlineFallback = await parseInvoiceWithFreeAi('2 Wheat Flour 10kg rate 420 gst 5%', {
    settings: { provider: 'groq', model: 'llama-3.3-70b-versatile', apiKeys: {} },
  });
  assert.equal(offlineFallback.source, 'offline-regex');
  assert.equal(offlineFallback.items.length, 1);
  assert.equal(offlineFallback.items[0].rate, 420);
}

// 6. Full-Stack Cloudflare Worker + Pages Function + D1 + R2 + Workers AI End-to-End Test
{
  const d1Store = { snapshots: new Map(), invoices: new Map() };
  const r2Store = new Map();

  const mockEnv = {
    APP_VERSION: '5.6.0',
    SYNC_BEARER_TOKEN: 'secret-edge-token',
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async run() {
                if (sql.includes('INSERT INTO sync_snapshots')) {
                  const [tenantId, schemaVersion, sha256, invCount, clientCount, prodCount, payloadJson, updatedAt] = args;
                  d1Store.snapshots.set(tenantId, {
                    tenant_id: tenantId,
                    schema_version: schemaVersion,
                    sha256,
                    invoice_count: invCount,
                    client_count: clientCount,
                    product_count: prodCount,
                    payload_json: payloadJson,
                    updated_at: updatedAt,
                  });
                } else if (sql.includes('INSERT INTO invoices')) {
                  d1Store.invoices.set(`${args[1]}:${args[0]}`, args);
                }
                return { success: true };
              },
              async first() {
                if (sql.includes('FROM sync_snapshots')) {
                  return d1Store.snapshots.get(args[0]) || null;
                }
                return null;
              },
            };
          },
        };
      },
      async batch(stmts) {
        for (const s of stmts) await s.run();
        return [];
      },
    },
    BACKUP_BUCKET: {
      async put(key, body, opts) {
        r2Store.set(key, {
          body: typeof body === 'string' ? body : new TextDecoder().decode(body),
          size: typeof body === 'string' ? body.length : body.byteLength,
          httpMetadata: opts?.httpMetadata,
        });
      },
      async get(key) {
        const found = r2Store.get(key);
        if (!found) return null;
        return { body: found.body, httpMetadata: found.httpMetadata };
      },
      async list({ prefix }) {
        const objects = [];
        for (const [key, val] of r2Store.entries()) {
          if (!prefix || key.startsWith(prefix)) {
            objects.push({ key, size: val.size, uploaded: '2026-11-21T00:00:00.000Z', httpEtag: '"etag-1"' });
          }
        }
        return { objects };
      },
    },
    AI: {
      async run(model, payload) {
        assert.ok(model.startsWith('@cf/'));
        assert.ok(Array.isArray(payload.messages));
        return { response: 'Workers AI edge response ($0/month free neurons)' };
      },
    },
  };

  const workerFetch = (url, init) => workerDefault.fetch(new Request(url, init), mockEnv);
  const cfg = {
    endpointUrl: 'https://bharat-gst.workers.dev',
    tenantId: 'lucknow-mandi-01',
    bearerToken: 'secret-edge-token',
  };

  // 6a. Health check
  const health = await checkCloudflareStackHealth(cfg, workerFetch);
  assert.equal(health.ok, true);
  assert.equal(health.bindings.d1Database, true);
  assert.equal(health.bindings.r2Storage, true);
  assert.equal(health.bindings.workersAi, true);

  // 6b. Unauthorized check when bearer token is wrong
  const unauthRes = await handleApiRequest(
    new Request('https://bharat-gst.workers.dev/api/cloud/sync?tenantId=lucknow-mandi-01'),
    mockEnv
  );
  assert.equal(unauthRes.status, 401);

  // 6b-2. 1-Click browser D1 table initialization
  const initRes = await initCloudflareD1Schema(cfg, workerFetch);
  assert.equal(initRes.ok, true);
  assert.equal(initRes.tables.length, 5);

  // 6c. Push & Pull workspace snapshot via D1
  const sampleWorkspace = {
    profile: { businessName: 'Abhinav Grain Store', gstin: '09AAACH7409R1ZZ' },
    bills: [{ id: 'inv-1', invoiceNumber: 'INV-001', date: '2026-11-21', clientName: 'Kisan Traders', total: 12600 }],
    products: [{ id: 'prd-1', name: 'Wheat Sharbati', price: 2800 }],
  };
  const pushed = await pushWorkspaceToD1(sampleWorkspace, cfg, workerFetch);
  assert.equal(pushed.ok, true);
  assert.equal(pushed.invoiceCount, 1);
  assert.equal(pushed.sha256.length, 64);
  assert.equal(d1Store.invoices.size, 1);

  const pulled = await pullWorkspaceFromD1(cfg, workerFetch);
  assert.equal(pulled.found, true);
  assert.equal(pulled.snapshot.bills[0].invoiceNumber, 'INV-001');

  // 6d. Upload & List backup in Cloudflare R2
  const r2Up = await uploadBackupToR2('BharatGST-2026-11-21.json', JSON.stringify(sampleWorkspace), cfg, workerFetch);
  assert.equal(r2Up.ok, true);
  const r2List = await listR2Backups(cfg, workerFetch);
  assert.equal(r2List.length, 1);
  assert.ok(r2List[0].key.endsWith('/BharatGST-2026-11-21.json'));

  // 6e. Cloudflare Pages Functions adapter + Workers AI chat
  const aiChatViaPages = await invokeFreeAiChat({
    messages: [{ role: 'user', content: 'Hello Edge AI' }],
    settings: {
      provider: 'cloudflare',
      model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      workerBaseUrl: 'https://bharat-gst.pages.dev',
    },
    fetchImpl: (url, init) => {
      const headers = new Headers(init?.headers || {});
      headers.set('Authorization', 'Bearer secret-edge-token');
      return pagesFunctionHandler({
        request: new Request(url, { ...init, headers }),
        env: mockEnv,
      });
    },
  });
  assert.equal(aiChatViaPages.provider, 'cloudflare');
  assert.ok(aiChatViaPages.text.includes('Workers AI edge response'));

  // 6f. Vercel + Supabase Serverless Gateway Health & Sync Test
  const sbMem = new Map();
  const mockVercelRes = () => {
    const out = { statusCode: 200, headers: {}, body: '' };
    return {
      out,
      setHeader(k, v) { out.headers[k] = v; },
      get statusCode() { return out.statusCode; },
      set statusCode(v) { out.statusCode = v; },
      end(chunk = '') { out.body = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk); },
    };
  };
  const mockSupabaseFetch = async (url, init = {}) => {
    if (url.includes('/rest/v1/sync_snapshots') && (!init.method || init.method === 'GET')) {
      const val = sbMem.get('snap');
      return new Response(JSON.stringify(val ? [val] : []), { status: 200 });
    }
    if (url.includes('/rest/v1/sync_snapshots') && init.method === 'POST') {
      const arr = JSON.parse(init.body);
      sbMem.set('snap', arr[0]);
      return new Response('', { status: 201 });
    }
    return new Response('[]', { status: 200 });
  };
  const vEnv = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srv-key' };

  const hRes = mockVercelRes();
  await handleVercelApi({ method: 'GET', url: '/api/index.js?__path=/api/cloud/health', headers: {} }, hRes, { env: vEnv, fetchImpl: mockSupabaseFetch });
  assert.equal(JSON.parse(hRes.out.body).bindings.d1Database, true);

  const pRes = mockVercelRes();
  await handleVercelApi(
    {
      method: 'POST',
      url: '/api/index.js?__path=/api/cloud/sync',
      headers: { 'x-tenant-id': 'lucknow-firm' },
      body: JSON.stringify({ tenantId: 'lucknow-firm', snapshot: sampleWorkspace }),
    },
    pRes,
    { env: vEnv, fetchImpl: mockSupabaseFetch }
  );
  assert.equal(JSON.parse(pRes.out.body).invoiceCount, 1);

  const gRes = mockVercelRes();
  await handleVercelApi(
    { method: 'GET', url: '/api/index.js?__path=/api/cloud/sync&tenantId=lucknow-firm', headers: {} },
    gRes,
    { env: vEnv, fetchImpl: mockSupabaseFetch }
  );
  assert.equal(JSON.parse(gRes.out.body).snapshot.bills[0].invoiceNumber, 'INV-001');
}

console.log('✅ All Cloudflare $0/Month Full-Stack & 24+ Free AI Model assertions PASSED!');

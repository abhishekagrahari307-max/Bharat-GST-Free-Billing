// ============================================================================
// $0/Month Cloudflare Full-Stack Client SDK & Free-Tier Quota Estimator (v5.6.0)
// Layers:
//   1. GitHub           — Source code & CI/CD trigger ($0)
//   2. Cloudflare Pages — Global CDN front-end hosting, unlimited static bandwidth ($0)
//   3. Cloudflare Workers — Serverless API & Free AI router, 100,000 req/day ($0)
//   4. Cloudflare D1    — Serverless SQLite DB, 5 GB + 5M reads/day + 100K writes/day ($0)
//   5. Cloudflare R2    — Object storage for .fgsb backups & PDFs, 10 GB + $0 egress ($0)
//   6. Cloudflare DNS   — Custom domain SSL, DDoS shield & WAF rules ($0)
// NOTE: Keep free of ../store.js and ../components/* imports (Node test isolation).
// ============================================================================

export const CLOUDFLARE_SYNC_CONFIG_KEY = 'bharat_gst_cloudflare_sync_v1';

export const CLOUDFLARE_FREE_STACK_LAYERS = [
  {
    step: 1,
    id: 'github',
    name: '1. GitHub Repository',
    role: 'Code hosting, version control & automatic Pages/Workers CI deploy trigger',
    freeLimit: 'Unlimited public & private repos · 2,000 GitHub Actions mins/month',
    monthlyCost: '$0 / month',
    command: 'git push origin main',
  },
  {
    step: 2,
    id: 'pages',
    name: '2. Cloudflare Pages / Static Assets',
    role: 'Hosts your Vite + React PWA (`dist/`) across 330+ global edge cities',
    freeLimit: 'Unlimited static requests & bandwidth · 500 builds/month',
    monthlyCost: '$0 / month',
    command: 'npm run build && npx wrangler deploy',
  },
  {
    step: 3,
    id: 'workers',
    name: '3. Cloudflare Workers (`cloudflare/worker.js`)',
    role: 'Runs serverless `/api/cloud/*` & `/api/ai/chat` backend at the edge',
    freeLimit: '100,000 requests/day · 10ms CPU time/invocation',
    monthlyCost: '$0 / month',
    command: 'npx wrangler deploy',
  },
  {
    step: 4,
    id: 'd1',
    name: '4. Cloudflare D1 (Serverless SQL)',
    role: 'Stores multi-device GST invoices, clients, stock & workspace snapshots',
    freeLimit: '5 GB total storage · 5,000,000 rows read/day · 100,000 rows written/day',
    monthlyCost: '$0 / month',
    command: 'npx wrangler d1 create bharat-gst-db && npx wrangler d1 execute bharat-gst-db --remote --file=./cloudflare/d1-schema.sql',
  },
  {
    step: 5,
    id: 'r2',
    name: '5. Cloudflare R2 (Object Storage)',
    role: 'Stores AES-256 encrypted `.fgsb` backups, `.bharatca` bundles & PDFs',
    freeLimit: '10 GB/month storage · 1M Class A ops · 10M Class B ops · $0 Egress Fees',
    monthlyCost: '$0 / month',
    command: 'npx wrangler r2 bucket create bharat-gst-backups',
  },
  {
    step: 6,
    id: 'dns',
    name: '6. Cloudflare DNS + Universal SSL + DDoS',
    role: 'Maps your custom domain with free TLS 1.3 certs, caching & bot protection',
    freeLimit: 'Unlimited DNS queries · Free Universal SSL · Unmetered DDoS mitigation',
    monthlyCost: '$0 / month',
    command: 'Point domain nameservers to Cloudflare -> Workers/Pages -> Custom Domains',
  },
];

function generateSecureHex(byteLen = 16) {
  try {
    const arr = new Uint8Array(byteLen);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`;
  }
}

export function readCloudflareSyncConfig() {
  const defaults = {
    endpointUrl: '',
    tenantId: 'default-firm',
    tenantSecret: '',
    bearerToken: '',
    lastSyncedAt: '',
    lastSha256: '',
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = JSON.parse(localStorage.getItem(CLOUDFLARE_SYNC_CONFIG_KEY) || 'null');
    const merged = raw && typeof raw === 'object' ? { ...defaults, ...raw } : { ...defaults };
    let changed = false;
    // Upgrade predictable 'default-firm' to a unique unguessable firm partition ID
    if (!merged.tenantId || merged.tenantId === 'default-firm') {
      merged.tenantId = `firm-${generateSecureHex(6)}`;
      changed = true;
    }
    // Auto-provision 256-bit per-tenant ownership lock secret
    if (!merged.tenantSecret || String(merged.tenantSecret).length < 16) {
      merged.tenantSecret = `bgs_${generateSecureHex(24)}`;
      changed = true;
    }
    if (changed) {
      localStorage.setItem(CLOUDFLARE_SYNC_CONFIG_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveCloudflareSyncConfig(next) {
  const clean = {
    endpointUrl: String(next?.endpointUrl || '').trim().replace(/\/+$/, ''),
    tenantId: String(next?.tenantId || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 64) || `firm-${generateSecureHex(6)}`,
    tenantSecret: String(next?.tenantSecret || '').trim() || `bgs_${generateSecureHex(24)}`,
    bearerToken: String(next?.bearerToken || '').trim(),
    lastSyncedAt: String(next?.lastSyncedAt || ''),
    lastSha256: String(next?.lastSha256 || ''),
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLOUDFLARE_SYNC_CONFIG_KEY, JSON.stringify(clean));
    }
  } catch (err) {
    console.warn('[BharatGST] Could not persist cloud sync config to localStorage:', err?.message || err);
  }
  return clean;
}

function buildHeaders(cfg, extra = {}) {
  return {
    ...(cfg?.tenantId ? { 'X-Tenant-Id': cfg.tenantId } : {}),
    ...(cfg?.tenantSecret ? { 'X-Tenant-Secret': cfg.tenantSecret } : {}),
    ...(cfg?.bearerToken ? { Authorization: `Bearer ${cfg.bearerToken}` } : {}),
    ...extra,
  };
}

function resolveBase(cfg) {
  return String(cfg?.endpointUrl || '').trim().replace(/\/+$/, '');
}

export async function checkCloudflareStackHealth(cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const resp = await fetchImpl(`${base}/api/cloud/health`, {
    method: 'GET',
    headers: buildHeaders(cfg),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `Cloudflare health check failed (HTTP ${resp.status})`);
  }
  return data;
}

export async function initCloudflareD1Schema(cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const resp = await fetchImpl(`${base}/api/cloud/init-db`, {
    method: 'POST',
    headers: buildHeaders(cfg, { 'Content-Type': 'application/json' }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `D1 table initialization failed (HTTP ${resp.status})`);
  }
  return data;
}

export async function pushWorkspaceToD1(snapshot, cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const resp = await fetchImpl(`${base}/api/cloud/sync`, {
    method: 'POST',
    headers: buildHeaders(cfg, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      tenantId: cfg?.tenantId || 'default-firm',
      schemaVersion: '6.1.0',
      snapshot,
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `D1 sync push failed (HTTP ${resp.status})`);
  }
  return data;
}

export async function pullWorkspaceFromD1(cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const tenant = encodeURIComponent(cfg?.tenantId || 'default-firm');
  const resp = await fetchImpl(`${base}/api/cloud/sync?tenantId=${tenant}`, {
    method: 'GET',
    headers: buildHeaders(cfg),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `D1 sync pull failed (HTTP ${resp.status})`);
  }
  return data;
}

export async function uploadBackupToR2(filename, content, cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const safeName = encodeURIComponent(String(filename || 'backup.json').replace(/[^a-zA-Z0-9._-]+/g, '_'));
  const body = typeof content === 'string' ? content : JSON.stringify(content);
  const resp = await fetchImpl(`${base}/api/cloud/r2/${safeName}`, {
    method: 'PUT',
    headers: buildHeaders(cfg, { 'Content-Type': 'application/octet-stream' }),
    body,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `R2 upload failed (HTTP ${resp.status})`);
  }
  return data;
}

export async function listR2Backups(cfg = {}, fetchImpl = fetch) {
  const base = resolveBase(cfg);
  const tenant = encodeURIComponent(cfg?.tenantId || 'default-firm');
  const resp = await fetchImpl(`${base}/api/cloud/r2-list?tenantId=${tenant}`, {
    method: 'GET',
    headers: buildHeaders(cfg),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || `R2 list failed (HTTP ${resp.status})`);
  }
  return data.objects || [];
}

/**
 * Estimates whether a project stays comfortably inside Cloudflare's $0/month free tier.
 */
export function estimateCloudflareFreeTierUsage({
  dailyApiRequests = 2500,
  dailyD1Reads = 20000,
  dailyD1Writes = 1500,
  d1StorageMb = 120,
  r2StorageGb = 1.5,
  dailyWorkersAiPrompts = 80,
} = {}) {
  const pct = (used, limit) => Math.min(999, Math.round((Math.max(0, Number(used) || 0) / limit) * 1000) / 10);

  const workerPct = pct(dailyApiRequests, 100000);
  const d1ReadPct = pct(dailyD1Reads, 5000000);
  const d1WritePct = pct(dailyD1Writes, 100000);
  const d1StoragePct = pct(d1StorageMb, 5120);
  const r2StoragePct = pct(r2StorageGb, 10);
  // ~110 neurons per average Llama 3.3 / Scout prompt-completion pair
  const estimatedNeurons = Math.max(0, Number(dailyWorkersAiPrompts) || 0) * 110;
  const workersAiPct = pct(estimatedNeurons, 10000);

  const staysWithinFreeTier =
    workerPct <= 100 &&
    d1ReadPct <= 100 &&
    d1WritePct <= 100 &&
    d1StoragePct <= 100 &&
    r2StoragePct <= 100 &&
    workersAiPct <= 100;

  return {
    staysWithinFreeTier,
    estimatedMonthlyCostUsd: staysWithinFreeTier ? 0 : 5,
    metrics: {
      workerPct,
      d1ReadPct,
      d1WritePct,
      d1StoragePct,
      r2StoragePct,
      workersAiPct,
    },
  };
}

#!/usr/bin/env node
// ============================================================================
// Website-security regression checks for heuristic request filtering, best-effort
// per-instance limits, origin checks, tenant ownership, payload limits, sanitization,
// and configured browser/HTTP security headers. These tests are not a penetration test.
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  inspectWafRequest,
  createIpRateLimiter,
  isTrustedOrigin,
  buildSecurityHeaders,
  sanitizeJsonObject,
  isReservedSharedTenant,
  isDangerousNavigationUrl,
} from '../src/utils/websiteSecurityShield.js';
import middleware from '../middleware.js';
import { handleVercelApi } from '../api/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMockRes() {
  const headers = new Map();
  let statusCode = 200;
  let rawBody = '';
  return {
    get statusCode() { return statusCode; },
    set statusCode(v) { statusCode = v; },
    setHeader(k, v) { headers.set(String(k).toLowerCase(), String(v)); },
    getHeader(k) { return headers.get(String(k).toLowerCase()); },
    end(chunk = '') {
      rawBody = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '');
    },
    json() { return rawBody ? JSON.parse(rawBody) : null; },
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('\n=== Website Security Regression Suite (not a penetration test) ===');

// 1. WAF Exploit, Scanner, SQLi, XSS, SSRF & Traversal Blocking
await test('Heuristic request filter blocks the tested probe paths, payload patterns and scanner UAs', () => {
  for (const badUrl of [
    'https://bharat-gst-free-billing.vercel.app/.env',
    'https://bharat-gst-free-billing.vercel.app/.git/config',
    'https://bharat-gst-free-billing.vercel.app/wp-admin/setup-config.php',
    'https://bharat-gst-free-billing.vercel.app/phpmyadmin/index.php',
    'https://bharat-gst-free-billing.vercel.app/assets/%2e%2e/%2e%2e/etc/passwd',
    'https://bharat-gst-free-billing.vercel.app/?q=<script>alert(1)</script>',
    'https://bharat-gst-free-billing.vercel.app/?id=1%20UNION%20SELECT%20*%20FROM%20information_schema.tables',
    'https://bharat-gst-free-billing.vercel.app/?url=http://169.254.169.254/latest/meta-data/',
  ]) {
    const res = middleware(new Request(badUrl, { headers: { accept: 'text/html' } }));
    assert.ok(res instanceof Response, `Expected WAF block for ${badUrl}`);
    assert.equal(res.status, 403, `Expected 403 for ${badUrl}`);
  }

  // Scanner User-Agent blocked
  const scannerRes = middleware(new Request('https://bharat-gst-free-billing.vercel.app/', {
    headers: { 'user-agent': 'sqlmap/1.8.2#stable (https://sqlmap.org)' },
  }));
  assert.equal(scannerRes.status, 403);

  // TRACE verb blocked with 405
  assert.equal(inspectWafRequest({ method: 'TRACE', pathname: '/' }).status, 405);

  // Legitimate app navigation & Hinglish search pass cleanly
  const legitRes = middleware(new Request('https://bharat-gst-free-billing.vercel.app/?view=new', {
    headers: { 'user-agent': 'Mozilla/5.0 Chrome/131.0', accept: 'text/html' },
  }));
  assert.equal(legitRes, undefined);
});

// 2. Trusted-Origin CORS & Cross-Origin Mutation Blocking
await test('Strict Origin Allowlist permits official hosts and blocks evil cross-origin mutations', async () => {
  assert.equal(isTrustedOrigin('https://bharat-gst-free-billing.vercel.app'), true);
  assert.equal(isTrustedOrigin('https://abhishekagrahari307-max.github.io'), true);
  assert.equal(isTrustedOrigin('http://localhost:5173'), true);
  assert.equal(isTrustedOrigin('https://evil-phishing-site.com'), false);
  assert.equal(isTrustedOrigin('https://bharat-gst-free-billing.vercel.app.evil.com'), false);
  assert.equal(isTrustedOrigin('null'), false);

  // Edge blocks cross-origin POST from untrusted origin
  const edgeBlock = middleware(new Request('https://bharat-gst-free-billing.vercel.app/api/cloud/sync', {
    method: 'POST',
    headers: { origin: 'https://evil-phishing-site.com', 'content-type': 'application/json' },
    body: '{}',
  }));
  assert.equal(edgeBlock.status, 403);

  // Serverless API also blocks untrusted Origin header directly
  const apiRes = createMockRes();
  await handleVercelApi(
    { method: 'POST', url: '/api/cloud/sync', headers: { origin: 'https://evil-phishing-site.com' }, body: '{}' },
    apiRes,
    { env: {} }
  );
  assert.equal(apiRes.statusCode, 403);
});

// 3. Per-IP Sliding-Window Rate Limiter Isolation
await test('In-memory per-IP limiter applies a local sliding window without affecting other keys', () => {
  let now = 5_000_000;
  const limiter = createIpRateLimiter({ maxRequests: 3, windowMs: 60_000, nowFn: () => now });
  assert.equal(limiter.consume('203.0.113.9').allowed, true);
  assert.equal(limiter.consume('203.0.113.9').allowed, true);
  assert.equal(limiter.consume('203.0.113.9').allowed, true);
  const fourth = limiter.consume('203.0.113.9');
  assert.equal(fourth.allowed, false);
  assert.ok(fourth.retryAfterSec > 0);

  // Another legitimate shopkeeper IP is 100% unaffected!
  assert.equal(limiter.consume('198.51.100.42').allowed, true);

  // Auto-recovers after window expires
  now += 61_000;
  assert.equal(limiter.consume('203.0.113.9').allowed, true);
});

// 4. Zero-Trust Per-Tenant Cryptographic Ownership Lock (TOFU HMAC-SHA256)
await test('Per-Tenant Ownership Lock blocks default-firm abuse and protects locked firms from impersonation', async () => {
  const tenantsDb = new Map();
  const snapshotsDb = new Map();

  const mockSupabase = async (url, init = {}) => {
    const u = new URL(url);
    if (u.pathname.endsWith('/rest/v1/tenants') && (!init.method || init.method === 'GET')) {
      const eq = (u.searchParams.get('tenant_id') || '').replace(/^eq\./, '');
      const row = tenantsDb.get(eq);
      return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
    }
    if (u.pathname.endsWith('/rest/v1/tenants') && init.method === 'POST') {
      const rows = JSON.parse(init.body);
      for (const r of rows) {
        const prev = tenantsDb.get(r.tenant_id) || {};
        tenantsDb.set(r.tenant_id, { ...prev, ...r });
      }
      return new Response('', { status: 201 });
    }
    if (u.pathname.endsWith('/rest/v1/sync_snapshots') && (!init.method || init.method === 'GET')) {
      const eq = (u.searchParams.get('tenant_id') || '').replace(/^eq\./, '');
      const row = snapshotsDb.get(eq);
      return new Response(JSON.stringify(row ? [row] : []), { status: 200 });
    }
    if (u.pathname.endsWith('/rest/v1/sync_snapshots') && init.method === 'POST') {
      const rows = JSON.parse(init.body);
      for (const r of rows) snapshotsDb.set(r.tenant_id, r);
      return new Response('', { status: 201 });
    }
    return new Response('[]', { status: 200 });
  };

  const env = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'top-secret-service-key' };

  // 4a. Unauthenticated request to shared 'default-firm' is rejected (403)
  assert.equal(isReservedSharedTenant('default-firm'), true);
  const defRes = createMockRes();
  await handleVercelApi(
    { method: 'GET', url: '/api/cloud/sync?tenantId=default-firm', headers: {} },
    defRes,
    { env, fetchImpl: mockSupabase }
  );
  assert.equal(defRes.statusCode, 403);

  // 4b. Legitimate merchant claims 'firm-sharma-991a' with 256-bit X-Tenant-Secret
  const ownerSecret = 'bgs_9f8e7d6c5b4a392817263544556677889900aabbccddeeff';
  const claimRes = createMockRes();
  await handleVercelApi(
    {
      method: 'POST',
      url: '/api/cloud/sync',
      headers: { 'x-tenant-id': 'firm-sharma-991a', 'x-tenant-secret': ownerSecret },
      body: JSON.stringify({
        tenantId: 'firm-sharma-991a',
        snapshot: { bills: [{ id: 'b1', invoiceNumber: 'GST-101', total: 5900 }] },
      }),
    },
    claimRes,
    { env, fetchImpl: mockSupabase }
  );
  assert.equal(claimRes.statusCode, 200);
  assert.equal(claimRes.json().ownershipLocked, true);

  // 4c. Attacker who knows 'firm-sharma-991a' tries to read or overwrite WITHOUT owner's secret -> 403!
  const attackerRead = createMockRes();
  await handleVercelApi(
    { method: 'GET', url: '/api/cloud/sync?tenantId=firm-sharma-991a', headers: {} },
    attackerRead,
    { env, fetchImpl: mockSupabase }
  );
  assert.equal(attackerRead.statusCode, 403);

  const attackerWrongSecret = createMockRes();
  await handleVercelApi(
    {
      method: 'POST',
      url: '/api/cloud/sync',
      headers: { 'x-tenant-id': 'firm-sharma-991a', 'x-tenant-secret': 'bgs_wrong_secret_12345678901234567890' },
      body: JSON.stringify({ tenantId: 'firm-sharma-991a', snapshot: { bills: [] } }),
    },
    attackerWrongSecret,
    { env, fetchImpl: mockSupabase }
  );
  assert.equal(attackerWrongSecret.statusCode, 403);

  // 4d. Legitimate owner reads snapshot with matching X-Tenant-Secret -> 200 OK!
  const ownerRead = createMockRes();
  await handleVercelApi(
    {
      method: 'GET',
      url: '/api/cloud/sync?tenantId=firm-sharma-991a',
      headers: { 'x-tenant-secret': ownerSecret },
    },
    ownerRead,
    { env, fetchImpl: mockSupabase }
  );
  assert.equal(ownerRead.statusCode, 200);
  assert.equal(ownerRead.json().snapshot.bills[0].invoiceNumber, 'GST-101');
});

// 5. Payload Size Cap (413) & Prototype Pollution Sanitizer
await test('Serverless enforces 413 Payload Too Large and strips __proto__ / constructor keys', async () => {
  const rawPoison = JSON.parse('{"safe":1,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"hacked":true}}}}');
  const cleaned = sanitizeJsonObject(rawPoison);
  assert.equal(cleaned.safe, 1);
  assert.equal(({}).polluted, undefined);
  assert.equal(({}).hacked, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor'), false);

  // Oversized AI payload (> 64 KB) rejected with 413
  const hugeBody = JSON.stringify({ messages: [{ role: 'user', content: 'A'.repeat(80_000) }] });
  const bigRes = createMockRes();
  await handleVercelApi(
    { method: 'POST', url: '/api/ai/chat', headers: {}, body: hugeBody },
    bigRes,
    { env: {} }
  );
  assert.equal(bigRes.statusCode, 413);
});

// 6. Security Headers, CSP & Navigation Protocol Checks
await test('HSTS, X-Frame-Options, CSP connect-src/form-action & dangerous URI guards are enforced', async () => {
  const sec = buildSecurityHeaders();
  assert.match(sec['Strict-Transport-Security'], /max-age=63072000; includeSubDomains; preload/);
  assert.equal(sec['X-Content-Type-Options'], 'nosniff');
  assert.equal(sec['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(sec['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(isDangerousNavigationUrl('javascript:alert(document.cookie)'), true);
  assert.equal(isDangerousNavigationUrl('https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/'), false);

  const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(rootHtml.includes('https://abhishekagrahari307-max.github.io'), 'CSP must permit GitHub Mirror probe');
  assert.ok(rootHtml.includes("object-src  'none'"), 'CSP must block object-src');
  assert.ok(rootHtml.includes('form-action'), 'CSP must restrict form-action');

  const healthRes = createMockRes();
  await handleVercelApi({ method: 'GET', url: '/api/cloud/health', headers: {} }, healthRes, { env: {} });
  const hJson = healthRes.json();
  assert.equal(hJson.bindings.authProtected, true);
  assert.equal(hJson.security.wafActive, true);
  assert.equal(hJson.security.tenantOwnershipLock, true);
  assert.ok(healthRes.getHeader('strict-transport-security')?.includes('max-age=63072000'));

  // 7. Verify User Guide is bundled into dist/user-guide/ AND linked from WelcomeGuide & App
  assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'user-guide', 'index.html')), 'dist/user-guide/index.html must exist for Vercel');
  assert.ok(fs.existsSync(path.join(ROOT, 'dist', 'user-guide', 'first-run.html')), 'dist/user-guide/first-run.html must exist for Vercel');
  const welcomeSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'WelcomeGuide.jsx'), 'utf8');
  assert.ok(welcomeSrc.includes('href="./user-guide/"'), 'WelcomeGuide must include direct ./user-guide/ link');
});

console.log(`\nALL ${passed} WEBSITE SECURITY SHIELD TESTS PASSED!\n`);

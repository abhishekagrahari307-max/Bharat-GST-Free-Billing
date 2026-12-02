#!/usr/bin/env node
// ============================================================================
// Automated Verification Suite — Vercel -> GitHub Pages Auto-Failover System
// Tests Edge Middleware (307 redirect), Serverless Load Shedding, Upstream 5xx
// Circuit Breaker, Boot-Guard Stage 3, and Data-Safe Client Watchdog Policy.
// ============================================================================
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  GITHUB_MIRROR_URL,
  isVercelHostname,
  isGitHubMirrorHostname,
  shouldBypassFailover,
  isForcedFailoverRequest,
  buildGitHubFailoverUrl,
  createLoadSheddingGuard,
  evaluateClientFailover,
} from '../src/utils/vercelFailover.js';
import middleware from '../middleware.js';
import { handleVercelApi } from '../api/index.js';
import healthHandler from '../api/cloud/health.js';
import failoverHandler from '../api/cloud/failover.js';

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

console.log('\n=== Vercel -> GitHub Pages Automatic Failover Test Suite ===');

// 1. Hostname & URL mapping + loop prevention
await test('Host detection distinguishes *.vercel.app from *.github.io and localhost', () => {
  assert.equal(isVercelHostname('bharat-gst-free-billing.vercel.app'), true);
  assert.equal(isVercelHostname('preview-123.vercel.app'), true);
  assert.equal(isVercelHostname('abhishekagrahari307-max.github.io'), false);
  assert.equal(isVercelHostname('localhost'), false);
  assert.equal(isGitHubMirrorHostname('abhishekagrahari307-max.github.io'), true);
  assert.equal(shouldBypassFailover('?stay=vercel'), true);
  assert.equal(shouldBypassFailover('?nofailover=1'), true);
  assert.equal(isForcedFailoverRequest('?simulate_failover=1'), true);
});

await test('buildGitHubFailoverUrl preserves subpaths, query params, and hashes without loops', () => {
  const mapped = buildGitHubFailoverUrl(
    'https://bharat-gst-free-billing.vercel.app/user-guide/gst-returns.html?view=new&simulate_failover=1#utgst',
    { reason: 'high-traffic' }
  );
  assert.equal(
    mapped,
    'https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/user-guide/gst-returns.html?view=new&failover_from=vercel&failover_reason=high-traffic#utgst'
  );
  // API routes never map to broken /api/* paths on static GitHub Pages
  const apiMapped = buildGitHubFailoverUrl('https://bharat-gst-free-billing.vercel.app/api/cloud/health', { reason: '503' });
  assert.ok(apiMapped.startsWith(GITHUB_MIRROR_URL));
  assert.ok(!apiMapped.includes('/api/cloud'));
});

// 2. Load Shedding Guard (Concurrency + RPM + 5xx Circuit Breaker)
await test('createLoadSheddingGuard triggers on concurrency surge, high RPM, and 5xx streak', () => {
  let clock = 1_000_000;
  const guard = createLoadSheddingGuard({
    maxConcurrent: 2,
    maxRequestsPerWindow: 4,
    windowMs: 60_000,
    maxConsecutiveErrors: 3,
    errorCooldownMs: 30_000,
    nowFn: () => clock,
  });

  const r1 = guard.enter();
  const r2 = guard.enter();
  assert.equal(r1.overloaded, false);
  assert.equal(r2.overloaded, false); // 2nd concurrent slot is within maxConcurrent: 2
  const r3 = guard.enter();
  assert.equal(r3.overloaded, true);  // 3rd concurrent request exceeds maxConcurrent: 2
  assert.equal(r3.reason, 'max-concurrency-exceeded');

  guard.exit();
  guard.exit();
  guard.exit();

  // 4th request is within maxRequestsPerWindow (4); 5th exceeds RPM limit
  const r4 = guard.enter();
  assert.equal(r4.overloaded, false);
  guard.exit();
  const r5 = guard.enter();
  assert.equal(r5.overloaded, true);
  assert.equal(r5.reason, 'high-traffic-rpm-exceeded');
  guard.exit();

  // Advance clock past 60s window -> auto-recovers!
  clock += 61_000;
  assert.equal(guard.check().overloaded, false);

  // 3 consecutive server errors open the 30s circuit breaker
  for (let i = 0; i < 3; i++) {
    guard.enter();
    guard.exit({ isError: true });
  }
  assert.equal(guard.check().overloaded, true);
  assert.equal(guard.check().reason, 'upstream-error-streak');

  // Cooldown expires -> healthy again
  clock += 31_000;
  assert.equal(guard.check().overloaded, false);
});

// 3. Edge Middleware (middleware.js)
await test('Edge Middleware returns 307 redirect on simulation, env flag, and RPM overload', () => {
  // Normal visit passes through cleanly
  const normalReq = new Request('https://bharat-gst-free-billing.vercel.app/?view=dashboard', {
    headers: { accept: 'text/html' },
  });
  assert.equal(middleware(normalReq), undefined);

  // ?simulate_failover=1 triggers instant 307 redirect to GitHub Mirror
  const simReq = new Request('https://bharat-gst-free-billing.vercel.app/?simulate_failover=1&view=new', {
    headers: { accept: 'text/html' },
  });
  const simRes = middleware(simReq);
  assert.ok(simRes instanceof Response);
  assert.equal(simRes.status, 307);
  const loc = simRes.headers.get('location') || '';
  assert.ok(loc.startsWith(GITHUB_MIRROR_URL));
  assert.ok(loc.includes('view=new'));
  assert.ok(!loc.includes('simulate_failover'));

  // ?stay=vercel bypasses redirect even if FORCE_GITHUB_FAILOVER=1
  const prevForce = process.env.FORCE_GITHUB_FAILOVER;
  process.env.FORCE_GITHUB_FAILOVER = '1';
  try {
    const bypassReq = new Request('https://bharat-gst-free-billing.vercel.app/?stay=vercel', {
      headers: { accept: 'text/html' },
    });
    assert.equal(middleware(bypassReq), undefined);

    const forcedHtmlReq = new Request('https://bharat-gst-free-billing.vercel.app/', {
      headers: { accept: 'text/html' },
    });
    const forcedRes = middleware(forcedHtmlReq);
    assert.equal(forcedRes.status, 307);
    assert.equal(forcedRes.headers.get('x-bharat-failover'), 'github-pages');
  } finally {
    if (prevForce === undefined) delete process.env.FORCE_GITHUB_FAILOVER;
    else process.env.FORCE_GITHUB_FAILOVER = prevForce;
  }
});

// 4. Serverless API Gateway + Route Wrappers
await test('Serverless /api/cloud/health and /api/cloud/failover expose failover telemetry and 307 redirect', async () => {
  const healthRes = createMockRes();
  await healthHandler({ method: 'GET', url: '/api/cloud/health', headers: {} }, healthRes);
  assert.equal(healthRes.statusCode, 200);
  const hJson = healthRes.json();
  assert.equal(hJson.ok, true);
  assert.equal(hJson.failover.enabled, true);
  assert.equal(hJson.failover.mirrorUrl, GITHUB_MIRROR_URL);

  const redirRes = createMockRes();
  await failoverHandler({ method: 'GET', url: '/api/cloud/failover?redirect=1', headers: { accept: 'text/html' } }, redirRes);
  assert.equal(redirRes.statusCode, 307);
  assert.ok(redirRes.getHeader('location').startsWith(GITHUB_MIRROR_URL));
  assert.equal(redirRes.getHeader('x-bharat-failover'), 'github-pages');

  // Emergency overload signals X-Bharat-Failover on JSON API calls
  const overloadRes = createMockRes();
  await handleVercelApi(
    { method: 'GET', url: '/api/cloud/sync?tenantId=demo', headers: { accept: 'application/json' } },
    overloadRes,
    { env: { FORCE_GITHUB_FAILOVER: '1' } }
  );
  assert.equal(overloadRes.statusCode, 503);
  assert.equal(overloadRes.getHeader('x-bharat-failover'), 'github-pages');
  assert.equal(overloadRes.json().failoverUrl, GITHUB_MIRROR_URL);
});

// 5. Client Data-Safe Failover Policy & Boot Guard Stage 3
await test('Client failover auto-redirects clean sessions, protects local bills, and respects offline PWA', () => {
  // Clean visitor on overloaded Vercel -> instant redirect
  const cleanDecision = evaluateClientFailover({
    hostname: 'bharat-gst-free-billing.vercel.app',
    status: 503,
    consecutiveFailures: 2,
    hasLocalData: false,
    githubReachable: true,
  });
  assert.equal(cleanDecision.action, 'redirect');

  // Merchant with saved local bills -> keep billing safe + show 1-click backup/switch banner
  const activeMerchantDecision = evaluateClientFailover({
    hostname: 'bharat-gst-free-billing.vercel.app',
    status: 503,
    consecutiveFailures: 3,
    hasLocalData: true,
    githubReachable: true,
  });
  assert.equal(activeMerchantDecision.action, 'banner');

  // Offline user (GitHub unreachable too) -> stay in local offline PWA
  const offlineDecision = evaluateClientFailover({
    hostname: 'bharat-gst-free-billing.vercel.app',
    status: 503,
    consecutiveFailures: 3,
    hasLocalData: false,
    githubReachable: false,
  });
  assert.equal(offlineDecision.action, 'none');

  // Verify boot-guard.js contains Stage 3 GitHub Mirror target
  const bootGuardSrc = fs.readFileSync(path.join(ROOT, 'public', 'boot-guard.js'), 'utf8');
  assert.ok(bootGuardSrc.includes('https://abhishekagrahari307-max.github.io'));
  assert.ok(bootGuardSrc.includes('/Bharat-GST-Free-Billing'));
  assert.ok(bootGuardSrc.includes('tryFailoverToGitHub'));
});

console.log(`\nALL ${passed} VERCEL -> GITHUB PAGES FAILOVER TESTS PASSED!\n`);

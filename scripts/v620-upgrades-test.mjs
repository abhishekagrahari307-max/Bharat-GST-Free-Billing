import assert from 'node:assert/strict';
import {
  checkDuplicateFileImport,
  readFileContentSample,
  recordFileImport,
} from '../src/utils/fileFingerprintGuard.js';
import { runSafeAppCacheRepair } from '../src/utils/safeCacheRepair.js';
import { queryOfflineMunimRag } from '../src/utils/lexicalRagEngine.js';
import { FREE_AI_MODELS, invokeFreeAiChat } from '../src/utils/freeAiModels.js';
import { playWelcomeVoice } from '../src/utils/welcomeSound.js';
import { TOUR_STEPS } from '../src/utils/guidedTour.js';
import { createBrowserClientStore, isClientApiUnavailable, mergeBrowserAndServerClients } from '../src/utils/browserClientStore.js';
import { parseClientContactText, parseVCardContact } from '../src/utils/clientDataCapture.js';
import { createClientPersistence } from '../src/utils/clientPersistence.js';
import {
  DownloadSizeLimitError,
  fetchJsonBounded,
  getAiDailyQuotaStatus,
  isAllowedExternalUrl,
  isAllowedRequestUrl,
  readResponseTextBounded,
  recordAiQuotaUsage,
  setAiDailyQuotaLimit,
} from '../src/utils/networkAndQuotaGuard.js';

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed += 1;
  console.log(`✓ ${name}`);
};

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.has(key) ? storage.get(key) : null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
  key: (index) => [...storage.keys()][index] ?? null,
  get length() { return storage.size; },
};

await test('content fingerprint catches a renamed duplicate with matching content', async () => {
  storage.clear();
  const blob = new Blob(['GSTR2B sample payload with GST invoice details']);
  const file = { name: 'statement.json', size: blob.size, lastModified: 10, slice: blob.slice.bind(blob) };
  const sample = await readFileContentSample(file);
  recordFileImport(file, { scope: 'gstr-2b', contentSample: sample, summary: 'test' });
  const renamed = { ...file, name: 'renamed.json', lastModified: 99 };
  const nextSample = await readFileContentSample(renamed);
  assert.equal(checkDuplicateFileImport(renamed, { scope: 'gstr-2b', contentSample: nextSample }).isDuplicate, true);
});

await test('safe cache repair protects durable keys and the active invoice draft', async () => {
  const local = new Map([
    ['bharat_update_snooze_demo', 'soon'],
    ['gst_savedBills', 'durable'],
  ]);
  const session = new Map([
    ['gst_invoiceDraft', '{"unsaved":true}'],
    ['gst_settingsTab', 'section-updates'],
  ]);
  let deleted = 0;
  let unregistered = 0;
  const report = await runSafeAppCacheRepair({
    caches: { keys: async () => ['workbox-a', 'app-v1'], delete: async () => { deleted += 1; return true; } },
    serviceWorker: { getRegistrations: async () => [{ unregister: async () => { unregistered += 1; return true; } }] },
    localStorage: {
      getItem: (key) => local.get(key) ?? null,
      removeItem: (key) => local.delete(key),
      key: (i) => [...local.keys()][i] ?? null,
      get length() { return local.size; },
    },
    sessionStorage: {
      getItem: (key) => session.get(key) ?? null,
      setItem: (key, value) => session.set(key, value),
      clear: () => session.clear(),
      get length() { return session.size; },
    },
  });
  assert.equal(deleted, 2);
  assert.equal(unregistered, 1);
  assert.equal(local.has('bharat_update_snooze_demo'), false);
  assert.equal(local.get('gst_savedBills'), 'durable');
  assert.equal(session.get('gst_invoiceDraft'), '{"unsaved":true}');
  assert.equal(report.durableRecordsProtected, true);
});

await test('offline Munim retrieval returns grounded GST sources without network access', () => {
  const result = queryOfflineMunimRag('GSTR-2B ITC claim', { helpIndexEntries: [['gst-returns#gstr-2b', 'GSTR-2B Reconciliation']], limit: 3 });
  assert.ok(result.sources.length > 0);
  assert.match(result.answer, /Section 16|GSTR-2B/i);
});

await test('guided tour has five narrated English/Hinglish steps and app targets', () => {
  assert.equal(TOUR_STEPS.length, 5);
  for (const step of TOUR_STEPS) {
    assert.ok(step.selector);
    assert.ok(step.title);
    assert.ok(step.bodyEn && step.bodyHi);
  }
});

await test('hosted client records save locally and remain available after reload', () => {
  const values = new Map();
  const browserStore = createBrowserClientStore({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  }, { now: () => '2026-12-03T00:00:00.000Z', makeId: () => 'cli-local-1' });
  const saved = browserStore.save({ name: 'Ravi Store', phone: '9876543210' });
  assert.equal(saved.localOnly, true);
  assert.equal(createBrowserClientStore({ getItem: (key) => values.get(key) }).list()[0].phone, '9876543210');
  assert.equal(isClientApiUnavailable(Object.assign(new Error('Unknown API endpoint'), { status: 404 })), true);
  assert.equal(isClientApiUnavailable(Object.assign(new Error('server failed'), { status: 500 })), false);
  assert.deepEqual(mergeBrowserAndServerClients([{ id: 'server', name: 'Ravi Store' }], [{ name: ' ravi  store ', city: 'Lucknow' }])[0].city, 'Lucknow');
  browserStore.remove('cli-local-1');
  assert.equal(browserStore.list().length, 0);
});

await test('client details autofill parses voice, contact-card text, and VCF records', () => {
  const spoken = parseClientContactText('Client name Ravi Sharma phone 9876543210 email ravi@example.in GSTIN 09ABCDE1234F1Z5 address 12 Hazratganj city Lucknow state Uttar Pradesh pin 226001');
  assert.equal(spoken.name, 'Ravi Sharma');
  assert.equal(spoken.phone, '9876543210');
  assert.equal(spoken.email, 'ravi@example.in');
  assert.equal(spoken.gstin, '09ABCDE1234F1Z5');
  assert.equal(spoken.pin, '226001');
  const scanned = parseClientContactText('Sharma Traders\nPhone: 9876543210\nEmail: info@sharma.in\nGSTIN: 09ABCDE1234F1Z5');
  assert.equal(scanned.name, 'Sharma Traders');
  assert.equal(scanned.email, 'info@sharma.in');
  const vcard = parseVCardContact('BEGIN:VCARD\nFN:Ravi Sharma\nTEL;TYPE=CELL:+919876543210\nEMAIL:ravi@example.in\nEND:VCARD');
  assert.equal(vcard.name, 'Ravi Sharma');
  assert.equal(vcard.phone, '+919876543210');
  const hindi = parseClientContactText('ग्राहक का नाम: रवि शर्मा\nफोन: ९८७६५४३२१०\nपिन कोड: २२६००१');
  assert.equal(hindi.name, 'रवि शर्मा');
  assert.equal(hindi.phone, '9876543210');
  assert.equal(hindi.pin, '226001');
});

await test('client CRUD falls back on unsupported hosted API and surfaces server errors', async () => {
  const values = new Map();
  let unavailable = true;
  const persistence = createClientPersistence({
    storage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
    },
    apiFetch: async (_url, options = {}) => {
      if (unavailable) throw Object.assign(new Error('Unknown API endpoint'), { status: 404 });
      throw Object.assign(new Error('temporary backend failure'), { status: 500 });
    },
  });
  const saved = await persistence.saveClient({ name: 'Hosted Shop', phone: '9876543210' });
  assert.equal(saved.localOnly, true);
  assert.equal((await persistence.getAllClients())[0].name, 'Hosted Shop');
  await persistence.deleteClient(saved.id);
  assert.equal((await persistence.getAllClients()).length, 0);
  unavailable = false;
  await assert.rejects(persistence.saveClient({ name: 'Must not be hidden' }), /temporary backend failure/);
});

await test('external URL protocol allowlist rejects script and protocol-relative URLs', () => {
  assert.equal(isAllowedExternalUrl('https://example.com/help'), true);
  assert.equal(isAllowedExternalUrl('mailto:help@example.com'), true);
  assert.equal(isAllowedExternalUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedRequestUrl('/api/cloud/health', 'https://app.example'), true);
  assert.equal(isAllowedRequestUrl('//evil.example/api'), false);
});

await test('bounded response reader rejects oversized streams', async () => {
  const response = new Response('x'.repeat(2048));
  await assert.rejects(readResponseTextBounded(response, 1024), DownloadSizeLimitError);
});

await test('bounded JSON request uses timeout-aware fetch wrapper and parses a valid response', async () => {
  const result = await fetchJsonBounded('/api/test', { method: 'GET' }, {
    timeoutMs: 1000,
    fetchImpl: async (_url, init) => {
      assert.ok(init.signal instanceof AbortSignal);
      return new Response(JSON.stringify({ ok: true, answer: 'bounded' }), { status: 200 });
    },
  });
  assert.equal(result.data.answer, 'bounded');
});

await test('daily AI free-tier quota resets by day and blocks at the configured cap', () => {
  storage.clear();
  setAiDailyQuotaLimit(10, new Date('2026-11-21T12:00:00Z'));
  const status = recordAiQuotaUsage({ calls: 10, estimatedTokens: 1234, now: new Date('2026-11-21T12:05:00Z') });
  assert.equal(status.exhausted, true);
  assert.equal(status.remaining, 0);
  assert.equal(getAiDailyQuotaStatus(new Date('2026-11-22T00:05:00Z')).used, 0);
});

await test('AI requests consume the daily guard and exhausted quota stops network calls', async () => {
  storage.clear();
  setAiDailyQuotaLimit(10);
  const model = FREE_AI_MODELS.find((entry) => entry.provider === 'groq');
  let networkCalls = 0;
  const response = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'Hello from test.' } }] }), { status: 200 });
  const answer = await invokeFreeAiChat({
    messages: [{ role: 'user', content: 'test prompt' }],
    settings: { provider: 'groq', model: model.id, apiKeys: { groq: 'test-key' } },
    fetchImpl: async (_url, init) => { networkCalls += 1; assert.ok(init.signal instanceof AbortSignal); return response(); },
  });
  assert.equal(answer.text, 'Hello from test.');
  assert.equal(getAiDailyQuotaStatus().used, 1);
  recordAiQuotaUsage({ calls: 9 });
  await assert.rejects(invokeFreeAiChat({
    messages: [{ role: 'user', content: 'blocked' }],
    settings: { provider: 'groq', model: model.id, apiKeys: { groq: 'test-key' } },
    fetchImpl: async () => { networkCalls += 1; return response(); },
  }), /Daily free AI allowance reached/);
  assert.equal(networkCalls, 1);
});

await test('selected browser welcome voice receives the personalized business greeting', () => {
  const previousWindow = globalThis.window;
  const previousUtterance = globalThis.SpeechSynthesisUtterance;
  const previousVoice = storage.get('bharatgst_preferred_voice_uri');
  const spoken = [];
  const selected = { voiceURI: 'voice-test-hi', name: 'Hindi Test Voice', lang: 'hi-IN' };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.window = {
    dispatchEvent() {},
    speechSynthesis: {
      cancel() {},
      getVoices: () => [selected],
      speak: (utterance) => spoken.push(utterance),
    },
  };
  storage.set('bharatgst_preferred_voice_uri', selected.voiceURI);
  assert.equal(playWelcomeVoice('Demo Grain Store', { force: true, style: 'hinglish' }), true);
  assert.match(spoken[0].text, /Demo Grain Store/);
  assert.equal(spoken[0].voice, selected);
  if (previousVoice === undefined) storage.delete('bharatgst_preferred_voice_uri');
  else storage.set('bharatgst_preferred_voice_uri', previousVoice);
  if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
  if (previousUtterance === undefined) delete globalThis.SpeechSynthesisUtterance;
  else globalThis.SpeechSynthesisUtterance = previousUtterance;
});

console.log(`v620-upgrades-test: ${passed} passed`);

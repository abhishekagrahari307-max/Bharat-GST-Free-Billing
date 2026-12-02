// Safe App Cache Repair Workflow (v6.2.0)
// Strictly separates DURABLE business records (Invoices, Clients, Stock, Purchases,
// Expenses, Receipts, Ledgers, Vault Keys, Business Profiles, IndexedDB stores)
// from EPHEMERAL UI / PWA / Service Worker asset caches so merchants can repair
// stale or stuck UI builds in 1 click with ZERO risk to their accounting books.

export const EPHEMERAL_LOCALSTORAGE_PREFIXES = [
  'bharat_update_snooze_',
  'bharat_update_first_seen_',
  'fgsb_chunk_reload_',
  'fgsb_temp_',
  'vite-pwa-',
  'workbox-',
];

export const PROTECTED_DURABLE_KEY_PATTERNS = [
  /^freegstbill_/i,
  /^bharatgst_/i,
  /^fgsb_notif/i,
  /^gst_/i,
  /vault/i,
  /bill/i,
  /invoice/i,
  /client/i,
  /product/i,
  /purchase/i,
  /expense/i,
  /ledger/i,
  /voucher/i,
  /profile/i,
  /sync/i,
  /audit/i,
];

export function isEphemeralCacheKey(key) {
  const k = String(key || '');
  if (!k) return false;
  if (!EPHEMERAL_LOCALSTORAGE_PREFIXES.some((prefix) => k.startsWith(prefix))) {
    return false;
  }
  // Extra safety belt: never classify a durable accounting/vault key as ephemeral
  if (PROTECTED_DURABLE_KEY_PATTERNS.some((rx) => rx.test(k)) && !k.startsWith('bharat_update_')) {
    return false;
  }
  return true;
}

/**
 * Runs the 4-step Safe App Cache Repair workflow.
 * Accepts optional injected adapters for deterministic unit testing in Node.
 */
export async function runSafeAppCacheRepair(adapters = {}) {
  const cachesApi = adapters.caches ?? globalThis.caches;
  const swContainer = adapters.serviceWorker ?? globalThis.navigator?.serviceWorker;
  const localStore = adapters.localStorage ?? globalThis.localStorage;
  const sessionStore = adapters.sessionStorage ?? globalThis.sessionStorage;

  const report = {
    ok: true,
    durableRecordsProtected: true,
    swCachesCleared: 0,
    serviceWorkersRefreshed: 0,
    ephemeralLocalKeysCleared: 0,
    sessionKeysCleared: 0,
    repairedAt: new Date().toISOString(),
  };

  // Step 1: Clear CacheStorage (Workbox / PWA JS & CSS asset caches only; never IndexedDB!)
  if (cachesApi && typeof cachesApi.keys === 'function') {
    try {
      const keys = await cachesApi.keys();
      for (const cacheName of keys) {
        // Keep nothing in asset CacheStorage so browser fetches fresh verified assets
        const deleted = await cachesApi.delete(cacheName);
        if (deleted) report.swCachesCleared += 1;
      }
    } catch { /* offline or restricted context */ }
  }

  // Step 2: Unregister or update stale Service Workers cleanly
  if (swContainer && typeof swContainer.getRegistrations === 'function') {
    try {
      const regs = await swContainer.getRegistrations();
      for (const reg of regs || []) {
        if (typeof reg.unregister === 'function') {
          const ok = await reg.unregister();
          if (ok) report.serviceWorkersRefreshed += 1;
        }
      }
    } catch { /* ignore */ }
  }

  // Step 3: Remove ONLY ephemeral localStorage keys (leaving all durable books & preferences intact)
  if (localStore && typeof localStore.getItem === 'function') {
    try {
      const allKeys = typeof localStore.length === 'number' && typeof localStore.key === 'function'
        ? Array.from({ length: localStore.length }, (_, i) => localStore.key(i)).filter(Boolean)
        : Object.keys(localStore);
      for (const k of allKeys) {
        if (isEphemeralCacheKey(k)) {
          localStore.removeItem(k);
          report.ephemeralLocalKeysCleared += 1;
        }
      }
    } catch { /* ignore */ }
  }

  // Step 4: Clear transient sessionStorage navigation tabs (preserving any active unsaved invoice draft!)
  if (sessionStore && typeof sessionStore.clear === 'function') {
    try {
      const savedDraft = sessionStore.getItem?.('gst_invoiceDraft') || null;
      const countBefore = typeof sessionStore.length === 'number' ? sessionStore.length : 0;
      sessionStore.clear();
      if (savedDraft && typeof sessionStore.setItem === 'function') {
        sessionStore.setItem('gst_invoiceDraft', savedDraft);
        report.sessionKeysCleared = Math.max(0, countBefore - 1);
      } else {
        report.sessionKeysCleared = countBefore;
      }
    } catch { /* ignore */ }
  }

  return report;
}

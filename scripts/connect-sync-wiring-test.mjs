import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [hub, app, invoice, enterprise, storefront] = await Promise.all([
  readFile(new URL('../src/components/ConnectAndSyncHub.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/InvoiceGenerator.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/EnterpriseAiHub.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/ServerlessB2BStorefront.jsx', import.meta.url), 'utf8'),
]);

assert.match(hub, /const ctrl = new WebRtcP2pController\(\);[\s\S]*?ctrl\.startHost\(\{[\s\S]*?getCatalog:[\s\S]*?onInvoiceReceived:/, 'P2P Host passes callbacks into the documented startHost options');
assert.match(hub, /buildP2pPairingUrl\(baseUrl, creds\)/, 'P2P QR uses the documented credentials object');
assert.match(hub, /buildP2pPairingUrl\(baseUrl, hostCreds\)/, 'Copy Pair Link uses the documented credentials object');
assert.match(hub, /function disposeP2pController\(controller\)[\s\S]*?typeof controller\?\.destroy === 'function'[\s\S]*?typeof controller\?\.disconnectAll === 'function'/,
  'Hub cleanup supports both current destroy() and older disconnectAll() controller APIs');
assert.match(await readFile(new URL('../src/utils/webrtcP2pSync.js', import.meta.url), 'utf8'), /destroy\(\) \{\s*this\.disconnectAll\(\);/,
  'WebRtcP2pController exposes the cleanup method used by the hub');
assert.match(hub, /ctrl\.connectToHost\(\{[\s\S]*?hostRoomId:[\s\S]*?onCatalogReceived:[\s\S]*?onAckReceived:/, 'P2P client uses the documented connect options and callback names');
assert.match(hub, /onInvoiceReceived:\s*async \(billPayload\) => \{[\s\S]*?saveBill\(counterBill\)/, 'Incoming P2P bills are normalized to the app storage schema before saving');
assert.match(hub, /saveBackupSettings\(\{ autoSyncLocalFolder: true \}\)/, 'Selecting and successfully writing a folder enables the global live-folder mirror');
assert.match(hub, /recordBackupCompleted\(\{\s*kind: 'pc-folder'/, 'Folder backup writes the expected backup-history kind');
assert.match(hub, /buildShareableB2bCatalogHtml\(products, ownerProfile/, 'Offline B2B download passes products and profile with the correct argument shape');
assert.match(hub, /rate-list snapshot[\s\S]*?share किया हुआ link अपने-आप आपकी inventory से refresh नहीं होता/, 'WhatsApp link is honestly labelled as a snapshot');
assert.match(enterprise, /parseTallyXmlMigration[\s\S]*?setMigrationPreview/, 'Tally XML is parsed to a reviewable migration preview before commit');
assert.match(enterprise, /for \(const v of migrationPreview\.vouchers\)[\s\S]*?saveBill\(v\)/, 'Reviewed Tally/Vyapar vouchers are persisted into bills');
assert.match(enterprise, /onUseScaleWeight\(capturedWeight\)/, 'Captured scale weight can be explicitly handed to invoice entry');
assert.match(app, /gst_pendingScaleWeight[\s\S]*?handleNewInvoice\(\)/, 'Scale reading is stored before opening a new invoice');
assert.match(invoice, /gst_pendingScaleWeight[\s\S]*?quantity: weightKg, unit: 'kg'/, 'New blank invoice consumes the pending reading into quantity and unit');
assert.match(invoice, /const resetActionsStart = \(\) => \{ actions\.scrollLeft = 0; \}/, 'Mobile invoice toolbar resets to the leading actions instead of reopening mid-row');
assert.match(storefront, /Math\.round\(\(taxable \* Number\(it\.g \|\| 0\) \/ 100 \+ Number\.EPSILON\) \* 100\) \/ 100/, 'B2B order GST is rounded to currency precision per line');
console.log('Connect, storefront, folder backup and hardware wiring tests passed.');

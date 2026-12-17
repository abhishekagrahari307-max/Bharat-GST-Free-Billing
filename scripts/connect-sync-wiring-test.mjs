import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [hub, app, invoice, enterprise, storefront, newFunctions, catalog, css, scrollMotion] = await Promise.all([
  readFile(new URL('../src/components/ConnectAndSyncHub.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/InvoiceGenerator.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/EnterpriseAiHub.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/ServerlessB2BStorefront.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/NewFunctionsAndSyncHub.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/newFunctionsCatalog.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/ScrollMotionLayer.jsx', import.meta.url), 'utf8'),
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
assert.match(enterprise, /6-Digit Security PIN/, 'All New Functions P2P host labels match the controller’s six-digit PIN');
assert.match(enterprise, /!\/\^\\d\{6\}\$\/.test\(pin\)/, 'All New Functions P2P client blocks malformed or outdated four-digit PINs');
assert.match(enterprise, /id: invoiceNumber,[\s\S]*?saveBill\(normalizedBill\)/, 'All New Functions P2P host normalizes incoming orders for bill persistence');
assert.match(newFunctions, /onClick=\{\(\) => handleSelectCard\(card\)\}/, 'Function cards are clickable controls');
assert.match(newFunctions, /className=\{`function-card\$\{isSelected \? ' is-active' : ''\}/, 'Function cards expose selected and shortcut visual states');
assert.match(newFunctions, /aria-pressed=\{isShortcut \? undefined : isSelected\}/, 'Workspace cards expose their selected state to assistive technology');
assert.match(css, /\.function-card:focus-visible[\s\S]*?prefers-reduced-motion: reduce[\s\S]*?\.function-card/, 'Function cards have keyboard focus and reduced-motion styling');
assert.match(css, /@media \(max-width: 520px\)[\s\S]*?\.function-card-grid \{ grid-template-columns: minmax\(0, 1fr\)/, 'Function cards collapse cleanly to one column on narrow phones');
assert.match(app, /import ScrollMotionLayer from '\.\/components\/ScrollMotionLayer'/, 'The scroll motion layer is wired into the app shell');
assert.match(scrollMotion, /new IntersectionObserver[\s\S]*?observer\.unobserve/, 'Scroll reveals are observed once and then disconnected per item');
assert.match(scrollMotion, /document\.addEventListener\('scroll'[\s\S]*?requestAnimationFrame/, 'Reading progress updates passively without React rerendering on each scroll tick');
assert.match(scrollMotion, /prefers-reduced-motion: reduce/, 'Scroll reveals are skipped for users who request reduced motion');
assert.match(css, /html\[data-scroll-motion="on"\] \.motion-reveal:not\(\.motion-in-view\):not\(:focus-within\)/, 'Only offscreen reveal targets are initially hidden, with keyboard focus able to reveal them');
assert.match(newFunctions, /const handleSelectCard = \(card\) => \{[\s\S]*?setSelectedFn\(card\.id\)/, 'Selecting a function card opens its matching live workspace');
assert.match(newFunctions, /activeSection=\{selectedFn\}[\s\S]*?onSectionChange=\{setSelectedFn\}/, 'Selected enterprise module id is passed through to its live panel');
assert.match(catalog, /id: 'pulse',[\s\S]*?icon: Activity/, 'Business Pulse is registered as a selectable hub module');
assert.match(enterprise, /section === 'pulse'[\s\S]*?exportBusinessPulse/, 'Business Pulse renders its live panel and tracked CSV export action');
assert.doesNotMatch(enterprise, /4-digit Counter PIN|4-Digit PIN|4-digit PIN/, 'All New Functions does not show stale four-digit P2P instructions');
assert.match(enterprise, /for \(const v of migrationPreview\.vouchers\)[\s\S]*?saveBill\(v\)/, 'Reviewed Tally/Vyapar vouchers are persisted into bills');
assert.match(enterprise, /onUseScaleWeight\(capturedWeight\)/, 'Captured scale weight can be explicitly handed to invoice entry');
assert.match(app, /gst_pendingScaleWeight[\s\S]*?handleNewInvoice\(\)/, 'Scale reading is stored before opening a new invoice');
assert.match(invoice, /gst_pendingScaleWeight[\s\S]*?quantity: weightKg, unit: 'kg'/, 'New blank invoice consumes the pending reading into quantity and unit');
assert.match(invoice, /const resetActionsStart = \(\) => \{ actions\.scrollLeft = 0; \}/, 'Mobile invoice toolbar resets to the leading actions instead of reopening mid-row');
assert.match(storefront, /Math\.round\(\(taxable \* Number\(it\.g \|\| 0\) \/ 100 \+ Number\.EPSILON\) \* 100\) \/ 100/, 'B2B order GST is rounded to currency precision per line');
console.log('Connect, storefront, folder backup and hardware wiring tests passed.');

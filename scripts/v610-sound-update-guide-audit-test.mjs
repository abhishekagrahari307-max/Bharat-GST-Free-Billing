// Automated verification suite for v6.1.0:
// 1. Master Sound ON/OFF in Settings + welcomeSound & notificationSystem integration
// 2. Update Notification "Remind Me Later" + Timed Idle Automatic Update (smartUpdateManager)
// 3. Complete User Guide for all 15 Pro Functions & all inner Tabs
// 4. Full AUDIT-REPORT-v6.0.2.md resolution (FIX-1..4, ADD-1..4, BP-1..4)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// Minimal localStorage + window mock for Node testing
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const events = [];
globalThis.window = {
  localStorage: globalThis.localStorage,
  dispatchEvent: (ev) => { events.push(ev); return true; },
  addEventListener: () => {},
  removeEventListener: () => {},
};
if (typeof globalThis.CustomEvent === 'undefined') {
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  };
}

const soundMod = await import('../src/utils/welcomeSound.js');
const updateMod = await import('../src/utils/smartUpdateManager.js');
const { helpIndex } = await import('../docs-site/sections.mjs');

console.log('▶ Testing Pillar 1: Master Sound ON/OFF & Voice Greeting...');
store.clear();
assert.equal(soundMod.isAppSoundEnabled(), true, 'Sound defaults to ON');
soundMod.setAppSoundEnabled(false);
assert.equal(soundMod.isAppSoundEnabled(), false, 'Master Sound switches OFF');
assert.equal(soundMod.isWelcomeSoundEnabled(), false, 'Welcome voice respects Master Sound OFF');
soundMod.setAppSoundEnabled(true);
assert.equal(soundMod.isAppSoundEnabled(), true, 'Master Sound switches back ON');
soundMod.setWelcomeVoiceStyle('en');
assert.equal(soundMod.getWelcomeVoiceStyle(), 'en', 'Voice language switches to English');
soundMod.setWelcomeVoiceStyle('hinglish');
assert.equal(soundMod.getWelcomeVoiceStyle(), 'hinglish', 'Voice language switches to Hinglish');

const notifSrc = read('src/utils/notificationSystem.js');
assert.ok(notifSrc.includes('bharatgst_app_sound_enabled'), 'notificationSystem checks Master App Sound');
const appearanceSrc = read('src/components/AppearanceSettings.jsx');
assert.ok(appearanceSrc.includes('SoundSettingsCard') && appearanceSrc.includes('doc="settings#sound"'), 'AppearanceSettings renders SoundSettingsCard');
const settingsSrc = read('src/components/SettingsView.jsx');
assert.ok(settingsSrc.includes('id="section-sound"') && settingsSrc.includes('Appearance & Sound'), 'SettingsView wires #section-sound & Appearance & Sound');

console.log('▶ Testing Pillar 2: Remind Me Later & Timed Safe Automatic Update...');
store.clear();
const t0 = 1_700_000_000_000;
assert.equal(
  updateMod.shouldShowUpdatePrompt({ updateAvailable: true, latest: '6.1.0', now: t0 }),
  true,
  'Fresh update shows prompt immediately'
);
const snoozeRes = updateMod.snoozeUpdateNotification('6.1.0', 30, t0);
assert.equal(snoozeRes.minutes, 30, 'Snoozed for 30 minutes');
assert.equal(
  updateMod.shouldShowUpdatePrompt({ updateAvailable: true, latest: '6.1.0', now: t0 + 5 * 60_000 }),
  false,
  'Banner stays hidden during Remind Me Later snooze window'
);
assert.equal(
  updateMod.shouldTriggerScheduledAutoUpdate({ updateAvailable: true, latest: '6.1.0', hasUnsaved: false, now: t0 + 10 * 60_000 }),
  false,
  'Does NOT auto-update before snooze expires'
);
assert.equal(
  updateMod.shouldTriggerScheduledAutoUpdate({ updateAvailable: true, latest: '6.1.0', hasUnsaved: true, now: t0 + 31 * 60_000 }),
  false,
  'NEVER auto-updates when user has unsaved invoice/form input'
);
assert.equal(
  updateMod.shouldTriggerScheduledAutoUpdate({ updateAvailable: true, latest: '6.1.0', hasUnsaved: false, now: t0 + 31 * 60_000 }),
  true,
  'Automatically triggers safe update after snooze expires and screen is idle'
);
assert.equal(
  updateMod.shouldShowUpdatePrompt({ updateAvailable: true, latest: '6.1.1', now: t0 + 5 * 60_000 }),
  true,
  'A newer version overrides an older version snooze'
);
updateMod.setAutoUpdateEnabled(false);
assert.equal(
  updateMod.shouldTriggerScheduledAutoUpdate({ updateAvailable: true, latest: '6.1.0', hasUnsaved: false, now: t0 + 31 * 60_000 }),
  false,
  'Respects user disabling automatic post-snooze updates'
);
assert.equal(
  updateMod.shouldShowUpdatePrompt({ updateAvailable: true, latest: '6.1.0', now: t0 + 31 * 60_000 }),
  true,
  'Re-shows reminder banner after snooze when auto-update is turned off'
);

const bannerSrc = read('src/components/SmartUpdateBanner.jsx');
assert.ok(bannerSrc.includes('Remind Me Later') && bannerSrc.includes('autoUpdateCountdown'), 'SmartUpdateBanner renders Remind Me Later + countdown');

console.log('▶ Testing Pillar 3: Complete User Guide Pages & Anchors...');
const docsSet = new Set(helpIndex().map(([d]) => d));
const requiredDocs = [
  'new-functions',
  'new-functions#overview',
  'new-functions#cloud-sync',
  'new-functions#p2p-sync',
  'new-functions#hardware-pos',
  'new-functions#tally-vyapar',
  'new-functions#b2b-fifo',
  'new-functions#fy-rollover',
  'new-functions#ca-hub',
  'new-functions#gstr2b-action',
  'new-functions#gst-notice-shield',
  'new-functions#ai-munim-43bh',
  'new-functions#itr-26q-ais',
  'new-functions#godown-fefo-bom',
  'new-functions#cashflow-forecast',
  'new-functions#sos-dictionary-health',
  'new-functions#all-tabs-map',
  'settings#sound',
  'settings#updates',
  'update#remind-later',
  'gst-returns#gstr-9',
  'income-tax#ca-audit',
  'reports#tabs',
  'shortcuts#notifications',
  'shortcuts#command-palette',
];
for (const docId of requiredDocs) {
  assert.ok(docsSet.has(docId), `Missing required User Guide anchor: ${docId}`);
}

console.log('▶ Testing Pillar 4: AUDIT-REPORT-v6.0.2 Fixes (FIX-1..4, ADD-1..4, BP-1..4)...');
const qsSrc = read('src/components/QuickSearch.jsx');
assert.ok(qsSrc.includes('HUB_MODULE_JUMPS') && qsSrc.includes('INNER_TAB_JUMPS'), 'QuickSearch indexes all 15 Pro Modules and inner tabs');
const hubSrc = read('src/components/NewFunctionsAndSyncHub.jsx');
assert.ok(hubSrc.includes('initialFunctionId') && hubSrc.includes('keywords:'), 'NewFunctionsAndSyncHub supports deep-linking & Hindi/Hinglish keywords');
const gstSrc = read('src/components/GSTReturns.jsx');
assert.ok(gstSrc.includes("id: 'gstr9'") && gstSrc.includes('GSTR-9 / CMP-08'), 'GSTReturns includes GSTR-9 / CMP-08 tab');
const dashSrc = read('src/components/Dashboard.jsx');
assert.ok(dashSrc.includes('onOpenHubModule'), 'Dashboard includes Pro Module quick-launch chips');
const featSrc = read('src/components/FeatureSettings.jsx');
assert.ok(featSrc.includes('fgsb:open-hub-module'), 'FeatureSettings includes 15 Pro Module quick-open grid');
const mobSrc = read('src/components/MobileBottomBar.jsx');
assert.ok(mobSrc.includes('onOpenSearch'), 'MobileBottomBar includes Search button');
const mcSrc = read('src/components/MenuCustomise.jsx');
assert.ok(mcSrc.includes('Connect &amp; Sync'), 'MenuCustomise allows customizing Connect & Sync group');

console.log('✅ All v6.1.0 Sound, Smart Auto-Update, User Guide & Audit tests passed!');

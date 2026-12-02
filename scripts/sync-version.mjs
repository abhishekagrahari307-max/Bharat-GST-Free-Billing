#!/usr/bin/env node
/**
 * Bharat GST Free Billing — Single-Source-of-Truth Version Synchronizer & Drift Guard
 * Reads `version.json` and synchronizes / verifies version strings across:
 *   - public/version.json
 *   - package.json & package-lock.json
 *   - README.md
 *   - index.html & src/index.html
 *   - public/llms.txt
 *   - docs-site/site.mjs
 *   - api/index.js, cloudflare/worker.js, cloudflare/d1-schema.sql
 *   - src/utils/browserApi.js, src/utils/hashChain.js, src/utils/cloudflareSyncClient.js, src/components/HelpDeskAndReviewModal.jsx
 *
 * Usage:
 *   node scripts/sync-version.mjs          # Apply synchronization
 *   node scripts/sync-version.mjs --check  # Fail with exit code 1 if any file has version drift
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
const V = meta.version;
const TAG = `v${V}`;
const CODENAME = meta.codename || 'Professional Business OS';
const RELEASED_AT = meta.releasedAt || '2026-11-21';

const driftFiles = [];

function updateFile(relPath, transformFn) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return;
  const before = fs.readFileSync(abs, 'utf8');
  const after = transformFn(before);
  if (before !== after) {
    driftFiles.push(relPath);
    if (!checkOnly) {
      fs.writeFileSync(abs, after, 'utf8');
    }
  }
}

// 1. public/version.json
updateFile('public/version.json', () => `${JSON.stringify(meta, null, 2)}\n`);

// 2. package.json (preserve formatting & engines strictly)
updateFile('package.json', (src) => {
  const pkg = JSON.parse(src);
  pkg.version = V;
  pkg.description = `Bharat GST Free Billing ${TAG} — ${CODENAME}: Offline-First GST, GSTR-1/2B/3B, Double-Entry Accounting, SHA-256 Audit Chain, AI Voice Billing & $0/Month Cloud Sync.`;
  return `${JSON.stringify(pkg, null, 2)}\n`;
});

// 3. package-lock.json
updateFile('package-lock.json', (src) => {
  const lock = JSON.parse(src);
  lock.version = V;
  if (lock.packages && lock.packages['']) {
    lock.packages[''].version = V;
  }
  return `${JSON.stringify(lock, null, 2)}\n`;
});

// 4. README.md
updateFile('README.md', (src) => src
  .replace(/^# Bharat GST Free Billing 🇮🇳 \(`v[\d.]+` · [^)]+\)/m, `# Bharat GST Free Billing 🇮🇳 (\`${TAG}\` · ${CODENAME})`)
  .replace(/\[!\[Release v[\d.]+\]\(https:\/\/img\.shields\.io\/badge\/Release-v[\d.]+[^)]*\)\]\(https:\/\/github\.com\/abhishekagrahari307-max\/Bharat-GST-Free-Billing\/releases\/tag\/v[\d.]+\)/g,
    `[![Release ${TAG}](https://img.shields.io/badge/Release-${TAG}_Professional_Business_OS-e11d48?style=for-the-badge)](https://github.com/abhishekagrahari307-max/Bharat-GST-Free-Billing/releases/tag/${TAG})`)
  .replace(/Dominance Matrix: Bharat GST `v[\d.]+`/g, `Dominance Matrix: Bharat GST \`${TAG}\``)
  .replace(/\*\*Bharat GST `v[\d.]+`\*\*/g, `**Bharat GST \`${TAG}\`**`)
);

// 5. index.html & src/index.html
const syncHtml = (src) => src
  .replace(/Bharat GST Free Billing v[\d.]+/g, `Bharat GST Free Billing ${TAG}`)
  .replace(/Bharat GST Free Billing \(v[\d.]+\)/g, `Bharat GST Free Billing (${TAG})`)
  .replace(/Complete Module &amp; Compliance Matrix \(v[\d.]+\)/g, `Complete Module &amp; Compliance Matrix (${TAG})`)
  .replace(/"softwareVersion":\s*"[\d.]+"/g, `"softwareVersion": "${V}"`)
  .replace(/releases\/tag\/v[\d.]+/g, `releases/tag/${TAG}`);

updateFile('index.html', syncHtml);
updateFile('src/index.html', syncHtml);

// 6. public/llms.txt & llms.txt
const syncLlms = (src) => src
  .replace(/^# Bharat GST Free Billing \(v[\d.]+ — [^)]+\)/m, `# Bharat GST Free Billing (${TAG} — ${CODENAME})`)
  .replace(/^- Latest Release: v[\d.]+ \([\d-]+\)[^\n]*/m, `- Latest Release: ${TAG} (${RELEASED_AT}) — ${CODENAME}: Single-Source Version Sync, Verified GST/UTGST/GSTR-1/2B/3B Engine, Double-Entry Reversals, External SHA-256 Audit Anchor, Hinglish Voice Billing & $0/Month Cloud Sync`)
  .replace(/CA Desk \(`v[\d.]+`\)/g, `CA Desk (\`${TAG}\`)`)
  .replace(/Bharat GST Free Billing v[\d.]+/g, `Bharat GST Free Billing ${TAG}`);

updateFile('public/llms.txt', syncLlms);
updateFile('llms.txt', syncLlms);

// 7. docs-site/site.mjs
updateFile('docs-site/site.mjs', (src) => src.replace(/version:\s*'[\d.]+'/, `version: '${V}'`));

// 8. Serverless / Edge Workers & Client SDKs
updateFile('api/index.js', (src) => src
  .replace(/version:\s*'[\d.]+'/, `version: '${V}'`)
  .replace(/schema_version:\s*String\(body\.schemaVersion\s*\|\|\s*'[\d.]+'\)/, `schema_version: String(body.schemaVersion || '${V}')`)
);
updateFile('cloudflare/worker.js', (src) => src
  .replace(/DEFAULT '[\d.]+'/, `DEFAULT '${V}'`)
  .replace(/version:\s*'[\d.]+'/, `version: '${V}'`)
  .replace(/String\(body\.schemaVersion\s*\|\|\s*'[\d.]+'\)/, `String(body.schemaVersion || '${V}')`)
);
updateFile('cloudflare/d1-schema.sql', (src) => src.replace(/DEFAULT '[\d.]+'/, `DEFAULT '${V}'`));
updateFile('src/utils/cloudflareSyncClient.js', (src) => src.replace(/schemaVersion:\s*'[\d.]+'/, `schemaVersion: '${V}'`));
updateFile('src/utils/browserApi.js', (src) => src.replace(/const APP_VERSION = '[\d.]+';/, `const APP_VERSION = '${V}';`));
updateFile('src/utils/hashChain.js', (src) => src
  .replace(/version:\s*'[\d.]+'/g, `version: '${V}'`)
);
updateFile('src/components/HelpDeskAndReviewModal.jsx', (src) => src.replace(/appVersion\s*=\s*'v[\d.]+'/, `appVersion = '${TAG}'`));

if (checkOnly) {
  if (driftFiles.length > 0) {
    console.error(`❌ Version drift detected against version.json (${TAG}) in ${driftFiles.length} file(s):`, driftFiles);
    process.exit(1);
  }
  console.log(`✅ Zero version drift: all ${TAG} (${CODENAME}) surfaces match version.json.`);
} else {
  console.log(`✅ Synchronized ${driftFiles.length} file(s) to ${TAG} (${CODENAME}).`);
}

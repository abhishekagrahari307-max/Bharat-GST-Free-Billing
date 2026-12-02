# Bharat GST Free Billing `v6.0.0 — Professional Business OS`
## Complete Source Code Audit & Executed Automated Verification Report

- **Release Version**: `v6.0.0` (`version.json` Single Source of Truth)
- **Audit Date**: `2026-11-21`
- **Repository**: `abhishekagrahari307-max/Bharat-GST-Free-Billing`
- **Live Production URL**: `https://bharat-gst-free-billing.vercel.app`
- **Executed Test Suites**: **71 / 71 automated `.mjs` test suites PASSED (`0` failed)**
- **ESLint Static Analysis**: **`0` errors, `0` warnings** (`npx eslint --quiet .`)
- **Production Dependency Audit**: **`0` vulnerabilities** (`npm audit --omit=dev`)

---

## 1. Root-Cause Bugs Identified & Fixed in Source (`v6.0.0`)

| # | Severity | File(s) | Root Cause Identified | Fix Implemented & Verified |
|---|---|---|---|---|
| 1 | **Critical** | `version.json`, `scripts/sync-version.mjs`, `README.md`, `index.html`, `src/index.html`, `public/llms.txt`, `src/utils/browserApi.js`, `src/utils/hashChain.js` | Version drift across live web (`v5.6.0`), `README.md` (`v5.5.0`), HTML `<noscript>` (`v3.0.0`), `browserApi.js` (`1.10.86`), and `hashChain.js` (`5.3.0`). | Created `version.json` + `public/version.json` + `scripts/sync-version.mjs` (`--check` CI gate) and wired `vite.config.js` `__APP_VERSION__` to `version.json`. |
| 2 | **Critical** | `src/utils/browserApi.js` | `installBrowserApiFallback()` intercepted ALL `/api/*` requests on `*.vercel.app` and `*.pages.dev`, returning `404` for live `/api/cloud/*` and `/api/ai/*` serverless routes. | Added `shouldBypassBrowserApi(pathname)` so `/api/cloud/*` and `/api/ai/*` always forward directly to `origFetch` while offline `/api/bills` stays in IndexedDB. |
| 3 | **Critical** | `src/utils.js` (`getStateCode`) | Portal/Tally state strings like `"04-Chandigarh"` or `"09-Uttar Pradesh"` returned `""` from `getStateCode()`, causing Intra-UT supplies to charge `SGST` instead of `UTGST` and Inter-State supplies with prefixed state strings to miss `IGST`. | Upgraded `getStateCode()` to resolve 15-char GSTINs, plain names, `"04-Chandigarh"` / `"09 - Uttar Pradesh"` portal strings, and 2-digit state codes (`"04"`, `"38"`). |
| 4 | **High** | `src/utils/browserApi.js`, `src/utils/backupManager.js` | `/api/import` lacked structural validation, pre-restore rollback snapshot, and `updatedAt` conflict protection; multi-tab edits could serve stale `stateCache`. | Added `validateBackupPayload`, `computeBackupChecksum` (SHA-256), `previewBackupRestore`, automatic `pre-restore-safety` snapshot, `keep-newer` conflict protection, and `BroadcastChannel` multi-tab sync. |
| 5 | **High** | `src/utils/voiceBilling.js`, `src/components/VoiceBillingModal.jsx` | Inline Hinglish party `"Sharma Traders ke naam se 5 packet rice, rate 500 rupaye."` split `, rate 500 rupaye` into a second item and missed `clientName`; Devanagari `45 रुपये` failed ASCII `\b` boundary. | Added inline Hinglish party extraction, comma-modifier clause merging, Unicode-safe Devanagari lookahead, recent command history, and explicit pre-apply confirmation notice. |
| 6 | **High** | `src/utils/doubleEntry.js`, `src/components/AccountingDesk.jsx` | Manual vouchers needed non-destructive audit reversal alongside `Dr === Cr` validation. | Added `createReversalVoucher()` (`Dr <-> Cr` swap with double-reversal lock) and wired 1-click **Reverse** into `AccountingDesk.jsx`. |
| 7 | **High** | `src/utils/hashChain.js`, `src/utils/localLock.js` | Local SHA-256 chains could theoretically be rewritten from Genesis if IndexedDB were modified directly without an external anchor. | Added `createExternalAuditAnchor()` + `verifyChainAgainstExternalAnchor()` (detects both single-block edits and full chain rewrites) and `createPinRateLimiter()`. |
| 8 | **Medium** | `src/components/GSTReturns.jsx`, `src/utils/hardwareBridge.js`, `src/utils/share.js` | Needed explicit distinction between offline GSTR preparation vs `gst.gov.in` ARN filing, mobile hardware capability reporting, and `.unref()` on blob URL cleanup timer. | Added statutory `gst.gov.in` banner in `GSTReturns.jsx`, `getHardwareCapabilities()` in `hardwareBridge.js`, and `.unref?.()` in `share.js`. |

---

## 2. Executed Automated Test Matrix (`71 / 71 Suites Passed`)

| Audit Module | Automated Test Suite(s) Executed | Assertions / Result |
|---|---|---|
| **1. Version Consistency** | `scripts/v6-complete-audit-test.mjs` (`M1`), `scripts/sync-version.mjs --check`, `scripts/whats-new-test.mjs` | **PASS** — `v6.0.0` verified across 12+ surfaces with zero drift |
| **2. Offline Storage, Backup Integrity & Multi-Tab** | `scripts/v6-complete-audit-test.mjs` (`M2`), `scripts/security-backup-notif-test.mjs` | **PASS** — SHA-256 checksum, corrupt file rejection, `keep-newer` conflict preview & `/api/cloud/*` passthrough verified |
| **3. GST & UTGST Calculation Engine** | `scripts/v6-complete-audit-test.mjs` (`M3`), `scripts/tax-test.mjs` (`382` assertions), `scripts/lut-tds-test.mjs`, `scripts/reverse-charge-test.mjs`, `scripts/discount-modes-test.mjs` | **PASS** — `CGST+SGST`, `IGST`, `CGST+UTGST` (all 5 UTs without legislature vs Delhi/Puducherry/J&K), RCM, LUT, Inclusive/Exclusive, Discounts, Round-Off & GSTIN Checksum |
| **4. GSTR-1 JSON & V3.2.4 CSV Compliance** | `scripts/v6-complete-audit-test.mjs` (`M4`), `scripts/gstr1-json-test.mjs`, `scripts/govt-gstr1-csv-test.mjs`, `scripts/einvoice-test.mjs` | **PASS** — Tables 4–13, B2CS 7-column V3.2.4 CSV regression & Phase-III HSN Goods (`OTH-OTHERS`) vs Services (`NA`) UQC guard |
| **5. GSTR-2B & GSTR-3B Reconciliation** | `scripts/v6-complete-audit-test.mjs` (`M5`), `scripts/gstr2b-bill-test.mjs`, `scripts/complete-statutory-audit-test.mjs` | **PASS** — GSTR-2B matching, Sec 49B ITC set-off (`SGST` never offsets `CGST`), Self-GSTIN `RET191106` block & `₹0.00` GSTR-1/HSN/3B tie-out |
| **6. Accounting & Double-Entry Engine** | `scripts/v6-complete-audit-test.mjs` (`M6`), `scripts/double-entry-audit-test.mjs`, `scripts/cashbook-test.mjs`, `scripts/bank-match-test.mjs`, `scripts/client-ledger-test.mjs` | **PASS** — `Dr !== Cr` hard-blocked, Contra guard, immutable Voucher Reversal & `₹0.00` Trial Balance / P&L / Schedule III Balance Sheet |
| **7. Inventory, Purchase & Stock** | `scripts/stock-test.mjs`, `scripts/cogs-test.mjs`, `scripts/purchase-lines-test.mjs`, `scripts/barcode-test.mjs`, `scripts/manufacturing-test.mjs` | **PASS** — Multi-unit stock conversion, FIFO/COGS valuation, Purchase ITC & BOM |
| **8. Express POS, UPI QR & Sharing** | `scripts/v6-complete-audit-test.mjs` (`M8`), `scripts/v55-express-pos-khata-test.mjs`, `scripts/whatsapp-pdf-test.mjs` | **PASS** — Indian Rupee note change calculator, locked-amount `upi://pay` URI & PDF share |
| **9. Vault Security, PIN Limiter & RBAC** | `scripts/v6-complete-audit-test.mjs` (`M9`), `scripts/server-lock-test.mjs`, `scripts/security-backup-notif-test.mjs` | **PASS** — AES-256-GCM + PBKDF2-SHA256 (`310k` rounds), Recovery Code, exponential PIN rate limiter & 4-role RBAC |
| **10. SHA-256 Audit Chain & External Anchor** | `scripts/v6-complete-audit-test.mjs` (`M10`), `scripts/v53-rollover-cahub-test.mjs` | **PASS** — Single-block tamper + full local chain rewrite caught via External Anchor + `.bharatca` AES-256-GCM |
| **11. Hindi / Hinglish / English Voice Billing** | `scripts/v6-complete-audit-test.mjs` (`M11`), `scripts/voice-audit-test.mjs`, `scripts/cloudflare-free-ai-test.mjs` | **PASS** — `"Sharma Traders ke naam se 5 packet rice, rate 500 rupaye."`, Devanagari Hindi, command history & 25 Free AI fallback |
| **12. UI/UX, Mobile Fallbacks & Production Build** | `scripts/v6-complete-audit-test.mjs` (`M12`), `scripts/v551-ui-audit-test.mjs`, `npm run build:pages` | **PASS** — Hardware/PWA fallback diagnostics, 35-page offline docs & clean Vite production bundle |

---

## 3. Reproducible Verification Commands

```bash
npm run version:check        # Verifies 0 version drift across all v6.0.0 files
npm run audit:v6             # Executes the 12-module v6.0.0 automated audit suite
npx eslint --quiet .         # Verifies 0 ESLint errors/warnings
npm audit --omit=dev         # Verifies 0 production dependency vulnerabilities
npm run build:pages          # Builds production PWA + static bundle + offline docs
```

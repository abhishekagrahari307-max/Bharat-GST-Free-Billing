# Changelog — Bharat GST Free Billing

All notable daily updates and feature releases of **Bharat GST Free Billing** (Created by **Abhishek Agrahari**) are documented here.
Bharat GST Free Billing follows a **Daily Continuous Release & Safe Auto-Update** cadence — updates deliver automatically without ever interrupting an open invoice or touching your saved business data.

---

## [6.2.0] - 2026-11-21

**Offline Munim, Reactive Browser Voices, Protected Cache Repair, Duplicate Import Guard, Interactive Spotlight Tour & Bounded AI/Cloud Networking (`v6.2.0`).**

### Added, Audited & Fixed
- **Live Browser Voice Picker & Speed (`useBrowserVoices.js`, `welcomeSound.js`, `AppearanceSettings.jsx`)**: Reactively refreshes the browser voice catalog on `voiceschanged`, highlights Indian/Hindi voices, persists a selected voice, offers 0.85x / 1.0x / 1.15x speed and a preview, and retains the studio voice recordings.
- **Safe App Cache Repair (`safeCacheRepair.js`, `AppSettings.jsx`)**: Adds an explicit repair workflow in Settings → App & updates. It clears browser asset caches and stale service-worker registrations plus temporary keys while preserving IndexedDB, durable GST books and the current `gst_invoiceDraft`; it shows a diagnostic summary.
- **Duplicate File Fingerprint Guard (`fileFingerprintGuard.js`, GST Returns, Income Tax, Bank Matching, All New Functions)**: Warns before re-importing matching GSTR-2B, AIS/26AS, bank statement, Tally XML or Vyapar/Excel files; file metadata plus a bounded head/tail content digest detects renamed copies. User can deliberately proceed after confirmation.
- **Offline Lexical RAG Munim (`lexicalRagEngine.js`, Help Desk, QuickSearch)**: Indexes built-in GST/tax rules, `HOW_TO`, and User Guide sections in memory. SOS Help offers source-grounded answers and optional browser speech; Ctrl+K shows instant answers and buttons to jump to relevant app sections without a network request.
- **Interactive Guided Spotlight Tour (`InteractiveSpotlightTour.jsx`, Dashboard, Help Desk, QuickSearch, App)**: Adds a keyboard-operable five-step guided tour, English/Hinglish narration, live spotlights, progress, and escape-to-close.
- **Bounded AI & Cloud Networking (`networkAndQuotaGuard.js`, `freeAiModels.js`, `cloudflareSyncClient.js`, `CloudflareZeroCostHub.jsx`)**: Enforces HTTP/HTTPS request protocols, abortable timeouts through response-body reads, a 4 MiB AI response bound, a bounded Cloud sync response size, and a visible local daily AI request allowance with graceful offline Munim fallback guidance.
- **GSTR-1 GSTIN Validator (`Gstr1ExportAndValidator.jsx`, `GSTReturns.jsx`)**: Adds a reusable offline GSTIN checksum validator and export launcher while continuing to use the application's existing GSTN-compatible GSTR-1 JSON builder.
- **User Guide (`docs-site/pages/setup.mjs`, `help.mjs`, `new-functions.mjs`, `src/utils/howTo.js`)**: Documents browser voice controls, safe cache repair, Offline Munim, QuickSearch answers, and the Guided Tour.

### How to update
**Current version:** 6.1.0  →  **New version:** 6.2.0

---

## [6.1.0] - 2026-11-21

**Master Sound ON/OFF Control, Remind-Me-Later + Timed Idle Auto-Update, Complete User Guide for All 15 Pro Functions & Tabs, and Full v6.0.2 Audit Resolution (`v6.1.0`).**

### Added, Audited & Fixed
- **Master App Sound ON / OFF in Settings (`src/utils/welcomeSound.js`, `src/utils/notificationSystem.js`, `src/components/AppearanceSettings.jsx`, `src/components/SettingsView.jsx`, `src/components/QuickSearch.jsx`)**: Added a dedicated **Sound & Voice Audio** card under **Settings → Appearance & Sound** (`#section-sound`) and a 1-click `Ctrl+K` toggle to turn all app audio ON or OFF (startup chime, spoken English/Hinglish welcome greeting, notification chimes, and voice assistant sounds), with live preview.
- **Update Notification "Remind Me Later" + Timed Safe Auto-Update (`src/utils/smartUpdateManager.js`, `src/components/SmartUpdateBanner.jsx`, `src/components/AppSettings.jsx`, `src/main.jsx`, `src/App.jsx`)**: Added configurable **Remind Me Later** snooze (`15 min`, `30 min`, `1 hr`, `2 hr`) on update banners and modals across Web/PWA and Desktop, followed by an automatic 10-second cancellable idle update once the snooze expires (never interrupting active invoice editing or unsaved form inputs).
- **Complete User Guide for All 15 Pro Functions & All App Tabs (`docs-site/pages/new-functions.mjs`, `setup.mjs`, `money.mjs`, `reports.mjs`, `income-tax.mjs`, `install.mjs`, `help.mjs`, `start.mjs`)**: Added a dedicated **15 Pro Functions & Tabs** User Guide page plus detailed section anchors for Sound ON/OFF (`settings#sound`), Remind Me Later (`update#remind-later`), GSTR-9 / CMP-08 (`gst-returns#gstr-9`), 4-Pillar Reports, 6-Tab Income Tax (`income-tax#ca-audit`), 6-Tab Notifications, and `Ctrl+K` Quick Search.
- **Full `AUDIT-REPORT-v6.0.2` Resolution (`QuickSearch.jsx`, `NewFunctionsAndSyncHub.jsx`, `GSTReturns.jsx`, `Dashboard.jsx`, `FeatureSettings.jsx`, `MobileBottomBar.jsx`, `MenuCustomise.jsx`, `SidebarMenu.jsx`, `howTo.js`)**: Indexed all 15 Pro modules and inner sub-tabs in `Ctrl+K` with English/Hindi/Hinglish keywords, added the **GSTR-9 / CMP-08** tab in GST Returns, added 6 Dashboard Pro module chips, added 15 module deep-links in Settings → Features, added Mobile Quick Search, and made the **Connect & Sync** sidebar group customizable.

### How to update
**Current version:** 6.0.2  →  **New version:** 6.1.0

---

## [6.0.2] - 2026-11-21

**Enterprise Zero-Trust Website Protection — Edge WAF, Per-IP Rate Limiter, Strict CORS/CSRF Shield, Cryptographic Tenant Ownership Lock, Supabase Force-RLS & Browser Anti-Tamper Shield (`v6.0.2`).**

### Added, Audited & Fixed
- **Edge & Serverless WAF (`src/utils/websiteSecurityShield.js`, `middleware.js`, `api/index.js`)**: Blocks `/.env`, `/.git`, `/wp-admin`, `/phpmyadmin`, path traversal (`..`), SQLi, XSS, cloud-metadata SSRF, scanner User-Agents (`sqlmap`, `nikto`, `nuclei`, `masscan`), and `TRACE`/`TRACK` verbs with `403`/`405`.
- **Per-IP DDoS & API Rate Limiter**: Isolates abusive single-IP floods (`429 Too Many Requests` + `Retry-After`) at both Edge and Serverless layers before global failover thresholds are reached.
- **Zero-Trust Per-Tenant Ownership Lock (`api/index.js`, `src/utils/cloudflareSyncClient.js`, `src/components/CloudflareZeroCostHub.jsx`)**: Auto-provisions unique `firm-*` IDs + 256-bit `X-Tenant-Secret` keys, stores HMAC-SHA256 `owner_key_hash` in Supabase `public.tenants` (`FORCE ROW LEVEL SECURITY` + `REVOKE ALL FROM anon, authenticated`), verifies secrets in constant time (`crypto.timingSafeEqual`), blocks shared `default-firm` tampering, enforces strict Trusted-Origin CORS, caps stream payload sizes (`413`), and strips `__proto__`/`constructor` prototype-pollution keys.
- **Browser Security Headers, CSP & Runtime Shield (`vercel.json`, `index.html`, `src/index.html`, `public/boot-guard.js`, `src/main.jsx`)**: Added HSTS Preload, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `COOP`, updated CSP `connect-src` + `form-action`, frame-busting anti-clickjacking, reverse-tabnabbing guard, and Self-XSS console protection.

### How to update
**Current version:** 6.0.1  →  **New version:** 6.0.2

---

## [6.0.1] - 2026-11-21

**Automatic Vercel → GitHub Pages High-Traffic & Error Failover System (`v6.0.1`).**

### Added, Audited & Fixed
- **4-Layer Automatic Vercel → GitHub Pages Failover (`middleware.js`, `api/index.js`, `api/cloud/*.js`, `public/boot-guard.js`, `src/utils/vercelFailover.js`, `src/components/FailoverStatusBanner.jsx`)**:
  - **Edge Middleware (`middleware.js`)**: Zero-cold-start sliding-window RPM traffic guard + `FORCE_GITHUB_FAILOVER=1` emergency switch + `?simulate_failover=1` live verification returning HTTP `307 Temporary Redirect` to `https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/` while preserving deep paths, query parameters, and hash routes.
  - **Serverless Load Shedding & Circuit Breaker (`api/index.js`, `api/cloud/health.js`, `api/cloud/failover.js`, `api/cloud/sync.js`, `api/cloud/init-db.js`, `api/cloud/r2-list.js`, `api/cloud/r2/[key].js`, `api/ai/chat.js`)**: Active concurrency guard, sliding-window RPM limit, 5-error upstream circuit breaker, `X-Bharat-Failover: github-pages` headers, and native Vercel Function route wrappers.
  - **Stage 3 Boot Rescue (`public/boot-guard.js`)**: Distinguishes Vercel `429/5xx` or bundle failure from user offline mode by probing `github.io/version.json` before redirecting.
  - **Data-Safe Runtime Failover Watchdog (`src/components/FailoverStatusBanner.jsx`)**: Auto-redirects clean visitors immediately while protecting merchants who have local IndexedDB bills or open drafts with a 1-click **Backup & Switch to GitHub Mirror** bar.

### How to update
**Current version:** 6.0.0  →  **New version:** 6.0.1

---

## [6.0.0] - 2026-11-21

**Professional Business OS — Single-Source Version Architecture, Verified GST/UTGST/GSTR-1/2B/3B Engine, Backup Integrity & Conflict Shield, Double-Entry Reversals, External SHA-256 Audit Anchoring, Hinglish Voice Billing & Live Cloud Passthrough.**

### Added, Audited & Fixed
- **Single-Source Version Architecture (`version.json`, `public/version.json`, `scripts/sync-version.mjs`, `vite.config.js`)**: Eliminated version drift across `package.json`, `README.md`, `index.html`, `src/index.html`, `public/llms.txt`, `docs-site`, `browserApi.js`, `hashChain.js`, and live serverless APIs — every surface now derives from `version.json` (`v6.0.0`).
- **Live Cloud & Free AI Serverless Passthrough + Multi-Tab Sync (`src/utils/browserApi.js`, `src/utils/backupManager.js`)**: Fixed `installBrowserApiFallback()` so `/api/cloud/*` and `/api/ai/*` reach live Vercel/Cloudflare serverless endpoints directly; added `BroadcastChannel` multi-tab cache invalidation, backup SHA-256 integrity checks (`validateBackupPayload`, `computeBackupChecksum`), Restore Preview (`previewBackupRestore`), pre-restore safety snapshot rollback, and `keep-newer` timestamp conflict protection.
- **Double-Entry Reversal Vouchers, External SHA-256 Audit Anchoring & PIN Brute-Force Guard (`src/utils/doubleEntry.js`, `src/utils/hashChain.js`, `src/utils/localLock.js`, `src/components/AccountingDesk.jsx`)**: Added immutable `createReversalVoucher` (`Dr <-> Cr`), `createExternalAuditAnchor` + `verifyChainAgainstExternalAnchor` to detect even full local chain rewrites, and `createPinRateLimiter`.
- **Hindi/Hinglish Voice Billing & Statutory GST Portal Clarity (`src/utils/voiceBilling.js`, `src/components/VoiceBillingModal.jsx`, `src/components/GSTReturns.jsx`, `src/utils/hardwareBridge.js`)**: Fixed inline Hinglish customer & modifier parsing (`"Sharma Traders ke naam se 5 packet rice, rate 500 rupaye."`), added recent voice command history + explicit pre-invoice confirmation, statutory GSTR preparation vs `gst.gov.in` filing banner, and `getHardwareCapabilities()` mobile fallback diagnostics.

### How to update
**Current version:** 5.6.0  →  **New version:** 6.0.0

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`5.6.0` → `6.0.0`).
- **Desktop / Portable (`Free-GST-Billing.zip` / `Free-GST-Billing-v6.0.0.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v6.0.0.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.6.0] - 2026-11-21

**$0/Month Full-Stack Cloudflare (Pages, Workers, D1 SQL, R2 Storage) + 25 Free-Tier AI Models Router & AI CA Munim.**

### Added & Hardened
- **$0/Month Cloudflare Full-Stack Edge Infrastructure (`wrangler.toml`, `cloudflare/worker.js`, `cloudflare/d1-schema.sql`, `functions/api/[[path]].js`, `src/utils/cloudflareSyncClient.js`, `docs/CLOUDFLARE_ZERO_COST_FULLSTACK_GUIDE.md`)**: Pre-wired 6-layer `$0/month` architecture spanning GitHub + Cloudflare Pages + Cloudflare Workers (`100K req/day`) + Cloudflare D1 SQLite (`5 GB`, `5M reads/day`) + Cloudflare R2 (`10 GB`, `$0` egress) + Cloudflare DNS/SSL with free-tier quota estimator and 1-command CLI scripts (`npm run cf:deploy`).
- **25 Free-Tier AI Models Router, AI CA Munim & Voice Smart Parse (`src/utils/freeAiModels.js`, `src/components/CloudflareZeroCostHub.jsx`, `src/components/VoiceBillingModal.jsx`, `src/components/ConnectAndSyncHub.jsx`)**: Integrated Groq, Google Gemini (`3.8/3.6/3.5/3.1/2.5 Flash & Flash-Lite`), Gemma 4 (`31B` & `26B A4B`), Cloudflare Workers AI (`env.AI`), and OpenRouter (`:free` — `DeepSeek R1`, `Mistral Small 3.1`, `Qwen 3.8/3/2.5`, `Llama 4 Scout`, `Llama 3.3 70B`, `GPT-OSS 120B/20B`, `NVIDIA Nemotron 3`, `GLM 4.7 Flash`, `QwQ 32B`) with automatic model fallback and deterministic offline Voice Billing fallback.

### How to update
**Current version:** 5.5.5  →  **New version:** 5.6.0

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`5.5.5` → `5.6.0`).
- **Desktop / Portable (`Free-GST-Billing.zip` / `Free-GST-Billing-v5.6.0.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.6.0.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.5] - 2026-11-21

**Complete A-to-Z Statutory GST, NIC e-Way Bill, ITR-3/4, Sec 40A(3)/269ST Cash Shield, MSME Sec 43B(h), CA Double-Entry & Mandi License Print Suite.**

### Added & Hardened
- **NIC e-Way Bill Transport & Self-GSTIN Portal Guards (`src/utils.js`, `src/utils/gstAudit.js`, `src/utils/gstExport.js`, `GSTReturns.jsx`)**: Populates `vehicleNo` (Indian RTO/BH-series validation), `transDistance` (`distanceKm`), `transporterId`, `transporterName`, `transDocNo`, `transDocDate`, 6-digit PIN & 4/6/8-digit HSN; blocks Self-GSTIN (`RET191106`); adds live HSN vs Outward & GSTR-1 vs GSTR-3B `₹0.00` tie-out strip + GST Sec 51 TDS (`2%`: `1% CGST + 1% SGST` / `2% IGST`) & Sec 52 E-Com TCS report.
- **ITR-3/4, Cash Compliance (`Sec 40A(3)` & `Sec 269ST`), MSME `Sec 43B(h)` & AIS/GSTR-1 Bridge (`src/utils/itrAndTaxEngine.js`, `IncomeTax.jsx`, `ExpenseTracker.jsx`, `CashBook.jsx`, `ReceiptVoucher.jsx`, `InvoiceGenerator.jsx`, `PurchaseBills.jsx`)**: Enforces `₹3 Cr` (`<= 5%` cash) / `₹2 Cr` Sec 44AD cap (`6%` Digital + `8%` Cash), flags `> ₹10,000` (`₹35,000` GTA) single-day cash expenses as Disallowed (`Sec 40A(3)`), warns on `>= ₹2,00,000` cash receipts (`Sec 269ST`), badges `> 45d` unpaid Udyam bills `Overdue`, and verifies `₹0.00` GSTR-1 vs ITR Gross Receipts variance.
- **CA Double-Entry Tax Split, GSTR-2B `totalTax` & Statutory Licenses on All Print Designs (`src/utils/doubleEntry.js`, `src/utils/fuzzyGstr2b.js`, `SettingsView.jsx`, `InvoicePreview.jsx`, `InvoiceGridLayout.jsx`, `src/utils/industryFields.js`)**: Extracts canonical `d.totals` CGST/SGST/IGST & purchase line items for exact `Assets = Liabilities + Capital` (`₹0.00` diff), adds `grain_mandi_kirana` preset, and renders Mandi License, FSSAI, Drug License & Udyam across all 7 invoice print layouts.

### How to update
**Current version:** 5.5.4  →  **New version:** 5.5.5

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`5.5.4` → `5.5.5`).
- **Desktop / Portable (`Free-GST-Billing.zip` / `Free-GST-Billing-v5.5.5.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.5.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.4] - 2026-11-21

**Universal Auto-Closing Menu Sidebar Across Phone, Tablet & Desktop (`src/App.jsx`, `src/index.css`).**

### Fixed & Hardened
- **Instant Sidebar Auto-Close on Selection (`src/App.jsx`)**: Selecting any navigation item, profile option, or footer shortcut in the Menu Sidebar immediately closes both the mobile/tablet slide-in drawer (`navOpen`) and the desktop/tablet collapsible sidebar (`sidebarCollapsed`), blurs focus inside the hidden rail, and supports `Escape` & outside-click dismissal.
- **Responsive Drawer & Tablet Breakpoint Guard (`src/index.css`)**: Eliminates off-screen shadow bleed when closed and unifies the `<= 860px` mobile/tablet drawer & bottom navigation bar breakpoint.

### How to update
**Current version:** 5.5.3  →  **New version:** 5.5.4

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`5.5.3` → `5.5.4`).
- **Desktop / Portable (`Free-GST-Billing.zip` / `Free-GST-Billing-v5.5.4.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.4.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.3] - 2026-11-21

**1-Click Govt GST Offline Tool V3.2.4 Full CSV Bundle (`All CSVs (V3.2.4)`), Strict Phase-III HSN Goods UQC Validation & Verified Portable Release ZIP (`Free-GST-Billing-v5.5.3.zip`).**

### Added & Hardened
- **1-Click `All CSVs (V3.2.4)` Export (`src/components/GSTReturns.jsx`)**: Downloads every populated GSTR-1 CSV (`GSTR1_B2B_Invoices.csv`, `GSTR1_B2C_Small.csv`, `GSTR1_B2C_Large.csv`, `GSTR1_HSN_B2B.csv`, `GSTR1_HSN_B2C.csv`, `GSTR1_CDNR.csv`, `GSTR1_CDNUR.csv`, `GSTR1_Exports_6A.csv`, `GSTR1_Exemp_Nil_NonGST.csv`, `GSTR1_Doc_Summary.csv`) in one click.
- **Strict Goods vs Services HSN UQC Guard (`src/utils/gstExport.js`)**: Enforces `UQC = NA` (qty `0`) strictly for `99xxxx` SAC Services while safely mapping blank/`NA` units on non-`99` Goods HSNs to `OTH-OTHERS` with fallback `Goods`/`Services` descriptions so Phase-III Table 12 CSV imports never fail.

### How to update
**Current version:** v5.5.2  →  **New version:** v5.5.3

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.5.2` → `v5.5.3`).
- **Desktop / Portable (`Free-GST-Billing-v5.5.3.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.3.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.2] - 2026-11-21

**100% Official Government GST Offline Tool V3.2.4 CSV Export Compliance — Exact Templates for B2CS (Table 7), HSN B2B & B2C (Table 12), B2B (Table 4), B2CL (Table 5A), CDNR/CDNUR (Table 9B), Exports (Table 6A), Nil/Exempt (Table 8) & Documents Issued (Table 13).**

### Fixed & Upgraded
- **B2C(Small) Table 7 CSV (`src/utils/gstExport.js`, `src/components/GSTReturns.jsx`)**: Fixed `Error: Data Invalid (Section : B2CS)` in **GST Offline Tool V3.2.4** by emitting the exact 7 mandatory columns (`Type,Place Of Supply,Applicable % of Tax Rate,Rate,Taxable Value,Cess Amount,E-Commerce GSTIN`), `OE`/`E` supply indicator, `09-Uttar Pradesh` POS format, pure numeric tax rate (`5` instead of `5%`), taxable-only netting of small unregistered credit notes, and `\r\n` CRLF line endings.
- **HSN B2B & B2C Table 12 CSV (`src/utils/gstExport.js`, `src/utils/gstr1Json.js`)**: Emits the exact 11 Offline Tool V3.2.4 columns with official `CODE-DESCRIPTION` UQC values (`PCS-PIECES`, `NOS-NUMBERS`, `KGS-KILOGRAMS`, `OTH-OTHERS`, and `NA` with `0` quantity for SAC `99xxxx` services), numeric HSN cleaning, and 30-character sanitized descriptions.
- **B2B, B2CL, CDNR, CDNUR, Exports, Nil/Exempt & Docs CSVs (`src/utils/gstExport.js`, `src/components/GSTReturns.jsx`)**: Matched all remaining GSTR-1 CSV exports 100% to GST Offline Tool V3.2.4 (`dd-MMM-yyyy` dates, slab-wise invoice rows, `Regular B2B` / `SEZ` / `Deemed Exp` labels, `UR Type`, and official Table 8 & Table 13 templates).

### How to update
**Current version:** v5.5.1  →  **New version:** v5.5.2

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.5.1` → `v5.5.2`).
- **Desktop / Portable (`Free-GST-Billing-v5.5.2.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.2.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.1] - 2026-11-21

**Complete A-to-Z UI/UX & Full-Screen Layout Polish — Natural Full-Page Scrolling, Universal Desktop/Mobile `☰` Collapsible Sidebar, Single-Row Non-Overlapping Header, Consolidated SOS & CTA Controls, and Non-Clipping MSME 43B(h) & Sidebar Cards.**

### Fixed & Refined
- **Natural Full-Page Scrolling (`src/index.css`, `src/components/SettingsView.jsx`)**: Unstuck `.app-topbar`, `.sidebar`, and `.settings-bar` and removed `.app-layout` / `.main-content` `100vh` scroll traps so every page scrolls naturally without consuming 40% of laptop screens.
- **Universal `☰` Collapsible Sidebar & Auto-Close Mobile Drawer (`src/App.jsx`, `src/index.css`, `src/components/pageBarSlots.js`)**: Added a universal `☰` toggle in the top header that collapses the `268px` sidebar into a **100% full-screen workspace** on desktop/laptops (`> 860px`) and opens/auto-closes (`setMobileSidebarOpen(false)`) immediately upon clicking any link on mobile (`<= 860px`).
- **Single-Row Non-Overlapping Header & De-Duplicated Buttons (`src/App.jsx`, `src/components/PageHeader.jsx`, `src/components/ReportsWorkspace.jsx`, `src/components/Dashboard.jsx`, `src/components/SosHelpReviewButton.jsx`, `src/components/HelpDeskAndReviewModal.jsx`)**: Separated `.header-left-cluster` and `.header-right-cluster` with `.page-title-text` ellipsis protection so long titles never collide with `🔍`, eliminated duplicate `+ + New Bill` and triple SOS buttons, integrated `📖 User Guide` & `⌨️ Shortcuts` into the SOS modal, and hid the closed floating SOS pill so `Install Bharat GST App` is never covered.
- **Non-Clipping MSME 43B(h) Overdue Badges & Sidebar Labels (`src/components/AutonomousMunimWidget.jsx`, `src/components/SidebarMenu.jsx`, `src/index.css`)**: Added `.msme-alert-row`, `.msme-alert-party`, and `.msme-overdue-tag` (`flex-shrink: 0; white-space: nowrap`) so `5d Overdue` never clips, and widened the desktop sidebar to `268px` with concise `Mobile ↔ PC Sync` (`5G`) & `All New Functions` (`14`) labels.

### How to update
**Current version:** v5.5.0  →  **New version:** v5.5.1

- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.5.0` → `v5.5.1`).
- **Desktop / Portable (`Free-GST-Billing-v5.5.1.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.1.zip` and extract over your existing folder (your `data/` folder is never touched).

---

## [5.5.0] - 2026-11-21

**Express POS Counter, Live Dynamic UPI QR & Cash Tender Calculator, Party Khata & Stock Valuation Command Strips & Unified `Ctrl+K` Command Palette.**

### Added & Fixed
- **Express POS Counter Bar & Checkout Engine (`src/components/ExpressPosCounterBar.jsx`, `src/utils/expressPosEngine.js`)**: Adds 1-click **Walk-In Cash Customer**, **AI Voice Dictation**, **Cash Tender & Indian Currency Note Change Calculator** (`₹500`/`₹200`/`₹100`/`₹50`/`₹20`/`₹10`/`₹5`/`₹2`/`₹1` breakup), and **Live Counter Dynamic UPI QR** (`upi://pay` with exact invoice balance) inside `InvoiceGenerator.jsx`.
- **Party Khata & Smart Stock Executive Command Strips (`src/components/ClientsView.jsx`, `src/components/InventoryView.jsx`)**: Adds interactive `.pro-card` strips for **Market Udhaari** (click to filter owing parties), **Total Collected**, **Credit Limit Watch**, and 1-tap **WhatsApp + UPI Payment Link** on Clients; plus **Stock Cost Value**, **Selling Value & Gross Margin %**, **Low/Out-of-Stock SKU Filter**, and **GSTR-1 HSN Hygiene Check** (4/6/8-digit numeric HSN filter) on Products.
- **Unified `Ctrl+K` Command Palette & Mobile Navigation Fix (`src/components/QuickSearch.jsx`, `src/App.jsx`)**: Adds `Connect & Multi-Device Sync`, `All New Functions Hub`, `SOS Help & Review (Alt+S)`, `Hinglish GST Dictionary`, and `1-Click Demo Store` to `Ctrl+K`, documents `F2` and `Alt+S` in Keyboard Shortcuts, and fixes `isModuleEnabled('inventory', enabledModules)` argument order for `MobileBottomBar`.

### How to update
- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.4.0` → `v5.5.0`).
- **Desktop / Portable (`Free-GST-Billing.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.5.0.zip` and copy all files except your `data/` folder over your existing installation.

---

## [5.4.0] - 2026-11-21

**Commercial SaaS & POS Design Overhaul — Glass Sticky Command Bar, 4-Section Executive Navigation, Dedicated Connect & Sync Hub, All New Functions Hub, Dynamic Executive KPI Grid, 4-Pillar Segmented Reports & Always-Accessible SOS Button.**

### Added & Upgraded
- **Modern SaaS & POS Design System (`src/index.css`)**: Clean Slate & Royal Indigo Light/Dark tokens (`--bg-app`, `--bg-glass`, `--brand-gradient`, `--border-subtle`, `--shadow-sm`), `.pro-card` hover elevation, `.btn-gradient` primary CTA, `.segmented-tabs`, and sticky glassmorphism `.app-topbar` with live `Online & PWA Ready` / `Mobile Synced` status pills and `F2` New Bill shortcut.
- **4-Section Sidebar + Dedicated Connect & Sync Hub (`src/components/ConnectAndSyncHub.jsx`, `src/components/SidebarMenu.jsx`)**: Organizes sidebar navigation into **Billing & Khata**, **Stock & Purchase**, **Connect & Sync**, and **Tax, Accounting & CA**, elevating **1. Mobile ↔ Laptop 5G Live Sync**, **2. WhatsApp B2B Storefront**, **3. PC Folder & Auto-Backup**, and **4. Scale, POS & Tally Import** into a dedicated step-by-step workspace.
- **Dedicated All New Functions Tab + 4-Pillar Segmented Reports + Executive KPI Grid (`src/components/NewFunctionsAndSyncHub.jsx`, `src/components/ReportsWorkspace.jsx`, `src/components/ExecutiveKpiGrid.jsx`)**: Adds a searchable 14-module **All New Functions Hub** tab, organizes Reports into 4 clean segmented sub-tabs (**Financial Statements**, **Party, Stock & Aging**, **Income Tax & 2B**, **CA Audit & Year-End**), and upgrades Dashboard headline stats with top-accent `.pro-card` KPI cards.
- **Always-Accessible SOS Help & Review Button (`src/components/SosHelpReviewButton.jsx`)**: Adds Topbar `🆘 SOS` button + floating `🆘 SOS · Help & Review` launcher (`Alt+S`, hidden on `@media print`) wired directly to Zero-Login Error Support, Star Review, Hinglish GST Dictionary & Demo Store.

### How to update
- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.3.0` → `v5.4.0`).
- **Desktop / Portable (`Free-GST-Billing.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.4.0.zip` and copy all files except your `data/` folder over your existing installation.

---

## [5.3.0] - 2026-11-21

**Enterprise Year-End Rollover, CA Multi-Client `.bharatca` Hub, GSTR-2B ITC Action Sheet & Zero-Login Support Edition.**

### Added & Improved
- **Multi-Financial Year Rollover Wizard (`src/utils/yearEndRolloverEngine.js`, `src/components/YearEndRolloverPanel.jsx`)**: Automates 31-March Closing Stock valuation (AS-2 / ICDS-II lower of cost or NRV), party-wise Sundry Debtors & Sundry Creditors closing schedules (with Section 43B(h) MSME year-end alerts), idempotent balanced 1-April Opening Balance Journal Voucher (`Dr === Cr` verified), CGST Rule 46(b) new-FY series guidance, and optional Period Lock up to 31 March.
- **CA Multi-Client `.bharatca` Reviewer Hub (`src/utils/caReviewerAnd2bActionEngine.js`, `src/components/CaMultiClientHubPanel.jsx`)**: Allows Chartered Accountants to batch-load 20–50+ plain or AES-256-GCM encrypted `.bharatca` client packages, re-verifies each client's SHA-256 Audit Hash Chain & Trial Balance, ranks `CRITICAL` / `REVIEW` / `CLEAN` clients, and exports a consolidated CA Practice Portfolio Matrix.
- **GSTR-2B vs Purchase Register "Action Taken" ITC Sheet (`src/components/EnterpriseAiHub.jsx`)**: Upgrades AI Fuzzy GSTR-2B reconciliation with stateful per-invoice `Accept ITC (Table 4A)` / `Keep Pending` / `Defer (Missing in 2B - Sec 16(2)(aa))` / `Reject (Sec 17(5) - Table 4D)` decisions, statutory DRC-01C mismatch warnings, live GSTR-3B Table 4 totals, and exportable CA ITC Action Statements.
- **Zero-Login Direct Feedback & Error Bridge + High-Contrast UI + Settings-Scoped Health (`src/utils/zeroLoginFeedback.js`, `src/components/HelpDeskAndReviewModal.jsx`, `src/components/SettingsView.jsx`)**: Replaces mandatory GitHub login with 1-click Zero-Login Direct Submit (local inbox + Web3Forms / Google Form / `/api/feedback` server inbox), fixes dark-mode text contrast in the Help Desk modal, and relocates System, Backup & Data Hygiene Status exclusively to `Settings -> Data & Backups`.

### How to update
- **Web & Installable PWA**: Refresh the page or click **Update** in **Settings → About & Updates** (`v5.2.0` → `v5.3.0`).
- **Desktop / Portable (`Free-GST-Billing.zip`)**: Click **Update** in **Settings**, or download `Free-GST-Billing-v5.3.0.zip` and copy all files except your `data/` folder over your existing installation.

---

## [5.2.0] - 2026-11-21

**Complete Polish, Honest Global Progress, Scoped System Health, Hinglish GST Dictionary & In-App Help Desk Edition — Full `P0`/`P1` Tax & Schema Hardening + Unified Global Activity Drawer + Privacy-Safe Support & Shopkeeper Essentials.**

### Added & Hardened
- **Unified Global Activity & Progress Drawer + Honest Tracked Downloads (`src/utils/operationRegistry.js`, `src/utils/trackedDownload.js`, `src/components/OperationProgressBar.jsx`)**: Tracks concurrent Invoice PDF, Bulk PDF/ZIP (`done/total` + Cancel), GSTR-1/3B JSON/CSV, GSTR-2B Reconciliation, `.json`/`.fgsb` Backups & Restore/Verify, `.bharatca`, Tally/Vyapar Import (`n/total`), P2P Queue → Host ACK, and Storage Self-Heal (`1/9..9/9`) with category icons, WCAG ARIA (`aria-valuenow` omitted when indeterminate), strict PII redaction (`[GSTIN]`, `[PAN]`, `[PHONE]`, `[PIN]`), and honest `DOWNLOAD_INITIATED` (`"File ready; browser download initiated"`) semantics.
- **8-Point Scoped System, Backup & Data Hygiene Scorecard (`src/utils/systemHealthEvaluator.js`, `src/components/SystemHealthScorecard.jsx`)**: Evaluates real profile/FY-scoped records across `System`, `Backup`, `Sync`, `Data Hygiene` (strict 4/6/8-digit numeric HSN regex), and `Compliance Advisory` (reporting `unknown` on empty inventory or untagged MSME purchases rather than false `"100% Safe"`).
- **Serverless In-App Help Desk, Privacy-Safe Error Reporter, Review Card & Hinglish GST Dictionary (`src/components/HelpDeskAndReviewModal.jsx`, `src/components/HelpDictionaryPanel.jsx`, `src/data/helpDictionary.js`)**: Instant Hinglish troubleshooting FAQ, searchable 14-term GST & Income Tax glossary (`HSN`, `ITC`, `GSTR-1/2B/3B/9`, `Sec 43B(h)`, `44AD`, `87A`, `Credit Note`, `FEFO`, `BOM`, `RCM`, `E-Way Bill`), 1-click PII-sanitized GitHub/WhatsApp diagnostic reporter wired to failed operations, and structured 1–5 star review cards.
- **Shopkeeper Essentials (`src/utils/shopEssentials.js`)**: Salted hash + 5-attempt lockout **Staff / Operator Lock PIN**, **1-Click Canonical Sandbox / Demo Store** loader, and **1-Click WhatsApp + Dynamic `upi://pay` Khata Reminder**.
- **`P0-1` Canonical Product GST Schema (`src/utils/canonicalAdapter.js`)**: Unifies `taxPercent` and `gstRate` across `InventoryView`, `InvoiceGenerator`, `#b2b-catalog=z.`, Shareable HTML Catalog, WebRTC P2P, and Tally/Vyapar Importer so standard 5%/12%/18%/28% products never drop to `0%` GST.
- **`P0-2` Canonical Invoice, Credit Note, FY & COGS Engine (`itrAndTaxEngine.js`, `gstNoticeShield.js`, `autonomousMunimAnd43B.js`)**: Reads `data.totals.taxableAmount` & `cgst`/`sgst`/`utgst`/`igst`/`cess` (so a ₹100 + ₹18 GST saved invoice reports exact ₹100 taxable turnover & ₹18 GST in both ITR-3/4 and GSTR-9), subtracts hyphenated `'credit-note'` documents, skips cancelled/quotation/proforma/challan/sales-order documents, enforces Financial Year (`FY`) + Business (`ownerGstin`) filtering, and adds Opening/Closing Stock COGS inputs.
- **`P0-5` & `P1` Verified WebRTC P2P Storage, Persistent Host Dedupe & 6-Digit Rate-Limited PIN (`webrtcP2pSync.js`)**: Verifies `localStorage` read-back before claiming `queued: true` (returning `storageError: true` + auto-downloading emergency JSON on `QuotaExceededError`), persists Counter PC `queueId` deduplication across reloads, upgrades to a 6-digit PIN with 5-attempt lockout, and scrubs `?pin=` from browser history.
- **`P0-6` & `P1` High-Fidelity Tally XML / Vyapar Migration, Atomic Rollback, `SECURITY.md` & Portal Extension (`legacyImporter.js`, `SECURITY.md`, `companion-extension/`)**: Preserves Tally `<ALLINVENTORYENTRIES.LIST>` items and `<LEDGERENTRIES.LIST>` CGST/SGST/IGST breakup, surfaces warnings on ledger-only vouchers, adds atomic batch rollback on migration & BOM saves, updates `SECURITY.md` to official repository advisories, and reports exact matched/missing field counts in `companion-extension`.

---

## [5.1.0] - 2026-11-21

**Audit-Hardened Statutory Tax & POS Polish Edition — CBDT Sec 44AD/44ADA 5%-Cash Cap, Sec 87A Marginal Relief, MSMED Sec 15 (15d vs 45d) 43B(h) Accuracy, `fflate`-Compressed `#b2b-catalog=z.` URLs, Shop POS / CA Pro Mode Toggle & Rich OpenGraph Banner.**

### Added & Hardened
- **Statutory ITR-3/4 & Sec 87A Marginal Relief (`src/utils/itrAndTaxEngine.js`)**: Enforces statutory ≤5% cash-receipt condition for enhanced ₹3 Cr (44AD) / ₹75L (44ADA) limits, implements Section 87A Proviso Marginal Relief above ₹12,00,000 + Surcharge, validates AIS/TIS JSON schemas strictly, and extracts live TDS deductions from books for Form 26Q (Q1–Q4).
- **MSMED Act Sec 15 (15d vs 45d) & Live Product FEFO (`src/utils/autonomousMunimAnd43B.js` + `AutonomousOsPanels.jsx`)**: Enforces 15-day statutory deadline when no written agreement exists (max 45 days with agreement), defaults to verified MSME suppliers only (`isMsme`/`udyamNo`), and runs FEFO expiry allocation directly on live inventory batches.
- **`fflate`-Compressed `#b2b-catalog=z.` Storefront, Progressive Disclosure Toggle & Social Preview**: Shrinks WhatsApp catalog links by ~65% via `fflate` deflate compression (up to 150 items + legacy uncompressed backward compatibility + snapshot timestamp), adds **🏪 Shop POS vs 📊 CA & Pro ERP** sidebar toggle (`WorkspaceModeToggle.jsx`), and ships `public/og-banner.png` OpenGraph & Twitter preview cards.

---

## [5.0.0] - 2026-11-21

**Autonomous Bharat Business & Tax OS — Unifying Tax2Win/CompuTax (ITR-3/4 + AIS/26AS + Form 26Q + Zero-GSP Portal Bridge), TallyPrime (Multi-Godown + FEFO + Manufacturing BOM), and Next-Gen AI (Sec 43B(h) MSME 45-Day Shield + Margin Arbitrage Munim + Serverless `#b2b-catalog=` Storefront).**

### Added
- **Module A — ITR-3/4, AIS/26AS & TDS Form 26Q Engine (`src/utils/itrAndTaxEngine.js`)**: Parses Income Tax AIS/TIS JSON, compares ITR-3 vs Sec 44AD/44ADA ITR-4 Sugam under AY 2027-28 New Regime slabs (including Sec 87A ₹12L rebate), and generates RPU-ready Form 26Q `.txt` files.
- **Module B — Multi-Godown, FEFO Batch Allocator, Manufacturing BOM & E-Way Tracker (`src/utils/godownAndManufacturing.js`)**: Inter-godown stock transfers with Challan, FEFO expiry-sorted batch allocation, Raw-to-Finished BOM landed cost calculation, and 6-hour pre-expiry E-Way Bill extension alerts.
- **Module C — Zero-GSP Chrome/Edge Companion Extension (`companion-extension/`)**: Manifest V3 bridge auto-filling `ewaybillgst.gov.in` and `gst.gov.in` directly from Bharat GST Free Billing with ₹0 GSP API cost.
- **Module D — Sec 43B(h) MSME Shield, Autonomous AI Munim & Serverless Storefront (`src/utils/autonomousMunimAnd43B.js` + `ServerlessCatalogModal.jsx`)**: 45-day MSME tax disallowance countdown, purchase rate hike / margin erosion detector with 1-click reprice, and UTF-8 URL-compressed `#b2b-catalog=` WhatsApp Mini Storefront.

---

## [3.3.0] - 2026-11-21

**Hardened Resilient 5G WebRTC P2P Sync (Offline Sync Queue + Auto-Reconnect), 1-Click Tally XML / Vyapar Excel Importer & Community Launch Kit (`LAUNCH_KIT.md`).**

### Added
- **Hardened WebRTC P2P Sync (`src/utils/webrtcP2pSync.js`)**: Durable local Offline Sync Queue (`bharatgst_p2p_offline_queue`), 10s `PING`/`PONG` heartbeat, automatic 3s reconnect + queue auto-flush, and Counter PC idempotent `queueId` deduplication so zero godown orders are lost when 5G fluctuates.
- **1-Click Tally XML & Vyapar Excel Migration Bridge (`src/utils/legacyImporter.js`)**: Zero-CVE `fflate` `.xlsx`/`.csv` reader + UTF-16LE BOM-safe Tally XML parser importing Customers, HSN Stock Items, Opening Balances, and Tally Sales Vouchers in one click.
- **Community & Product Launch Kit (`LAUNCH_KIT.md`)**: Ready-to-publish launch copy for LinkedIn, Reddit, and Product Hunt.

---

## [3.2.0] - 2026-11-21

**Serverless WebRTC 5G Mobile ↔ PC Live Sync (QR + 4-Digit Counter PIN + Mobile Godown Order Pad).**

### Added
- **Serverless WebRTC P2P Mobile-to-PC Live Sync (`src/utils/webrtcP2pSync.js` + `EnterpriseAiHub.jsx`)**: Connects staff phones (even on 5G mobile data) directly to the Counter PC (broadband/Wi-Fi) via scannable QR + 4-digit Counter Security PIN (`BGST-XXXXXX`). Automatically streams live product stock/rates to the mobile order pad and pushes instant Tax Invoices / Sales Orders straight into the Counter PC's IndexedDB & `BharatGST-Live-Mirror.json` with ₹0 server cost.

---

## [3.1.0] - 2026-11-21

**Enterprise Browser-Native ERP + AI Compliance OS: GST Notice Shield (Sec 17(5) & Rule 37), GSTR-9/CMP-08, AI Fuzzy GSTR-2B, 30-Day Cash/Dead-Stock Forecaster, FIFO Settlement, B2B Catalog, Multi-Tab Live Sync, WebSerial Scale & Silent ESC/POS.**

### Added
- **AI GST Notice Shield & GSTR-9 / CMP-08 Working Papers (`src/utils/gstNoticeShield.js`)**: Flags Section 17(5) blocked ITC, CGST Rule 37 (>180-day unpaid supplier ITC reversal + 18% interest), and Rule 138 E-Way Bill (>₹50,000) risks + GSTR-9 Annual Return (Tables 4, 6, 9, 17) & CMP-08 summaries.
- **AI Fuzzy GSTR-2B Matcher (`src/utils/fuzzyGstr2b.js`)**: Reconciles portal `GSTR-2B.json` against Purchase Bills using Levenshtein distance + trailing numeric core + ±₹2 tolerance, with 1-click WhatsApp supplier notices for missing ITC.
- **On-Device 30-Day Cash-Flow & Dead-Stock Forecaster (`src/utils/aiForecaster.js`)**: Predicts 30-day inflows/outflows, locked dead-stock capital, and fast-moving stockout countdowns.
- **Smart FIFO Lump-Sum Allocator, Shareable B2B Catalog & Multi-Tab Sync (`src/utils/fifoAndCatalog.js` + `BroadcastChannel`)**: Settles customer lump-sum receipts oldest-invoice-first, exports standalone HTML B2B Digital Catalogs with WhatsApp order parsing, and syncs open tabs in real time.
- **Direct Browser Hardware Bridge (`src/utils/hardwareBridge.js`)**: WebSerial electronic weighing scale live capture (kg/g) and WebUSB/WebSerial native ESC/POS 0.2s silent thermal printing.

---

## [3.0.0] - 2026-11-21

**Full Double-Entry CA Accounting (`F4–F7`, Trial Balance, Schedule III Balance Sheet), Tamper-Proof SHA-256 Audit Chain, `.bharatca` CA Desk & Multi-OS Desktop Installers.**

### Added
- **Full Double-Entry Accounting Engine (`src/utils/doubleEntry.js` + `AccountingDesk.jsx`)**: Automatic balanced Debit/Credit ledger postings from Sales Invoices, Credit Notes, Purchase Bills, Debit Notes & Expenses (`Debit === Credit` to ₹0.00) + Tally-style `F4 Contra`, `F5 Payment`, `F6 Receipt` & `F7 Journal Vouchers`, live **Trial Balance**, and **Schedule III Balance Sheet** (with Closing Inventory Valuation & Net Profit bridge) inside *Reports*.
- **Tamper-Proof SHA-256 Hash-Chained Audit Trail (`src/utils/hashChain.js`)**: Chains every voucher from Genesis (`0000…0000`) to HEAD with cryptographic SHA-256 digests (MCA Rule 3(1) ready) and 1-click verification.
- **`.bharatca` Encrypted CA Workpaper Desk**: Export and inspect optional **AES-256-GCM + PBKDF2-SHA256 (310,000 rounds)** encrypted `.bharatca` workpaper bundles containing Trial Balance, Balance Sheet, GST Readiness Score, Vouchers & SHA-256 Audit Proof.
- **Pre-Built Multi-OS Desktop Installers & Docker**: Added `Dockerfile`, `docker-compose.yml`, and automated GitHub Actions release workflow (`.github/workflows/release-installers.yml`) building Windows Setup `.exe`, Linux `.deb` & `.AppImage`, macOS App Bundle, Universal Portable ZIP, and Offline User Guide ZIP on Node.js 22 LTS.

---

## [2.7.0] - 2026-11-21

**Real-Time PC Hard-Drive Live Mirroring, Non-Evictable Storage Lock & Pre-Rendered Technical Specification (`llms.txt`).**

### Added
- **Real-Time PC Hard-Drive Live Mirroring (`BharatGST-Live-Mirror.json`)**: When a local folder is linked via File System Access API in *Settings → Data & Backups*, every invoice/client/product save automatically mirrors `BharatGST-Live-Mirror.json` directly onto your physical hard drive in real time — protecting books even if browser site data is cleared or the browser is uninstalled.
- **Automatic Non-Evictable Browser Storage Lock**: Requests `navigator.storage.persist()` automatically on startup.
- **Pre-Rendered Semantic HTML Shell & `/llms.txt`**: Non-JS web crawlers, search engines, and AI evaluation tools now read the complete verifiable 50+ module architecture directly from `index.html` and `/llms.txt`.

---

## [2.6.0] - 2026-11-21

**AI Voice Billing, CA Pre-Filing GST Auditor, Daily Continuous Auto-Update Engine & Windows 11 High-DPI Laptop Polish.**

### Added
- **Bharat AI Voice & Fast Command Billing**: Speak or type naturally in Hinglish, Hindi (`हिंदी`) or Indian English inside New Invoice (`🎙️ Voice Bill`) to auto-match saved Clients, Products, HSN/SAC codes, Rates, Units, and GST slabs completely offline.
- **Pre-Filing CA GST Health Auditor**: Automatic 0–100% GST Portal Readiness Score inside GST Returns checking 15-digit GSTIN Mod-36 checksums, HSN/SAC completeness, State/POS consistency, Rule 46 gapless invoice numbering, and E-Way Bill thresholds with 1-click Audit CSV export.
- **Daily Continuous Auto-Update Center (`v2.6.0`)**: Live update checking against `version.json`, toggleable idle auto-update, 1-click Service Worker refresh, and live sidebar version badge.
- **10 Complete GST & Business Document Types**: Tax Invoice, Proforma Invoice, Quotation / Estimate, Credit Note, Debit Note, Bill of Supply, Composition Bill, Sales Order, Purchase Order, and Delivery Challan.

### Fixed
- **Windows 11 High-DPI Laptop Layouts (`125%–200%` scale)**: Eliminated horizontal overflow on New Invoice, fixed clipped toolbar buttons, added container-queried Print & PDF responsive controls, and removed sidebar badge overlap.
- **Security & Encryption Documentation**: Unified WebCrypto AES-256-GCM + PBKDF2-SHA256 (310,000-round) vault documentation across the Complete Guide and README.

---

## [2.5.0] - 2026-11-20

**End-to-End Live Print & PDF Engine, 9-Check Self-Healing Diagnostics & Complete Guide Rebrand.**

### Added
- **Live End-to-End Print & PDF Sync**: Every template, 8 colour palettes, 5 Indian bill languages (English, Hindi, Tamil, Marathi, Bengali), A4/A5 & 58mm/80mm thermal POS settings sync live across Settings, Invoice Editor, and PDF exports.
- **9-Point Startup Self-Heal Engine**: Automatic non-destructive startup verification of IndexedDB quota, invoice sequence counters, backup freshness, and crash-loop Safe Mode recovery.
- **Complete Self-Hosted User Guide**: 35 offline-ready documentation pages with instant full-text search.

---

## [2.4.0] - 2026-11-19

**AES-256-GCM Encrypted Vault, Multi-Staff Role Lock, Smart Notification Center & Encrypted `.fgsb` Backups.**

### Added
- **WebCrypto AES-256-GCM + PBKDF2-SHA256 (310,000 Rounds) Vault**: Hardware Passkey / Fingerprint unlock, 24-character offline Recovery Key card, and Multi-Staff Role PINs (`Owner`, `Billing Staff`, `CA / Accountant`).
- **Encrypted `.fgsb` Backup Center & Google Drive Sync**: Password-encrypted backups, automatic snapshots, and optional Google Drive PDF/backup upload.
- **Smart Notification Center**: Live alerts for overdue receivables, low stock, expiring batches, and upcoming GSTR-1 / GSTR-3B filing dates.

---

## [2.3.0] - 2026-11-18

**9 Indian Industry Presets, Native Mobile Bottom Bar & Strict Offline GSTIN/IFSC/UPI Validation.**

### Added
- **9 Specialized Indian Industry Presets**: Pharmacy (Batch, Expiry, Drug Licence), Mobile/Electronics (IMEI, Serial, Warranty), Jewellery (Purity, Gross/Net Wt, Making Charges), Kirana POS, Transport (LR, Vehicle No.), Textiles, Auto Parts, Hardware, and IT/Freelance.
- **Strict Offline Validation**: Modulo-36 GSTIN checksum verification, automatic State + PAN extraction, IFSC, PAN, PIN, and UPI ID validation.
- **Mobile Touch Ergonomics**: Native 5-tab mobile bottom navigation bar and instant Edit / Live Preview switcher.

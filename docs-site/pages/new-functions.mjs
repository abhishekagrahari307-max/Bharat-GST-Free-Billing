const ui = (s) => `<span class="ui">${s}</span>`;

export default [
{
  slug: 'new-functions',
  title: 'All 15 Pro Functions, Connect & Sync Hub & Every App Tab Explained',
  nav: '15 Pro Functions & Tabs',
  lead: 'Step-by-step guide to every advanced module inside Connect & Sync and All New Functions — plus a complete map of every tab and sub-tab across GST Returns, Reports, Income Tax, Notifications, and Settings.',
  body: `
<div class="note tip"><strong>Open any function in 1 second with <kbd>Ctrl</kbd> + <kbd>K</kbd></strong>
<p>Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (or tap <b>Search</b> on mobile) and type English, Hindi, or Hinglish — for example <code>2b</code>, <code>gstr-9</code>, <code>kanta</code>, <code>godown</code>, <code>43b</code>, <code>rollover</code>, <code>sound</code>, or <code>remind later</code> — to jump straight into that exact module or inner tab.</p></div>
<div class="note info"><strong>v6.2 tools</strong><p>Ask <b>Munim</b> for grounded offline GST, tax and User Guide answers from SOS Help or Ctrl+K. The <b>Guided Spotlight Tour</b> shows the main work areas in English or Hinglish. In Settings, the live browser voice picker, cache repair and import duplicate warnings are also available. These browser helpers work without another service; cloud AI remains subject to the displayed daily request limit.</p></div>

<section id="overview">
<h2>How Connect &amp; Sync and All New Functions Hub Work</h2>
<p>In the left sidebar under <b>Connect &amp; Sync</b> (and on the Dashboard quick-launch bar), you have two dedicated hubs:</p>
<ul>
  <li><b>📱 Connect &amp; Sync</b>: Step-by-step setup wizard with 4 focused tabs — ${ui('1. 5G Mobile ↔ Laptop Sync')}, ${ui('2. WhatsApp B2B Storefront')}, ${ui('3. PC Folder Live Mirror')}, and ${ui('4. All 15 New Functions')}.</li>
  <li><b>✨ All New Functions</b>: Unified workspace hosting all 15 Pro modules with category filter pills (<b>All</b>, <b>Connect &amp; Sync</b>, <b>Hardware &amp; POS</b>, <b>GST, Tax &amp; CA</b>, <b>Inventory &amp; AI</b>) and instant English + Hindi/Hinglish search.</li>
</ul>
<p>You can also jump directly into any module from <a href="settings.html#features">Settings → Features</a> or from the 6 Pro Module chips at the top of the <a href="dashboard.html">Dashboard</a>.</p>
</section>

<section id="cloud-sync">
<h2>1. $0/mo Cloud Sync &amp; 24 Free AI Models</h2>
<p>Syncs your encrypted business data across unlimited phones and PCs using <b>Mumbai (ap-south-1) Supabase PostgreSQL + Cloudflare D1/R2</b>, and unlocks 24 free cloud AI models alongside the built-in 100% offline parser.</p>
<ol class="steps">
  <li><strong>Open Cloud &amp; Free AI</strong>Go to <b>✨ All New Functions</b> → ${ui('$0/mo Cloud & 24 Free AI')}.</li>
  <li><strong>Set Tenant ID &amp; Secret Sync Key</strong>Create a private Business Tenant ID and strong Sync Key (min 8 characters). Only devices with your exact Secret Sync Key can push or pull your tenant&apos;s encrypted snapshot.</li>
  <li><strong>Push or Pull Snapshot</strong>Click ${ui('Push Encrypted Backup to Cloud')} on Device A, then enter the same Tenant ID + Sync Key on Device B and click ${ui('Pull from Cloud')}.</li>
  <li><strong>Optional Free AI Keys</strong>Paste a free API key from Google Gemini AI Studio, Groq, OpenRouter, Cerebras, or Mistral to use ultra-fast cloud LLMs for complex Hinglish voice bills and CA queries.</li>
</ol>
</section>

<section id="p2p-sync">
<h2>2. 5G WebRTC Mobile &harr; Counter PC Live Sync</h2>
<p>Connects staff phones (even on 5G mobile data, with no shared Wi-Fi router needed) directly to your Counter PC using encrypted peer-to-peer WebRTC.</p>
<ol class="steps">
  <li><strong>Start Counter Host on PC</strong>Open <b>Connect &amp; Sync</b> → ${ui('1. 5G Mobile ↔ Laptop Sync')}, choose <b>Counter PC (Host)</b>, and note the <b>Room Code + 4-Digit Counter PIN</b> (or QR code).</li>
  <li><strong>Pair Staff Phone</strong>Open Bharat GST on your phone, scan the QR or enter the Room Code + 4-Digit PIN, and tap ${ui('Connect to Counter')}.</li>
  <li><strong>Bill Even When 5G Drops</strong>If mobile network drops mid-rush, bills save into a durable local <b>Offline Sync Queue</b> and auto-flush to the Counter PC as soon as connection resumes.</li>
</ol>
</section>

<section id="hardware-pos">
<h2>3. Weighing Scale (Kanta) &amp; Silent USB ESC/POS Thermal Printer</h2>
<p>Connects physical shop counter hardware directly to Chrome or Edge without installing paid middleware drivers.</p>
<ul>
  <li><b>Electronic Weighing Scale (WebSerial)</b>: Click ${ui('Connect Weighing Scale (COM/USB)')}, pick your scale&apos;s USB/Serial port and baud rate (typically <code>9600</code>), and capture live <code>kg</code> / <code>g</code> weight straight into invoice item quantities.</li>
  <li><b>Silent USB Thermal Printer (WebUSB ESC/POS)</b>: Click ${ui('Pair USB Thermal Printer')} to stream native ESC/POS bytes + auto-cut commands straight to 58mm or 80mm USB receipt printers with zero browser print popup.</li>
</ul>
</section>

<section id="tally-vyapar">
<h2>4. 1-Click Tally XML &amp; Vyapar Excel Migration Importer</h2>
<p>Brings your existing books into Bharat GST Free Billing in under 60 seconds without manual re-typing.</p>
<ul>
  <li><b>TallyPrime / Tally.ERP9 XML</b>: Export <code>Masters.xml</code> or <code>DayBook.xml</code> from Tally and drop the file into ${ui('Tally & Vyapar Import')} to import Sundry Debtors/Creditors (with GSTIN &amp; State), Stock Items (with HSN, GST % &amp; Opening Stock), and Sales Vouchers.</li>
  <li><b>Vyapar / Busy / Marg Excel or CSV</b>: Drop your exported <code>.xlsx</code> or <code>.csv</code> sheet — columns are auto-mapped and de-duplicated before import.</li>
</ul>
</section>

<section id="b2b-fifo">
<h2>5. WhatsApp B2B Digital Catalog &amp; Smart FIFO Bill Settlement</h2>
<p>Turns your product inventory into a zero-server wholesale ordering storefront and automates lump-sum udhaar recovery.</p>
<ul>
  <li><b>Shareable WhatsApp Storefront</b>: Click ${ui('Copy Shareable Catalog Link')} (<code>#b2b-catalog=...</code>) or ${ui('Download Standalone HTML Catalog')} and send it on WhatsApp. Buyers tap items and quantities and send back a structured WhatsApp order that converts into a GST Tax Invoice in 1 click.</li>
  <li><b>Smart FIFO Lump-Sum Settlement</b>: When a party pays ₹25,000 against 6 pending bills, enter the lump sum — FIFO automatically settles the oldest unpaid invoices first, marks partial balances, and generates a WhatsApp settlement receipt.</li>
</ul>
</section>

<section id="fy-rollover">
<h2>6. 1-Click Year-End FY Rollover (31 March &rarr; 1 April)</h2>
<p>Transitions your business smoothly into the new Indian Financial Year (April–March) without losing historical ledgers.</p>
<ol class="steps">
  <li><strong>Preview Closing Balances</strong>Open <b>✨ All New Functions</b> → ${ui('Year-End FY Rollover')} to review closing inventory valuation, party-wise receivable/payable balances, and invoice counters.</li>
  <li><strong>Download Archive Snapshot</strong>Click ${ui('Export Prior-FY Archive')} to save a sealed JSON/ZIP copy of the ending financial year.</li>
  <li><strong>Execute Rollover &amp; Lock Old FY</strong>Carries forward closing stock &amp; party opening balances, resets your new-year bill prefix (e.g. <code>INV/2026-27/0001</code>), and optionally locks prior-FY vouchers against accidental edits.</li>
</ol>
</section>

<section id="ca-hub">
<h2>7. Multi-Client CA Practice Reviewer Hub (<code>.bharatca</code>)</h2>
<p>Built for Chartered Accountants, Tax Practitioners, and multi-branch owners reviewing multiple businesses on one desk.</p>
<ul>
  <li>Import multiple client <code>.bharatca</code> encrypted workpaper packages simultaneously.</li>
  <li>Verify cryptographic <b>SHA-256 Audit Chain</b> integrity (MCA Rule 3(1) compliant) so any altered historical bill is spotted immediately.</li>
  <li>Compare client turnover, Output GST, ITC, Trial Balance, Schedule III Balance Sheet, and GST Readiness Score from one dashboard.</li>
</ul>
</section>

<section id="gstr2b-action">
<h2>8. GSTR-2B ITC Action Sheet &amp; GST Portal Auto-Fill Bridge</h2>
<p>Implements complete <b>CGST Section 16(2)(aa)</b> Input Tax Credit discipline alongside fuzzy supplier bill matching.</p>
<ul>
  <li>Upload your GST Portal <code>GSTR-2B.json</code> file — invoices match automatically even when<code>INV/2026/045</code> is typed as <code>inv-45</code> (within ±₹2 rounding tolerance).</li>
  <li>Mark every supplier invoice as <b>ACCEPT</b> (claim now), <b>PENDING / DEFER</b> (goods in transit or hold for next month), or <b>REJECT</b> (wrong GSTIN or ineligible ITC) to auto-compute exact <b>GSTR-3B Table 4(A)(5) &amp; 4(B)(2)</b> numbers.</li>
  <li>Use the <b>Zero-GSP Chrome/Edge Bookmarklet</b> to copy/assist GST Portal return table entry with zero paid GSP API fees.</li>
</ul>
</section>

<section id="gst-notice-shield">
<h2>9. AI GST Notice Prevention Shield &amp; GSTR-9 / CMP-08</h2>
<p>Pre-audits your books for the exact triggers that generate automated GST DRC-01B / DRC-01C / ASMT-10 portal notices:</p>
<ul>
  <li><b>Section 17(5) Blocked ITC</b>: Flags personal, food/catering, motor vehicle, or non-business expense credits before they enter GSTR-3B.</li>
  <li><b>CGST Rule 37 (180-Day Supplier Payment Rule)</b>: Detects purchase bills unpaid beyond 180 days from invoice date where claimed ITC must be reversed with 18% interest.</li>
  <li><b>Rule 138 E-Way Bill Check</b>: Flags goods consignments above ₹50,000 missing an E-Way Bill number.</li>
  <li><b>GSTR-9 Annual Return &amp; CMP-08 Working Papers</b>: Compiles full-year outward supplies (Table 4 &amp; 5), ITC availed (Table 6), HSN summary (Table 17), and Composition quarterly CMP-08 figures (also available directly inside <a href="gst-returns.html#gstr-9">GST Returns → GSTR-9 / CMP-08</a>).</li>
</ul>
</section>

<section id="ai-munim-43bh">
<h2>10. Autonomous AI Munim &amp; Income Tax Sec 43B(h) MSME Shield</h2>
<ul>
  <li><b>AI Munim</b>: Continuously watches selling rates vs purchase cost (margin drop alerts), chronic overdue debtors, and tax-saving opportunities offline.</li>
  <li><b>Section 43B(h) 45-Day MSME Deduction Shield</b>: Tracks unpaid Micro &amp; Small Udyam supplier bills approaching the strict 15-day (no written agreement) or 45-day (written agreement) limit before 31 March — showing exact Income Tax disallowance risk if left unpaid at year-end.</li>
</ul>
</section>

<section id="itr-26q-ais">
<h2>11. ITR-3 vs ITR-4 Engine, AIS / 26AS Parser &amp; Form 26Q TDS</h2>
<ul>
  <li><b>ITR-3 vs ITR-4 Optimizer</b>: Compares Regular Books (ITR-3) vs Presumptive Taxation (Sec 44AD 6%/8% &amp; Sec 44ADA 50%) under the latest FY 2025-26 / AY 2026-27 New Regime slabs (including zero tax up to ₹12 Lakh via enhanced Sec 87A rebate).</li>
  <li><b>AIS / TIS &amp; Form 26AS JSON Reconciler</b>: Upload your Income Tax Portal AIS/26AS JSON to detect unreported bank interest, high-value SFT turnover mismatches, or missing 194C/194J/194Q TDS credits.</li>
  <li><b>Form 26Q Quarterly TDS Return</b>: Computes section-wise deductee rows, challan summaries, and NSDL RPU-ready CSV/text worksheets.</li>
</ul>
</section>

<section id="godown-fefo-bom">
<h2>12. Multi-Godown Warehouse Transfer, FEFO Expiry &amp; Manufacturing BOM</h2>
<ul>
  <li><b>Multi-Godown / Branch Stock</b>: Track stock across Main Shop, Godown, and Branch locations and print internal GST-exempt <b>Delivery Challan Stock Transfers</b>.</li>
  <li><b>FEFO (First-Expiry, First-Out) Batch Allocator</b>: Ideal for Pharmacy, Medical, FMCG, and Food — automatically picks the earliest-expiring batch first and blocks expired batches.</li>
  <li><b>Manufacturing Bill of Materials (BOM)</b>: Define raw-material recipes (e.g. fabric + buttons + labour &rarr; finished garment) and run 1-click production assemblies that deduct raw stock and add finished goods at exact unit cost.</li>
</ul>
</section>

<section id="cashflow-forecast">
<h2>13. 30-Day Cash-Flow &amp; Dead-Stock AI Forecaster</h2>
<p>Projects your next 30 days of expected customer collections vs supplier payables, highlights <b>Dead Stock</b> (items with zero sales in 60–90+ days locking working capital), and predicts exact days-to-stockout for your fastest-selling SKUs.</p>
</section>

<section id="sos-dictionary-health">
<h2>14 &amp; 15. SOS Support, Hinglish GST Dictionary, Demo Store &amp; System Health</h2>
<ul>
  <li><b>🆘 SOS Help &amp; Review Button</b>: Always available in the top bar — send zero-login bug reports, feature requests, or star ratings, or browse the built-in <b>Hinglish GST &amp; Tax Dictionary</b> (GSTIN, HSN, CGST/SGST/IGST, GSTR-2B, RCM, Sec 43B(h), LUT explained in everyday Hindi + English).</li>
  <li><b>1-Click Sample Demo Store</b>: Load realistic sample Indian invoices, products, and clients on a new install to test printing and GST returns, then wipe demo data cleanly in 1 click.</li>
  <li><b>PC Folder Live Mirror &amp; Backup Health Scorecard</b>: Auto-mirrors encrypted JSON backups to a local PC folder (which OneDrive/Google Drive/Dropbox can sync) and scores your backup freshness from 0–100%.</li>
</ul>
</section>

<section id="all-tabs-map">
<h2>Complete Map of Every Screen &amp; Inner Tab in the App</h2>
<p>Every screen below and every inner tab can be opened directly from the sidebar or via <kbd>Ctrl</kbd> + <kbd>K</kbd> Quick Search:</p>
<div class="table-wrap"><table>
  <tr><th>Main Screen</th><th>Inner Tabs / Pillars</th><th>Where Details Live</th></tr>
  <tr><td><b>GST Returns</b></td><td><code>GSTR-1</code> · <code>GSTR-3B</code> · <code>GSTR-2B Match</code> · <code>GSTR-9 / CMP-08</code> · <code>TDS / TCS Report</code> · <code>Filing Guide</code></td><td><a href="gst-returns.html">GST Returns Guide</a></td></tr>
  <tr><td><b>Reports &amp; CA Desk</b></td><td><b>Financials &amp; Books</b> (<code>Profit &amp; Loss</code>, <code>Trial Balance &amp; Vouchers</code>, <code>Balance Sheet</code>) · <b>Receivables &amp; Parties</b> (<code>Outstanding &amp; Aging</code>, <code>Party Outstanding</code>, <code>Client Analytics</code>) · <b>Inventory &amp; Operations</b> (<code>Product Performance</code>, <code>Stock Valuation</code>, <code>By Cost Centre</code>) · <b>Tax &amp; CA Audit</b> (<code>TDS &amp; TCS</code>, <code>SHA-256 Audit &amp; .bharatca</code>)</td><td><a href="reports.html">Reports Guide</a></td></tr>
  <tr><td><b>Income Tax</b></td><td><code>Regime Calculator</code> · <code>Presumptive (§44AD/44ADA)</code> · <code>Advance Tax</code> · <code>Bank Import</code> · <code>ITR-3/4 Cash, 40A(3), 269ST &amp; AIS Audit</code> · <code>ITR Summary</code></td><td><a href="income-tax.html">Income Tax Guide</a></td></tr>
  <tr><td><b>Connect &amp; Sync</b></td><td><code>1. 5G Mobile ↔ Laptop Sync</code> · <code>2. WhatsApp B2B Storefront</code> · <code>3. PC Folder Live Mirror</code> · <code>4. All 15 New Functions</code></td><td><a href="#overview">Top of this page</a></td></tr>
  <tr><td><b>Notifications (🔔)</b></td><td><code>All</code> · <code>Overdue</code> · <code>Backups</code> · <code>Stock &amp; GST</code> · <code>Activity Log</code> · <code>Sound &amp; Push Settings</code></td><td><a href="shortcuts.html#notifications">Notifications Guide</a></td></tr>
  <tr><td><b>Settings (⚙️)</b></td><td><code>Company</code> · <code>Invoice &amp; Print</code> · <code>Features</code> · <code>Lock &amp; Privacy</code> · <code>Backups &amp; Data</code> · <code>Appearance &amp; Sound</code> · <code>App &amp; Updates (Remind Me Later + Auto-Update)</code></td><td><a href="settings.html">Settings Guide</a></td></tr>
</table></div>
</section>
`,
},
];

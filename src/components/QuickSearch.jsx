import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Command, ExternalLink, HelpCircle, BookOpen, Sparkles } from 'lucide-react';
import { getAllBills, getAllClients, getAllProducts } from '../store';
import { docsLink, trackedStock, filledOrderDetails } from '../utils';
import { allBillSpecSearchValues } from '../utils/industryFields';
import { HOW_TO, VIEW_LABELS, matchHowTo, matchHelp, whereLabel } from '../utils/howTo';
import HELP_INDEX from '../utils/helpIndex.json';
import { openCustomiseMenu } from './menuCustomiseApi';
import { isAppSoundEnabled, setAppSoundEnabled } from '../utils/welcomeSound';
import { toast } from './toastApi';
import { queryOfflineMunimRag } from '../utils/lexicalRagEngine';
import { startInteractiveGuidedTour } from '../utils/guidedTour';
import HelpButton from './HelpButton';

/*
 * v1.10.86 - the quick search (Ctrl+K, and the "Search…" box),
 * moved out of App.jsx. Besides screens, Settings sections, invoices,
 * clients and products it now answers "How do I…" questions
 * (src/utils/howTo.js): Enter / click takes you there in the app, the Guide
 * button opens that part of the online guide. "Help pages" searches the
 * guide's page and section titles (src/utils/helpIndex.json).
 */

const openGuide = (doc) => window.open(docsLink(doc), '_blank', 'noopener,noreferrer');
const RECORDS_PER_KIND = 10;
const GUIDE_LABEL = 'Read the guide (opens in your browser, needs internet)';

// After "Take me there": scroll to and briefly outline the box the answer is
// about (a lazy screen may take a moment to appear, so look for ~4 s).
const SPOT_TARGETS = 'h1, h2, h3, h4, h5, label, legend, summary, button, [role="tab"], .section-title, .form-label';
const visible = (el) => !!el && el.offsetParent !== null;
const findByText = (text) => {
  const want = text.toLowerCase();
  const root = document.querySelector('.main-content') || document.body;
  const els = [...root.querySelectorAll(SPOT_TARGETS)].filter(visible);
  // Leading icons and emoji ("🗑 Trash bin") do not count.
  const norm = (el) => el.textContent.replace(/\s+/g, ' ').trim().toLowerCase().replace(/^[^a-z0-9]+/, '');
  return els.find((el) => norm(el) === want) || els.find((el) => norm(el).startsWith(want));
};
const mark = (el) => {
  el.classList.add('qs-spot');
  setTimeout(() => el.classList.remove('qs-spot'), 2600);
};
// `fallbackId`: the Settings section, outlined when the box is not shown
// (for example Pair a phone while phone access is off).
function spotlight({ id, text, click, fallbackId }) {
  const started = Date.now();
  const tick = () => {
    const el = id ? document.getElementById(id) : findByText(text);
    if (!visible(el)) {
      if (Date.now() - started < 3000) setTimeout(tick, 150);
      else if (fallbackId) spotlight({ id: fallbackId });
      return;
    }
    if (click) {
      el.click();
      // The tab redraws with its new look; outline it after that.
      setTimeout(() => mark(findByText(text) || el), 250);
      return;
    }
    // Settings scrolls to its own sections; a box inside one is scrolled to
    // here, a moment later so Settings' own scroll does not undo it.
    if (!id) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
    mark(el);
  };
  setTimeout(tick, 150);
}

const SETTINGS_JUMPS = [
  ['Company profile', 'section-company', 'company firm gstin pan address'],
  ['Payment accounts', 'section-company', 'bank account upi qr ifsc'],
  ['Print & PDF Settings', 'section-print', 'print pdf paper thermal template'],
  ['PDF Style Editor', 'section-print', 'style layout design colour'],
  ['Business type presets', 'section-print', 'preset industry pharmacy kirana'],
  ['Section labels', 'section-print', 'labels hindi tamil marathi bengali'],
  ['Watermarks', 'section-print', 'watermark paid draft copy'],
  ['Multi-copy print', 'section-print', 'original duplicate triplicate'],
  ['Digital signature', 'section-company', 'signature stamp seal'],
  ['Company letterhead', 'section-print', 'letterhead header footer'],
  ['Business type', 'section-biztype', 'business type shop wholesale service'],
  ['Features & Pro module links', 'section-modules', 'features modules enable disable'],
  ['Region preference', 'section-region', 'region india international export currency'],
  ['Google Drive backup', 'section-cloud', 'google drive cloud backup'],
  ['App & updates (Remind Me Later & Auto-Update)', 'section-updates', 'update upgrade remind later snooze auto update अपडेट'],
  // v1.10.86 - the Control Panel's buttons, now in Settings.
  ['Restart, stop or remove the app', 'section-app', 'restart stop uninstall remove'],
  ['Backup files (ZIP), restore, move to another PC', 'section-backupzip', 'backup zip restore move pc'],
  ['Sound & voice audio (Turn Sound ON / OFF)', 'section-sound', 'sound on off mute unmute volume voice greeting chime audio साउंड आवाज बंद चालू'],
  ['Appearance: App colour', 'section-appearance', 'colour color theme'],
  ['Appearance: Text size', 'section-appearance', 'text font size zoom'],
  ['Appearance: Compact lists', 'section-appearance', 'compact dense rows'],
  ['Appearance: Red dots in the menu', 'section-appearance', 'red dots badge sidebar'],
];

const HUB_MODULE_JUMPS = [
  ['☁️ Cloud $0/mo Sync & 24 Free AI Models', 'cloud0', 'cloudflare supabase cloud sync free ai groq gemini openrouter r2 d1 क्लाउड सिंक'],
  ['📱 5G WebRTC Mobile ↔ Counter PC Sync', 'p2p', '5g mobile pc laptop sync qr pin webrtc मोबाइल पीसी सिंक'],
  ['⚖️ Weighing Scale (Kanta) & Silent POS Printer', 'hardware', 'weighing scale kanta taraju webserial silent thermal pos usb कांटा मशीन तराजू थर्मल'],
  ['📥 Tally XML & Vyapar Excel Importer', 'migrate', 'tally prime xml vyapar excel migration import टैली व्यापार इम्पोर्ट'],
  ['🛍️ B2B WhatsApp Catalog & Smart FIFO Settlement', 'fifo', 'b2b whatsapp catalog order parser fifo udhaar settlement कैटलॉग उधार निपटान'],
  ['📅 Year-End FY Rollover (31 March → 1 April)', 'rollover', 'year end rollover 31 march 1 april closing stock opening balance period lock रोलओवर नया साल'],
  ['🏛️ CA Multi-Client .bharatca Reviewer Hub', 'cahub', 'ca multi client hub bharatca reviewer sha256 audit सीए हब ऑडिट'],
  ['🧾 GSTR-2B ITC Action Sheet (Sec 16(2)(aa))', 'fuzzy2b', 'gstr-2b gstr2b 2b itc action sheet accept pending defer reject table 4 इनपुट क्रेडिट'],
  ['🛡️ AI GST Notice Shield & GSTR-9 / CMP-08', 'notice', 'gst notice shield gstr-9 gstr9 cmp-08 annual return sec 17(5) rule 37 180 days जीएसटी नोटिस'],
  ['🧠 AI Munim & Sec 43B(h) MSME 45-Day Shield', 'munim', 'ai munim sec 43b 43bh msme 15 45 days deduction margin advisor मुनीम एमएसएमई'],
  ['📊 ITR-3/4, AIS/26AS & Form 26Q TDS', 'itr', 'itr-3 itr-4 itr3 itr4 ais 26as form 26q tds 44ad 44ada 87a इनकम टैक्स टीडीएस'],
  ['🏭 Godown / Warehouse Transfer, FEFO & BOM', 'supplychain', 'godown warehouse transfer challan fefo expiry batch manufacturing bom गोदाम वेयरहाउस एक्सपायरी'],
  ['📈 30-Day Cash-Flow & Dead-Stock Forecaster', 'forecast', '30 day cash flow dead stock slow moving stockout forecast नकदी डेड स्टॉक'],
  ['🆘 SOS Help, Support & Hinglish GST Dictionary', 'action:sos', 'sos help support review dictionary glossary demo store मदद शब्दकोश'],
  ['💾 PC Folder Live Mirror & System Health', 'action:health', 'pc folder mirror backup health scorecard फोल्डर बैकअप हेल्थ'],
];

const INNER_TAB_JUMPS = [
  // GST Returns tabs
  { view: 'filing', tab: 'gstr1', label: 'GST Returns → GSTR-1 (JSON & Govt CSVs)', searchText: 'gstr1 gstr-1 b2b b2cs hsn cdnr json csv table 12' },
  { view: 'filing', tab: 'gstr3b', label: 'GST Returns → GSTR-3B (Tax Payable & ITC Set-Off)', searchText: 'gstr3b gstr-3b 3b table 3.1 table 4 set off cash payable' },
  { view: 'filing', tab: 'gstr2b', label: 'GST Returns → GSTR-2B Reconciliation', searchText: 'gstr2b gstr-2b 2b purchase match supplier credit' },
  { view: 'filing', tab: 'gstr9', label: 'GST Returns → GSTR-9 Annual Return & CMP-08', searchText: 'gstr9 gstr-9 annual return cmp08 cmp-08 composition notice shield सालाना रिटर्न' },
  { view: 'filing', tab: 'tds', label: 'GST Returns → TDS / TCS Report', searchText: 'gst tds tcs section 51 section 52 ecommerce' },
  { view: 'filing', tab: 'guide', label: 'GST Returns → Step-by-Step Filing Guide', searchText: 'filing guide nil return portal steps error fix' },
  // Reports 4 Pillars & Sub-tabs
  { view: 'reports', tab: 'pl', label: 'Reports → Profit & Loss Statement', searchText: 'profit loss p&l income revenue cogs munafa' },
  { view: 'reports', tab: 'doubleentry', label: 'Reports → Trial Balance & Journal Vouchers (F4–F7)', searchText: 'trial balance double entry journal contra payment receipt voucher ledger' },
  { view: 'reports', tab: 'balancesheet', label: 'Reports → Schedule III Balance Sheet', searchText: 'balance sheet assets liabilities capital schedule iii बैलेंस शीट' },
  { view: 'reports', tab: 'aging', label: 'Reports → Outstanding & Aging Receivables', searchText: 'outstanding aging receivables overdue 30 60 90 days udhaar bakaya बकाया' },
  { view: 'reports', tab: 'party', label: 'Reports → Party-Wise Outstanding', searchText: 'party outstanding client customer supplier balance खाता बकाया' },
  { view: 'reports', tab: 'clients', label: 'Reports → Client Analytics & Top Buyers', searchText: 'client analytics top buyers worst payers' },
  { view: 'reports', tab: 'products', label: 'Reports → Product Performance & Serial Trail', searchText: 'product performance top selling imei serial number trail' },
  { view: 'reports', tab: 'stock', label: 'Reports → Stock Valuation', searchText: 'stock valuation inventory closing value स्टॉक वैल्यू' },
  { view: 'reports', tab: 'tds', label: 'Reports → TDS & TCS Register', searchText: 'tds tcs register 26as certificate' },
  { view: 'reports', tab: 'cadesk', label: 'Reports → SHA-256 Audit Chain & .bharatca Export', searchText: 'sha256 audit chain bharatca ca desk tamper proof' },
  // GST calculator page + Income Tax tabs
  { view: 'gst-calculator', label: 'GST Calculator → GST Inclusive / Exclusive & CGST / SGST / IGST', searchText: 'gst calculator tax rate inclusive exclusive cgst sgst igst amount tax split' },
  { view: 'incometax', tab: 'calculator', label: 'Income Tax → Old vs New Regime Calculator (115BAC)', searchText: 'income tax regime calculator old vs new 115bac 80c 80d slab' },
  { view: 'incometax', tab: 'presumptive', label: 'Income Tax → Presumptive Taxation (§44AD / §44ADA)', searchText: 'presumptive 44ad 44ada 6% 8% 50% turnover' },
  { view: 'incometax', tab: 'advance', label: 'Income Tax → Advance Tax & §234B/234C Interest', searchText: 'advance tax installment june september december march 234b 234c' },
  { view: 'incometax', tab: 'bank', label: 'Income Tax → Bank Statement CSV Import', searchText: 'bank statement import csv sbi hdfc icici axis kotak passbook बैंक स्टेटमेंट' },
  { view: 'incometax', tab: 'caaudit', label: 'Income Tax → ITR-3/4 Cash, 40A(3), 269ST & AIS Audit', searchText: 'itr3 itr4 cash audit 40a3 269st 43bh ais gstr1 tie out' },
  { view: 'incometax', tab: 'summary', label: 'Income Tax → Consolidated ITR Summary & PDF', searchText: 'itr summaryitr4 pdf download' },
  // Notifications tabs
  { view: 'notifications', tab: 'all', label: 'Notifications → All Alerts & Reminders', searchText: 'notifications alerts reminders bell' },
  { view: 'notifications', tab: 'payments', label: 'Notifications → Overdue Payment Reminders', searchText: 'notifications overdue due payments' },
  { view: 'notifications', tab: 'backups', label: 'Notifications → Backup Health Alerts', searchText: 'notifications backup health warning' },
  { view: 'notifications', tab: 'gst_stock', label: 'Notifications → Low Stock & GST Deadlines', searchText: 'notifications low stock gst due date' },
  { view: 'notifications', tab: 'activity', label: 'Notifications → Activity Log', searchText: 'notifications activity log history' },
  { view: 'notifications', tab: 'settings', label: 'Notifications → Sound & Push Alert Settings', searchText: 'notifications alert settings sound push' },
];

export default function QuickSearch({
  onClose, navItems, topIds, updateInfo,
  onNewInvoice, onEditInvoice, onView, onViewTab, onOpenHubModule, onSettings, onDarkMode, onShortcuts, onUpdate, onOpenDocs, onOpenHelpDesk,
}) {
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);
  const listRef = useRef(null);
  // v1.9.4 - invoices, clients and products, read each time the search opens.
  const [corpus, setCorpus] = useState({ bills: [], clients: [], products: [] });
  useEffect(() => {
    let live = true;
    Promise.all([
      getAllBills().catch(() => []), getAllClients().catch(() => []), getAllProducts().catch(() => []),
    ]).then(([bills, clients, products]) => {
      if (live) setCorpus({ bills: bills.slice(0, 100), clients: clients.slice(0, 200), products: products.slice(0, 200) });
    });
    return () => { live = false; };
  }, []);
  const munimRag = useMemo(
    () => queryOfflineMunimRag(query, { helpIndexEntries: HELP_INDEX, limit: 4 }),
    [query]
  );

  // A screen switched off in Settings -> Features is not opened (App would
  // send it back to the Dashboard): Features opens instead, with a word why.
  const canOpen = (view) =>
    view === 'settings' ||
    view === 'support' ||
    view === 'connect-sync' ||
    view === 'newfeatures' ||
    view === 'notifications' ||
    navItems.some((i) => i.id === view);
  const takeMeThere = ({ view, section, tab, hubFn, find, click, action }) => {
    if (action === 'customise-menu') openCustomiseMenu();
    else if (action === 'dark-mode') onDarkMode();
    else if (action === 'shortcuts') onShortcuts();
    else if (action === 'ask-munim') onOpenHelpDesk?.('MUNIM');
    else if (action === 'start-tour') startInteractiveGuidedTour();
    else if (action === 'toggle-sound') {
      const next = !isAppSoundEnabled();
      setAppSoundEnabled(next);
      toast(next ? '🔊 App sound turned ON' : '🔇 All app sounds muted (OFF)', 'info');
    }
    if (!view) return;
    if (!canOpen(view)) {
      onSettings('section-modules');
      toast(`${VIEW_LABELS[view]} is switched off. Turn it on here, under Features.`, 'info', 6000);
      return;
    }
    if (action === 'new-invoice') onNewInvoice();
    else if (view === 'settings') onSettings(section);
    else if (view === 'newfeatures' && hubFn && onOpenHubModule) onOpenHubModule(hubFn);
    else if (tab && onViewTab) onViewTab(view, tab);
    else onView(view);
    if (find || click) spotlight({ text: find || click, click: !!click, fallbackId: section });
    else if (section) spotlight({ id: section });
  };

  const actions = useMemo(() => {
    const acts = [{ label: 'New Invoice / Express POS Bill', hint: 'F2 · Ctrl+N', searchText: 'new invoice bill pos counter walkin', run: onNewInvoice }];
    acts.push({ label: '✨ Start Interactive Guided Spotlight Tour', searchText: 'tour guide onboarding spotlight walkthrough', run: startInteractiveGuidedTour });
    navItems.forEach((item) => {
      if (item.id !== 'new') acts.push({ label: `Go to ${item.label}`, run: item.onClick || (() => onView(item.id)) });
    });
    acts.push({
      label: 'Go to Connect & Multi-Device Sync (5G Mobile ↔ PC & Storefront)',
      searchText: 'connect sync p2p mobile laptop qr whatsapp b2b catalog mirror backup tally vyapar',
      run: () => onView('connect-sync'),
    });
    acts.push({
      label: 'Go to All New Functions Hub (14 Enterprise & AI Modules)',
      searchText: 'all new functions features hub ai rollover ca bharatca fuzzy 2b notice itr munim',
      run: () => onView('newfeatures'),
    });
    if (onOpenHelpDesk) {
      acts.push({
        label: '🆘 Open SOS Help, Zero-Login Error Support & Review',
        hint: 'Alt+S',
        searchText: 'sos help support error bug report review feedback star rating',
        run: () => onOpenHelpDesk('REVIEW'),
      });
      acts.push({
        label: '📖 Open Hinglish GST & Income Tax Dictionary',
        searchText: 'dictionary glossary hsn itc gstr 43b 44ad 87a meaning hindi hinglish',
        run: () => onOpenHelpDesk('DICTIONARY'),
      });
      acts.push({
        label: '🏪 Load 1-Click Sample Kirana / Demo Store & Staff Lock',
        searchText: 'demo sample store kirana sandbox staff pin lock',
        run: () => onOpenHelpDesk('TOOLS'),
      });
    }
    acts.push({ label: 'Go to Settings', run: () => onView('settings') });
    // v1.10.86 - 'Go to Control Panel' went: its jobs are Settings jumps (SETTINGS_JUMPS).
    acts.push({ label: 'Go to Support & About', run: () => onView('support') });
    if (topIds.includes('guide')) acts.push({ label: 'Open the User Guide', run: onOpenDocs });
    acts.push({
      label: isAppSoundEnabled() ? '🔇 Turn App Sound OFF (Mute)' : '🔊 Turn App Sound ON',
      searchText: 'sound audio mute unmute voice greeting chime on off साउंड आवाज',
      run: () => {
        const next = !isAppSoundEnabled();
        setAppSoundEnabled(next);
        toast(next ? '🔊 App sound turned ON' : '🔇 All app sounds muted (OFF)', 'info');
      },
    });
    acts.push({ label: 'Toggle dark mode', run: onDarkMode });
    acts.push({ label: 'Show keyboard shortcuts', hint: 'Ctrl+/', run: onShortcuts });
    if (updateInfo?.updateAvailable) acts.push({ label: `View update — v${updateInfo.latest}`, run: onUpdate });
    return acts;
  }, [navItems, topIds, updateInfo, onNewInvoice, onView, onOpenDocs, onDarkMode, onShortcuts, onUpdate, onOpenHelpDesk]);

  const records = useMemo(() => ({
    // v1.10.5 - an invoice opens for editing, as a Dashboard row click does.
    invoices: corpus.bills.map((b) => {
      const specs = allBillSpecSearchValues(b);
      const c = b?.data?.client || {};
      const orderVals = filledOrderDetails(b?.data?.details || {}).map((f) => `${f.label}: ${f.value}`);
      return {
        name: b.invoiceNumber || '',
        label: `📄 ${b.invoiceNumber || 'INV-?'} — ${b.clientName || 'No client'}`,
        sub: specs.length ? specs.slice(0, 3).join(' · ') : '',
        searchText: [b.invoiceNumber, b.clientName, c.phone, c.gstin, ...specs, ...orderVals].filter(Boolean).join(' ').toLowerCase(),
        hint: b.invoiceDate ? new Date(b.invoiceDate).toLocaleDateString('en-IN') : '',
        run: () => onEditInvoice(b),
      };
    }),
    clients: corpus.clients.map((c) => ({
      name: c.name || '', label: `👤 ${c.name} — client${c.gstin ? ' · GSTIN: ' + c.gstin : ''}`,
      searchText: [c.name, c.gstin, c.phone, c.email, c.city].filter(Boolean).join(' ').toLowerCase(),
      hint: c.phone || c.email || '', run: () => onView('clients'),
    })),
    // v1.10.83 - a product result opens Products, so none while it is hidden.
    products: navItems.some((i) => i.id === 'inventory') ? corpus.products.map((p) => ({
      name: p.name || '', label: `📦 ${p.name} — product${p.hsn ? ' · HSN: ' + p.hsn : ''}`,
      searchText: [p.name, p.hsn, p.barcode, p.sku].filter(Boolean).join(' ').toLowerCase(),
      hint: trackedStock(p) === null ? '' : trackedStock(p) + ' in stock', run: () => onView('inventory'),
    })) : [],
  }), [corpus, navItems, onEditInvoice, onView]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const has = (a) => !q || a.label.toLowerCase().includes(q) || (a.searchText && a.searchText.toLowerCase().includes(q));
    const screens = actions.filter(has);
    const hubModules = HUB_MODULE_JUMPS.map(([title, fnId, kw]) => ({
      label: `✨ Pro Module → ${title}`,
      sub: 'Opens directly in All New Functions Hub',
      searchText: kw,
      run: () => (onOpenHubModule ? onOpenHubModule(fnId) : onView('newfeatures')),
    })).filter(has);
    const innerTabs = INNER_TAB_JUMPS
      .filter((t) => canOpen(t.view))
      .map((t) => ({
        label: `📑 ${t.label}`,
        searchText: t.searchText,
        run: () => (onViewTab ? onViewTab(t.view, t.tab) : onView(t.view)),
      }))
      .filter(has);
    const settings = SETTINGS_JUMPS.map(([s, id, kw]) => ({
      label: `⚙️ Settings → ${s}`,
      searchText: kw || '',
      run: () => onSettings(id),
    })).filter(has);
    const howTo = matchHowTo(q).map((h) => ({
      label: h.q, sub: `Opens ${whereLabel(h.go)}`, guide: h.doc, how: true, run: () => takeMeThere(h.go),
    }));
    const shownDocs = new Set(howTo.map((h) => h.guide));
    const help = matchHelp(q, HELP_INDEX).filter((x) => !shownDocs.has(x.doc)).map((x) => ({
      label: x.title, sub: x.page, hint: 'Opens in your browser', doc: true, run: () => openGuide(x.doc),
    }));
    const recs = q ? [
      ['Invoices', records.invoices], ['Clients', records.clients], ['Products', records.products],
    ].map(([title, list]) => [title, list.filter(has).slice(0, RECORDS_PER_KIND)]) : [];
    // An invoice number or a name typed: the records come first.
    const exact = q && (/\d/.test(q) && !/^(2b|3b|43b|26q|31|30)/i.test(q) || recs.some(([, list]) => list.some((r) => r.name.toLowerCase().startsWith(q))));
    // Empty box: the popular questions first, so they are seen without scrolling.
    const main = q
      ? [['Pro Modules (15)', hubModules], ['Tabs & Sub-Screens', innerTabs], ['Screens', screens], ['How do I…', howTo], ['Settings', settings]]
      : [['How do I…', howTo], ['Pro Modules (15)', hubModules.slice(0, 6)], ['Screens', screens], ['Settings', settings]];
    const all = exact ? [...recs, ...main, ['Help pages', help]] : [...main, ...recs, ['Help pages', help]];
    return all.filter(([, items]) => items.length);
    // takeMeThere only uses the props listed via actions / records.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, actions, records, onSettings, onOpenHubModule, onViewTab]);
  const flat = useMemo(() => groups.flatMap(([, items]) => items), [groups]);

  const run = (item) => { onClose(); item.run(); };
  const guide = (item) => { onClose(); openGuide(item.guide); };

  // Arrows / Enter / Esc; Shift+Enter on a "How do I…" row opens its guide.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, flat.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter' && e.target?.tagName !== 'BUTTON') {
        e.preventDefault();
        const item = flat[idx];
        if (item) (e.shiftKey && item.guide ? guide : run)(item);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat, idx, onClose]);
  useEffect(() => {
    listRef.current?.querySelector('[data-qs-on="1"]')?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  let n = -1;
  return (
    <div className="modal-overlay qs-overlay" onClick={onClose}>
      <div className="modal-content qs-panel" role="dialog" aria-label="Quick search" onClick={(e) => e.stopPropagation()}>
        <div className="qs-head">
          <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input autoFocus type="text" placeholder="Search, or ask: how do I…" aria-label="Search, or ask how do I"
            value={query} onChange={(e) => { setQuery(e.target.value); setIdx(0); }}
            className="form-input qs-input" />
          <button type="button" className="qs-esc" onClick={onClose} aria-label="Close">Esc</button>
        </div>
        <div className="qs-list" ref={listRef}>
          {query.trim() && munimRag.sources.length > 0 && (
            <section aria-label="Offline Munim answer" style={{ margin: '0.55rem', padding: '0.75rem', borderRadius: 10, border: '1px solid rgba(14,165,233,0.35)', background: 'rgba(14,165,233,0.07)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', fontWeight: 800, color: 'var(--primary)' }}>
                <Sparkles size={14} /> Offline Munim answer · no API / internet
              </div>
              <p style={{ margin: '0.35rem 0 0.55rem', fontSize: '0.78rem', lineHeight: 1.45, color: 'var(--text)' }}>{munimRag.answer}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {munimRag.sources.slice(0, 3).map((hit) => (
                  <button key={hit.id} type="button" className="btn btn-secondary btn-sm" style={{ fontSize: '0.7rem', padding: '0.25rem 0.45rem' }}
                    onClick={() => {
                      onClose();
                      if (hit.view === 'settings') onSettings(hit.section || 'section-updates');
                      else if (hit.hubFn && onOpenHubModule) onOpenHubModule(hit.hubFn);
                      else if (hit.tab && onViewTab) onViewTab(hit.view, hit.tab);
                      else if (hit.view) onView(hit.view);
                      else if (hit.doc) openGuide(hit.doc);
                    }}
                    title={hit.content}
                  >
                    {hit.title}
                  </button>
                ))}
              </div>
            </section>
          )}
          {flat.length === 0 && (
            <p className="qs-empty">
              Nothing matches "{query}". Try fewer words, or <button type="button" className="qs-link" onClick={() => { onClose(); onOpenDocs(); }}>search the user guide</button>.
            </p>
          )}
          {groups.map(([title, items]) => (
            <div key={title} role="group" aria-label={title}>
              <div className="qs-group">{title}</div>
              {items.map((a) => {
                n += 1;
                const i = n;
                const on = i === idx;
                return (
                  <div key={`${title}-${a.label}`} className={`qs-row${on ? ' qs-row-on' : ''}`} data-qs-on={on ? '1' : '0'} onMouseEnter={() => setIdx(i)}>
                    <button type="button" className="qs-main" onClick={() => run(a)}>
                      {a.how && <HelpCircle size={15} className="qs-icon" />}
                      {a.doc && <BookOpen size={15} className="qs-icon" />}
                      <span className="qs-text">
                        <span className="qs-label">{a.label}</span>
                        {a.sub && <span className="qs-sub">{a.sub}</span>}
                      </span>
                      {a.hint && <span className="qs-hint">{a.hint}</span>}
                    </button>
                    {a.guide && (
                      <button type="button" className="qs-guide" onClick={() => guide(a)} title={GUIDE_LABEL} aria-label={`${a.label} ${GUIDE_LABEL}`}>
                        Guide <ExternalLink size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="qs-foot">
          <span><Command size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} /><span className="qs-keys">↑↓ move · Enter open · Shift+Enter guide · </span>{HOW_TO.length} how-to answers <HelpButton title="Quick search" doc="shortcuts#command-palette" size={16} /></span>
          <button type="button" className="qs-link" onClick={() => { onClose(); onShortcuts(); }}>All shortcuts (Ctrl+/)</button>
        </div>
      </div>
    </div>
  );
}

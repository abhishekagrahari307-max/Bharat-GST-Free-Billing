// Offline In-Memory Lexical RAG Engine (v6.2.0)
// Inspired by OpenMAIC's InMemoryLexicalIndex + chunking + formatSearchResultsAsContext.
// Indexes:
//   1. Authoritative Indian GST & Income Tax Rules (CGST, IGST, 16(2)(aa), 17(5), Rule 37, E-Way Bill, 43B(h), 44AD, 87A)
//   2. All Bharat GST HOW_TO workflows (src/utils/howTo.js)
//   3. All 665+ User Guide sections (src/utils/helpIndex.json)
//   4. Optional live local business books snapshot (100% browser-local, zero server calls)

import { HOW_TO } from './howTo.js';

const STOP_WORDS = new Set(
  'a an the is are was were be been being have has had do does did how what where when why which who whom can could should would may might will shall to of in on at for with from by about into through after before between under over and or but if then so kaise kaisa kese kare karen karu karna kya hai hain mein me ka ki ke ko se par aur ya'.split(' ')
);

// Bilingual Hinglish -> canonical English query expansion so Indian merchants can ask naturally
const HINGLISH_SYNONYMS = {
  awaz: ['sound', 'voice', 'mute'],
  saond: ['sound', 'voice'],
  kanta: ['weighing', 'scale', 'hardware'],
  taraju: ['weighing', 'scale'],
  udhaar: ['outstanding', 'receivable', 'fifo', 'overdue'],
  udhar: ['outstanding', 'receivable', 'fifo'],
  bakaya: ['outstanding', 'aging', 'overdue'],
  godam: ['godown', 'warehouse', 'transfer'],
  godown: ['warehouse', 'transfer', 'fefo'],
  dawai: ['pharmacy', 'expiry', 'fefo', 'batch'],
  expiry: ['fefo', 'batch', 'godown'],
  munafa: ['profit', 'loss', 'margin'],
  rokad: ['cash', 'cashbook', 'contra'],
  khata: ['ledger', 'party', 'statement'],
  notice: ['shield', '17', '37', '180', 'gstr9'],
  msme: ['43b', '45', '15', 'udyam', 'deduction'],
  snooze: ['remind', 'later', 'update', 'auto'],
};

export const BUILTIN_GST_TAX_CHUNKS = [
  {
    id: 'rule-cgst-igst',
    title: 'CGST + SGST vs IGST & UTGST Place of Supply Rule',
    category: 'GST Law',
    doc: 'gst-basics#same-or-different-state',
    view: 'new',
    content: 'When seller State and Place of Supply (buyer State) are the SAME state, charge half CGST + half SGST (e.g. 9% CGST + 9% SGST for 18% slab; or CGST + UTGST in Union Territories without legislature like Chandigarh, Ladakh, Lakshadweep, Andaman & Nicobar, Dadra & Nagar Haveli & Daman & Diu). When states DIFFER (or for SEZ supplies and Exports), charge 100% IGST.',
  },
  {
    id: 'rule-gstr1-3b-dates',
    title: 'GSTR-1, IFF & GSTR-3B Monthly / QRMP Due Dates',
    category: 'GST Filing',
    doc: 'gst-returns#filing-guide',
    view: 'filing',
    content: 'Monthly filers: GSTR-1 is due on the 11th of next month and GSTR-3B is due on the 20th of next month. QRMP (quarterly) filers: optional IFF B2B upload by the 13th of M1/M2, quarterly GSTR-1 by the 13th after quarter-end, and GSTR-3B by the 22nd or 24th depending on State.',
  },
  {
    id: 'rule-sec-16-2-aa',
    title: 'Section 16(2)(aa) — GSTR-2B Input Tax Credit Rule',
    category: 'ITC & GSTR-2B',
    doc: 'new-functions#gstr2b-action',
    view: 'newfeatures',
    hubFn: 'fuzzy2b',
    content: 'Under CGST Section 16(2)(aa), Input Tax Credit (ITC) can only be claimed in GSTR-3B Table 4(A)(5) if the supplier invoice appears in your auto-generated GSTR-2B statement AND goods/services are received. Use ACCEPT, PENDING/DEFER, or REJECT in the GSTR-2B Action Sheet.',
  },
  {
    id: 'rule-sec-17-5-rule-37',
    title: 'Section 17(5) Blocked ITC & Rule 37 180-Day Supplier Payment Reversal',
    category: 'GST Notice Shield',
    doc: 'new-functions#gst-notice-shield',
    view: 'newfeatures',
    hubFn: 'notice',
    content: 'Section 17(5) blocks ITC on personal consumption, food/beverages, club memberships, and passenger motor vehicles (unless eligible business use). Under CGST Rule 37, if you do not pay a supplier within 180 days of invoice date, claimed ITC must be reversed with 18% p.a. interest (re-claimable once paid).',
  },
  {
    id: 'rule-eway-einvoice',
    title: 'Rule 138 E-Way Bill (₹50,000) & e-Invoice IRP (₹5 Crore) Thresholds',
    category: 'E-Way & e-Invoice',
    doc: 'gst-returns#e-invoice',
    view: 'filing',
    content: 'An E-Way Bill is mandatory for movement of goods of consignment value exceeding ₹50,000 (inter-state; state thresholds may vary for intra-state). e-Invoicing (IRN + signed QR via IRP) is mandatory for GST-registered businesses whose aggregate turnover in any FY from 2017-18 onwards exceeds ₹5 Crore.',
  },
  {
    id: 'rule-gstr9-cmp08',
    title: 'GSTR-9 Annual Return & Composition CMP-08 Thresholds',
    category: 'Annual Return',
    doc: 'gst-returns#gstr-9',
    view: 'filing',
    tab: 'gstr9',
    content: 'GSTR-9 Annual Return is due by 31 December after the end of the Financial Year (commonly exempted up to ₹2 Crore aggregate turnover by notification). Composition scheme dealers file quarterly statement CMP-08 by the 18th following each quarter and annual GSTR-4 by 30 April.',
  },
  {
    id: 'rule-sec-43bh',
    title: 'Income Tax Section 43B(h) — 15 / 45 Day MSME Payment Rule',
    category: 'Income Tax & MSME',
    doc: 'new-functions#ai-munim-43bh',
    view: 'newfeatures',
    hubFn: 'munim',
    content: 'Under Income Tax Section 43B(h), sums owed to Udyam-registered Micro and Small Enterprises beyond 15 days (no written agreement) or max 45 days (with written agreement) remaining unpaid on 31 March are DISALLOWED as an expense in that Financial Year and allowed only in the year actually paid.',
  },
  {
    id: 'rule-itr-87a-44ad',
    title: 'New Tax Regime Zero Tax up to ₹12 Lakh (Sec 87A) & Sec 44AD / 44ADA',
    category: 'Income Tax',
    doc: 'income-tax#regime-calculator',
    view: 'incometax',
    content: 'Under Section 115BAC New Tax Regime (FY 2025-26 / AY 2026-27), resident individuals enjoy zero slab tax up to ₹12,00,000 taxable income via Section 87A rebate (up to ₹60,000; ₹12.75L for salaried with ₹75,000 standard deduction). Section 44AD presumptive profit is 6% on digital turnover and 8% on cash receipts (up to ₹2 Cr / ₹3 Cr when cash <= 5%); Section 44ADA for professionals is 50% (up to ₹50L / ₹75L).',
  },
  {
    id: 'rule-sound-updates-cache',
    title: 'Sound ON/OFF, Voice Picker, Remind Me Later Auto-Update & Safe Cache Repair',
    category: 'App Settings',
    doc: 'settings#sound',
    view: 'settings',
    section: 'section-sound',
    content: 'Open Settings -> Appearance & Sound to turn Master App Sound ON or OFF, pick your preferred Indian/Hindi voice and speed, or test audio. Open Settings -> App & updates to set Remind Me Later (15m, 30m, 1h, 2h) with automatic idle updates, or click Repair App Cache without touching any saved bills.',
  },
];

export function tokenizeLexical(text = '') {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = [...base];
  for (const token of base) {
    const syns = HINGLISH_SYNONYMS[token];
    if (syns) expanded.push(...syns);
  }
  return expanded;
}

export class InMemoryLexicalIndex {
  constructor(chunks = []) {
    this.chunks = [];
    this.docFreq = new Map();
    this.avgLen = 1;
    if (chunks.length) this.addDocuments(chunks);
  }

  addDocuments(docs = []) {
    for (const d of docs) {
      const titleTokens = tokenizeLexical(d.title || '');
      const bodyTokens = tokenizeLexical(`${d.content || ''} ${d.keywords || ''} ${d.category || ''}`);
      const allTokens = [...titleTokens, ...titleTokens, ...bodyTokens]; // 2x title weight
      const tf = new Map();
      for (const tok of allTokens) {
        tf.set(tok, (tf.get(tok) || 0) + 1);
      }
      for (const uniqueTok of tf.keys()) {
        this.docFreq.set(uniqueTok, (this.docFreq.get(uniqueTok) || 0) + 1);
      }
      this.chunks.push({
        ...d,
        _tf: tf,
        _len: Math.max(1, allTokens.length),
      });
    }
    const totalLen = this.chunks.reduce((sum, c) => sum + c._len, 0);
    this.avgLen = this.chunks.length ? totalLen / this.chunks.length : 1;
  }

  search(query = '', limit = 5) {
    const qTokens = tokenizeLexical(query);
    if (!qTokens.length || !this.chunks.length) return [];

    const N = this.chunks.length;
    const k1 = 1.4;
    const b = 0.75;
    const scored = [];

    for (const chunk of this.chunks) {
      let score = 0;
      let matchedTerms = 0;
      for (const qt of qTokens) {
        // Exact token or prefix match (>= 3 chars)
        let termFreq = chunk._tf.get(qt) || 0;
        let df = this.docFreq.get(qt) || 0;
        if (!termFreq && qt.length >= 3) {
          for (const [cand, count] of chunk._tf.entries()) {
            if (cand.startsWith(qt) || qt.startsWith(cand)) {
              termFreq += count * 0.7;
              df = Math.max(df, this.docFreq.get(cand) || 1);
            }
          }
        }
        if (termFreq > 0) {
          matchedTerms += 1;
          const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
          const norm = termFreq * (k1 + 1) / (termFreq + k1 * (1 - b + b * (chunk._len / this.avgLen)));
          score += idf * norm;
        }
      }
      if (score > 0) {
        // Bonus when query matches built-in GST/Tax law chunk or multiple query terms
        const boost = (chunk.isPrimaryRule ? 1.35 : 1.0) * (1 + matchedTerms * 0.2);
        scored.push({
          id: chunk.id,
          title: chunk.title,
          category: chunk.category || 'Guide',
          content: chunk.content,
          doc: chunk.doc || '',
          view: chunk.view || '',
          tab: chunk.tab || '',
          hubFn: chunk.hubFn || '',
          section: chunk.section || '',
          score: Number((score * boost).toFixed(4)),
        });
      }
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

let cachedDefaultIndex = null;

export function buildBharatLexicalRagIndex(helpIndexEntries = []) {
  const docs = [
    ...BUILTIN_GST_TAX_CHUNKS.map((c) => ({ ...c, isPrimaryRule: true })),
    ...HOW_TO.map((h, idx) => ({
      id: `howto-${idx}`,
      title: h.q,
      category: 'How-To Workflow',
      content: `${h.q} — Opens screen in Bharat GST Free Billing.`,
      keywords: h.k || '',
      doc: h.doc || '',
      view: h.go?.view || '',
      tab: h.go?.tab || '',
      hubFn: h.go?.hubFn || '',
      section: h.go?.section || '',
      isPrimaryRule: true,
    })),
    ...helpIndexEntries.map(([docSlug, title], idx) => ({
      id: `guide-${idx}`,
      title,
      category: 'User Guide',
      content: `User Guide section: ${title} (${docSlug})`,
      keywords: String(docSlug || '').replace(/[#/-]/g, ' '),
      doc: docSlug,
      isPrimaryRule: false,
    })),
  ];
  return new InMemoryLexicalIndex(docs);
}

export function queryOfflineMunimRag(query, { helpIndexEntries = [], booksSummary = null, limit = 4 } = {}) {
  const start = Date.now();
  if (!cachedDefaultIndex || (helpIndexEntries.length > 0 && cachedDefaultIndex.chunks.length < 150)) {
    cachedDefaultIndex = buildBharatLexicalRagIndex(helpIndexEntries);
  }
  const hits = cachedDefaultIndex.search(query, limit);

  let answer = '';
  if (booksSummary && /bill|invoice|sale|udhaar|outstanding|overdue|stock|low|kitna|total/i.test(query)) {
    answer += `📊 Live Books Snapshot: ${booksSummary.invoiceCount ?? 0} bills · Unpaid Receivable ₹${Number(booksSummary.unpaidTotal || 0).toLocaleString('en-IN')} · Low-Stock Items: ${booksSummary.lowStockCount ?? 0}. `;
  }
  if (hits.length > 0) {
    const top = hits[0];
    answer += top.content;
  } else {
    answer = 'No exact match found. Try keywords like GSTR-2B, GSTR-9, Sec 43B(h), E-Way Bill, Godown FEFO, Weighing Scale, Sound Off, or Remind Me Later.';
  }

  return {
    query: String(query || '').trim(),
    answer,
    sources: hits,
    responseTimeMs: Math.max(1, Date.now() - start),
  };
}

/**
 * Formats retrieved lexical RAG results into a compact grounded Markdown prompt block for Free Cloud AI models.
 */
export function formatRagContextForPrompt(ragResult) {
  if (!ragResult || (!ragResult.answer && (!ragResult.sources || ragResult.sources.length === 0))) {
    return '';
  }
  const lines = ['### Verified Bharat GST & Indian Tax Knowledge Context'];
  if (ragResult.answer) {
    lines.push(ragResult.answer, '');
  }
  if (Array.isArray(ragResult.sources) && ragResult.sources.length > 0) {
    lines.push('Sources:');
    for (const src of ragResult.sources) {
      lines.push(`- [${src.title}](${src.doc || 'app'}): ${String(src.content || '').slice(0, 260)}`);
    }
  }
  return lines.join('\n');
}

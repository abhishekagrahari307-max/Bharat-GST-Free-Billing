#!/usr/bin/env node
/**
 * Bharat GST Free Billing v6.0.0 — Professional Business OS
 * Complete 12-Module Automated Source & Compliance Verification Suite
 *
 * Run: `node scripts/v6-complete-audit-test.mjs` or `npm run audit:v6`
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  computeInvoiceTotals,
  splitLineTax,
  gstinChecksumOk,
  isUnionTerritoryWithoutLegislature,
  setOffITC,
  getFinancialYearLabel,
} from '../src/utils.js';
import {
  GOVT_B2CS_HEADERS,
  buildGovtB2csRows,
  generateGovtGstr1B2csCsv,
  generateGovtGstr1HsnCsv,
  generateGovtGstr1B2bCsv,
  generateGovtGstr1B2clCsv,
  generateGovtGstr1CdnrCsv,
  generateGovtGstr1CdnurCsv,
  generateGovtGstr1ExpCsv,
  generateGovtGstr1ExempCsv,
  generateGovtGstr1DocsCsv,
  formatGovtUqc,
  reconcileGstr1And3bSummary,
} from '../src/utils/gstExport.js';
import { auditInvoicesForGst } from '../src/utils/gstAudit.js';
import {
  validateManualVoucher,
  createReversalVoucher,
  deriveAutoJournalEntries,
  computeTrialBalance,
  computeTradingAndProfitLoss,
  computeBalanceSheet,
  computeInventoryValuation,
} from '../src/utils/doubleEntry.js';
import {
  buildAuditChainFromVouchers,
  verifyAuditChain,
  createExternalAuditAnchor,
  verifyChainAgainstExternalAnchor,
  buildCaWorkpaperBundle,
  sealCaPackage,
  openCaPackage,
} from '../src/utils/hashChain.js';
import {
  createVault,
  unlockVaultWithPin,
  recoverVaultWithCode,
  sealRecord,
  openRecord,
  encryptBackupArchive,
  decryptBackupArchive,
  canRolePerform,
  checkRoleApiPermission,
  createPinRateLimiter,
} from '../src/utils/localLock.js';
import {
  computeBackupChecksum,
  validateBackupPayload,
  previewBackupRestore,
  getStoragePersistenceDiagnostics,
} from '../src/utils/backupManager.js';
import { shouldBypassBrowserApi } from '../src/utils/browserApi.js';
import {
  parseVoiceTranscript,
  recordVoiceCommandHistory,
  readVoiceCommandHistory,
  clearVoiceCommandHistory,
} from '../src/utils/voiceBilling.js';
import {
  buildDynamicCounterUpiUri,
  computeCashTenderBreakdown,
} from '../src/utils/expressPosEngine.js';
import {
  parseScaleWeightLine,
  getHardwareCapabilities,
} from '../src/utils/hardwareBridge.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
let passed = 0;
let failed = 0;

async function test(moduleName, caseName, fn) {
  try {
    await fn();
    passed += 1;
    results.push({ module: moduleName, name: caseName, status: 'PASS' });
    console.log(`  ✓ [${moduleName}] ${caseName}`);
  } catch (err) {
    failed += 1;
    results.push({ module: moduleName, name: caseName, status: 'FAIL', error: err.message });
    console.error(`  ✗ [${moduleName}] ${caseName}\n      ${err.message}`);
  }
}

console.log('\n=== Bharat GST Free Billing v6.0.0 — Complete 12-Module Automated Audit ===\n');

// ---------------------------------------------------------------------------
// MODULE 1: Single-Source Version Consistency (Zero Drift)
// ---------------------------------------------------------------------------
await test('M1-Version', 'version.json single source matches package.json, README, HTML, llms.txt & APIs', () => {
  execFileSync('node', ['scripts/sync-version.mjs', '--check'], { cwd: ROOT, stdio: 'pipe' });
  const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const pubVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/version.json'), 'utf8'));
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcHtml = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
  const llms = fs.readFileSync(path.join(ROOT, 'public/llms.txt'), 'utf8');
  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');

  assert.match(ver.version, /^6\.\d+\.\d+$/);
  assert.equal(pkg.version, ver.version);
  assert.equal(pubVer.version, ver.version);
  assert.ok(readme.includes(`\`v${ver.version}\``), `README missing v${ver.version}`);
  assert.ok(!readme.includes('v5.5.0'), 'README still contains stale v5.5.0');
  assert.ok(rootHtml.includes(`"softwareVersion": "${ver.version}"`), 'index.html JSON-LD mismatch');
  assert.ok(srcHtml.includes(`"softwareVersion": "${ver.version}"`), 'src/index.html JSON-LD mismatch');
  assert.ok(!rootHtml.includes('v3.0.0') && !srcHtml.includes('v3.0.0'), 'HTML noscript still contains stale v3.0.0');
  assert.ok(llms.includes(`v${ver.version}`) && !llms.includes('v3.0.0'), 'llms.txt version mismatch');
  assert.ok(changelog.includes(`## [${ver.version}]`), `CHANGELOG missing [${ver.version}]`);
});

// ---------------------------------------------------------------------------
// MODULE 2: Offline Data Protection, Backup SHA-256 & Cloud Passthrough
// ---------------------------------------------------------------------------
await test('M2-BackupAndSync', 'Live /api/cloud/* and /api/ai/* bypass browserApi while /api/bills stays local', () => {
  assert.equal(shouldBypassBrowserApi('/api/cloud/health'), true);
  assert.equal(shouldBypassBrowserApi('/api/cloud/sync/push'), true);
  assert.equal(shouldBypassBrowserApi('/api/ai/chat'), true);
  assert.equal(shouldBypassBrowserApi('/api/bills'), false);
  assert.equal(shouldBypassBrowserApi('/api/import'), false);
});

await test('M2-BackupAndSync', 'Corrupt/empty backup rejected; SHA-256 tamper detected; Restore Preview protects newer local bills', async () => {
  const bad1 = await validateBackupPayload(null);
  assert.equal(bad1.valid, false);
  const bad2 = await validateBackupPayload({ randomKey: 123 });
  assert.equal(bad2.valid, false);

  const validSnap = {
    profile: { businessName: 'Sharma Kirana', gstin: '09AAACH7409R1ZZ' },
    bills: [
      { id: 'b-keep-local', invoiceNumber: 'INV-001', totalAmount: 1500, updatedAt: '2026-11-20T10:00:00Z' },
      { id: 'b-update-from-bkp', invoiceNumber: 'INV-002', totalAmount: 2400, updatedAt: '2026-11-21T12:00:00Z' },
      { id: 'b-brand-new', invoiceNumber: 'INV-003', totalAmount: 900, updatedAt: '2026-11-21T08:00:00Z' },
    ],
    clients: [{ id: 'c1', name: 'Gupta Store', updatedAt: '2026-11-15T00:00:00Z' }],
  };
  validSnap.checksumSha256 = await computeBackupChecksum(validSnap);
  const okCheck = await validateBackupPayload(validSnap);
  assert.equal(okCheck.valid, true);

  const tampered = { ...validSnap, bills: [{ ...validSnap.bills[0], totalAmount: 999999 }] };
  const tamperCheck = await validateBackupPayload(tampered);
  assert.equal(tamperCheck.valid, false);
  assert.ok(tamperCheck.errors.some((e) => e.includes('SHA-256')));

  const localState = {
    bills: [
      { id: 'b-keep-local', invoiceNumber: 'INV-001', totalAmount: 1800, updatedAt: '2026-11-21T15:00:00Z' },
      { id: 'b-update-from-bkp', invoiceNumber: 'INV-002', totalAmount: 2000, updatedAt: '2026-11-19T09:00:00Z' },
    ],
    clients: [{ id: 'c1', name: 'Gupta Store', updatedAt: '2026-11-15T00:00:00Z' }],
  };
  const preview = await previewBackupRestore(localState, validSnap);
  assert.equal(preview.valid, true);
  assert.equal(preview.newRecords, 1);
  assert.equal(preview.newerInBackup, 1);
  assert.equal(preview.newerInLocal, 1);
  assert.equal(preview.unchanged, 1);

  const storageDiag = await getStoragePersistenceDiagnostics();
  assert.equal(typeof storageDiag.persisted, 'boolean');
  assert.ok(storageDiag.backupGuidance.length > 20);
});

// ---------------------------------------------------------------------------
// MODULE 3: Complete GST + UTGST Calculation Engine (All Slabs & Statutory Cases)
// ---------------------------------------------------------------------------
await test('M3-GstEngine', 'Intra-State CGST+SGST across 0%, 5%, 12%, 18%, 28% + Cess', () => {
  for (const rate of [0, 5, 12, 18, 28]) {
    const res = computeInvoiceTotals({
      profile: { country: 'India', state: '09-Uttar Pradesh' },
      client: { country: 'India', state: '09-Uttar Pradesh' },
      items: [{ description: `Slab ${rate}%`, quantity: 2, rate: 500, taxPercent: rate, cessPercent: rate === 28 ? 12 : 0 }],
    });
    const expectedTax = Number((1000 * rate / 100).toFixed(2));
    assert.equal(res.isInterstate, false);
    assert.equal(res.isIntraUT, false);
    assert.equal(res.cgst, Number((expectedTax / 2).toFixed(2)));
    assert.equal(res.sgst, Number((expectedTax / 2).toFixed(2)));
    assert.equal(res.igst, 0);
    if (rate === 28) assert.equal(res.cess, 120);
  }
});

await test('M3-GstEngine', 'Inter-State IGST vs Intra-UT CGST+UTGST (5 UTs without legislature vs Delhi/Puducherry/J&K)', () => {
  // 5 UTs without legislature -> CGST + UTGST
  for (const utCode of ['04', '26', '31', '35', '38']) {
    assert.equal(isUnionTerritoryWithoutLegislature(utCode), true, `UT ${utCode} must use UTGST`);
  }
  // UTs WITH legislature -> CGST + SGST (NOT UTGST)
  for (const sgstUt of ['01', '07', '34']) {
    assert.equal(isUnionTerritoryWithoutLegislature(sgstUt), false, `State/UT ${sgstUt} must use SGST`);
  }

  // Intra-UT Chandigarh (04 -> 04): 18% splits 9% CGST + 9% UTGST, SGST = 0
  const utTotals = computeInvoiceTotals({
    profile: { country: 'India', state: '04-Chandigarh', gstin: '04AAACH7409R1Z6' },
    client: { country: 'India', state: '04-Chandigarh' },
    items: [{ description: 'UT Supply', quantity: 1, rate: 1000, taxPercent: 18 }],
  });
  assert.equal(utTotals.isIntraUT, true);
  assert.equal(utTotals.cgst, 90);
  assert.equal(utTotals.utgst, 90);
  assert.equal(utTotals.sgst, 0);
  assert.equal(utTotals.igst, 0);
  assert.equal(utTotals.total, 1180);

  const utLine = splitLineTax({ quantity: 1, rate: 1000, taxPercent: 18 }, false, false, true);
  assert.equal(utLine.cgst, 90);
  assert.equal(utLine.utgst, 90);
  assert.equal(utLine.sgst, 0);

  // Inter-State UP (09) -> Maharashtra (27): 18% IGST = 180
  const interTotals = computeInvoiceTotals({
    profile: { country: 'India', state: '09-Uttar Pradesh' },
    client: { country: 'India', state: '27-Maharashtra' },
    items: [{ description: 'Inter Supply', quantity: 1, rate: 1000, taxPercent: 18 }],
  });
  assert.equal(interTotals.isInterstate, true);
  assert.equal(interTotals.igst, 180);
  assert.equal(interTotals.cgst, 0);
  assert.equal(interTotals.sgst, 0);
});

await test('M3-GstEngine', 'RCM, LUT Zero-Rated Export, Tax-Inclusive, Discounts, Round-Off & GSTIN Checksum', () => {
  // LUT Export -> Zero-rated (0 IGST)
  const lutExport = computeInvoiceTotals({
    profile: { country: 'India', state: '09-Uttar Pradesh' },
    client: { country: 'United States', state: '' },
    invoiceOptions: { isLUT: true },
    items: [{ description: 'SaaS Export', quantity: 1, rate: 50000, taxPercent: 18 }],
  });
  assert.equal(lutExport.lutZeroRated, true);
  assert.equal(lutExport.igst, 0);
  assert.equal(lutExport.total, 50000);

  // Tax-Inclusive ₹1,180 @ 18% -> Taxable ₹1,000 + Tax ₹180
  const incl = computeInvoiceTotals({
    profile: { country: 'India', state: '09-Uttar Pradesh' },
    client: { country: 'India', state: '09-Uttar Pradesh' },
    taxInclusive: true,
    items: [{ description: 'MRP Item', quantity: 1, rate: 1180, taxPercent: 18 }],
  });
  assert.equal(incl.taxableAmount, 1000);
  assert.equal(incl.cgst, 90);
  assert.equal(incl.sgst, 90);
  assert.equal(incl.total, 1180);

  // Reverse Charge (RCM): Buyer pays tax directly to govt, excluded from seller payable total, with Round-Off
  const rcm = computeInvoiceTotals({
    profile: { country: 'India', state: '09-Uttar Pradesh' },
    client: { country: 'India', state: '27-Maharashtra' },
    invoiceOptions: { reverseCharge: true, showRoundOff: true },
    items: [{ description: 'GTA Freight', quantity: 1, rate: 1000.4, taxPercent: 5 }],
  });
  assert.equal(rcm.taxableAmount, 1000.4);
  assert.equal(rcm.roundOff, -0.4);
  assert.equal(rcm.total, 1000); // Tax ₹50.02 NOT collected by supplier under RCM; rounded to ₹1,000!

  // GSTIN Modulo-36 checksum validation
  assert.equal(gstinChecksumOk('27AAPFU0939F1ZV'), true);
  assert.equal(gstinChecksumOk('27AAPFU0939F1ZW'), false);

  // FY Label verification
  assert.equal(getFinancialYearLabel(new Date('2026-11-21T00:00:00Z')), '2026-27');
  assert.equal(getFinancialYearLabel(new Date('2026-02-15T00:00:00Z')), '2025-26');
});

// ---------------------------------------------------------------------------
// MODULE 4: GSTR-1 Tables 4–13 & Govt Offline Tool V3.2.4 CSV Regression
// ---------------------------------------------------------------------------
await test('M4-GSTR1', 'B2CS Table 7 V3.2.4 CSV regression + B2B, B2CL, CDNR, CDNUR, EXP, EXEMP, HSN & DOCS', () => {
  const sampleProfile = { state: '09-Uttar Pradesh', gstin: '09AAPFU0939F1ZV' };
  const b2csRows = buildGovtB2csRows([
    {
      id: 'b2cs-1',
      invoiceType: 'tax-invoice',
      invoiceDate: '2026-11-10',
      data: {
        client: { name: 'Walk-in Buyer', state: '09-Uttar Pradesh' },
        items: [{ description: 'Basmati Rice', hsn: '1006', quantity: 2, rate: 500, taxPercent: 5 }],
      },
    },
  ], [], sampleProfile);
  const b2csCsv = generateGovtGstr1B2csCsv(b2csRows);
  const lines = b2csCsv.trim().split(/\r?\n/);
  assert.equal(lines[0], GOVT_B2CS_HEADERS.join(','));
  assert.equal(GOVT_B2CS_HEADERS.length, 7);
  assert.ok(lines[1].startsWith('OE,09-Uttar Pradesh,,5,1000.00,0.00,'), `Unexpected B2CS row: ${lines[1]}`);

  // Phase-III HSN UQC rule: Services (99xxxx) -> NA; Goods -> never NA (maps to OTH-OTHERS)
  assert.equal(formatGovtUqc('', '998314'), 'NA');
  assert.equal(formatGovtUqc('NA', '100630'), 'OTH-OTHERS');
  assert.equal(formatGovtUqc('KGS', '100630'), 'KGS-KILOGRAMS');

  assert.ok(generateGovtGstr1HsnCsv([{ hsn: '1006', description: 'Rice', uqc: 'KGS', qty: 10, taxable: 5000, rate: 5, cgst: 125, sgst: 125, igst: 0, cess: 0 }]).includes('KGS-KILOGRAMS'));
  assert.ok(generateGovtGstr1B2bCsv([]).includes('GSTIN/UIN of Recipient'));
  assert.ok(generateGovtGstr1B2clCsv([]).includes('Invoice Number'));
  assert.ok(generateGovtGstr1CdnrCsv([]).includes('Note Number'));
  assert.ok(generateGovtGstr1CdnurCsv([]).includes('UR Type'));
  assert.ok(generateGovtGstr1ExpCsv([]).includes('Export Type'));
  assert.ok(generateGovtGstr1ExempCsv([]).includes('Nil Rated Supplies'));
  assert.ok(generateGovtGstr1DocsCsv({ invoices: { from: 'INV-001', to: 'INV-010', total: 10, cancelled: 0 } }).includes('Invoices for outward supply'));
});

// ---------------------------------------------------------------------------
// MODULE 5: GSTR-2B / ITC Set-Off & GSTR-3B Zero-Variance Reconciliation
// ---------------------------------------------------------------------------
await test('M5-GSTR2B-3B', 'GSTR-1 vs HSN vs GSTR-3B tie-out ₹0.00 + Section 49B ITC set-off rules', () => {
  const tie = reconcileGstr1And3bSummary({
    outwardTaxable: 100000,
    outwardCgst: 9000,
    outwardSgst: 9000,
    outwardIgst: 0,
    outwardCess: 0,
    nilExemptTotal: 0,
    hsnRows: [{ taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, cess: 0 }],
    gstr3bOutward: { taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, cess: 0 },
  });
  assert.equal(tie.hsnMatched, true);
  assert.equal(tie.gstr3bMatched, true);

  // Sec 49B / Rule 88A: IGST credit sets off IGST first, then CGST/SGST; CGST cannot set off SGST
  const setoff = setOffITC(
    { igst: 2000, cgst: 5000, sgst: 5000 },
    { igst: 4000, cgst: 2000, sgst: 6000 }
  );
  assert.equal(setoff.payable.igst, 0);
  assert.equal(setoff.payable.cgst, 1000); // 5000 - 2000(IGST leftover) - 2000(CGST) = 1000
  assert.equal(setoff.payable.sgst, 0);    // 5000 - 5000(SGST) = 0; remaining 1000 SGST credit CANNOT offset CGST!
  assert.equal(setoff.carry.sgst, 1000);

  // Pre-filing GST Auditor flags Self-GSTIN (RET191106)
  const audit = auditInvoicesForGst([
    {
      id: 'self-bill',
      invoiceNumber: 'INV-SELF',
      invoiceDate: '2026-11-20',
      invoiceType: 'tax-invoice',
      totalAmount: 1180,
      data: {
        client: { name: 'Own Branch', gstin: '27AAPFU0939F1ZV' },
        items: [{ description: 'Item', hsn: '8471', quantity: 1, rate: 1000, taxPercent: 18 }],
      },
    },
  ], { sellerGstin: '27AAPFU0939F1ZV' });
  assert.ok(audit.issues.some((e) => /RET191106|same as Seller GSTIN/i.test(JSON.stringify(e))));
});

// ---------------------------------------------------------------------------
// MODULE 6: Double-Entry Accounting Hard Gate, Voucher Reversal & Balance Sheet
// ---------------------------------------------------------------------------
await test('M6-Accounting', 'Hard-blocks unbalanced Dr!=Cr vouchers, validates Contra, posts immutable Reversal & balances Schedule III BS', () => {
  const unbalanced = validateManualVoucher({
    voucherType: 'JOURNAL',
    date: '2026-11-21',
    lines: [
      { account: 'OPERATING_EXPENSES', debit: 1000, credit: 0 },
      { account: 'CASH_IN_HAND', debit: 0, credit: 995 },
    ],
  });
  assert.equal(unbalanced.valid, false);
  assert.equal(unbalanced.difference, 5);

  const badContra = validateManualVoucher({
    voucherType: 'CONTRA',
    date: '2026-11-21',
    lines: [
      { account: 'BANK_ACCOUNTS', debit: 5000, credit: 0 },
      { account: 'SALES_ACCOUNT', debit: 0, credit: 5000 },
    ],
  });
  assert.equal(badContra.valid, false);

  const okJournal = validateManualVoucher({
    voucherType: 'PAYMENT',
    voucherNo: 'PAY-101',
    date: '2026-11-21',
    narration: 'Shop rent paid via UPI',
    lines: [
      { account: 'OPERATING_EXPENSES', debit: 12000, credit: 0 },
      { account: 'BANK_ACCOUNTS', debit: 0, credit: 12000 },
    ],
  });
  assert.equal(okJournal.valid, true);

  const rev = createReversalVoucher(okJournal.voucher, { reason: 'Duplicate rent entry' });
  assert.equal(rev.valid, true);
  assert.equal(rev.voucher.isReversal, true);
  assert.equal(rev.voucher.reversesVoucherId, okJournal.voucher.id);
  // Double reversal blocked
  assert.equal(createReversalVoucher(rev.voucher).valid, false);
  assert.equal(createReversalVoucher({ ...okJournal.voucher, reversedByVoucherId: rev.voucher.id }).valid, false);

  // Auto journal + Trial Balance + P&L + Balance Sheet tie-out = ₹0.00
  const autoVouchers = deriveAutoJournalEntries({
    bills: [{
      id: 'b1',
      invoiceNumber: 'INV-2026-01',
      invoiceDate: '2026-11-21',
      invoiceType: 'tax-invoice',
      totalAmount: 11800,
      paymentStatus: 'paid',
      paymentMode: 'UPI',
      data: {
        totals: { taxableAmount: 10000, cgst: 900, sgst: 900, igst: 0, total: 11800 },
      },
    }],
  });
  const allVouchers = [...autoVouchers, okJournal.voucher, rev.voucher];
  const tb = computeTrialBalance(allVouchers);
  assert.equal(tb.isBalanced, true);
  assert.equal(tb.difference, 0);

  const closingStock = computeInventoryValuation([{ id: 'p1', name: 'Rice Bag', stock: 10, purchasePrice: 800 }]);
  assert.equal(closingStock, 8000);
  const pl = computeTradingAndProfitLoss(tb, { closingStockValue: closingStock });
  const bs = computeBalanceSheet(tb, { closingStockValue: closingStock });
  assert.equal(bs.isBalanced, true);
  assert.equal(bs.difference, 0);
  assert.equal(bs.netProfit, pl.netProfit);
});

// ---------------------------------------------------------------------------
// MODULE 7 & 8: Express POS Cash Tender Change & Dynamic UPI QR
// ---------------------------------------------------------------------------
await test('M8-ExpressPOS', 'Dynamic locked-amount UPI QR URI & Indian Rupee note change return breakdown', () => {
  const upi = buildDynamicCounterUpiUri({
    upiId: 'sharmatraders@okicici',
    payeeName: 'Sharma Traders',
    amount: 1475.5,
    invoiceNumber: 'INV/26-27/0042',
  });
  assert.ok(upi.startsWith('upi://pay?'));
  assert.ok(upi.includes('pa=sharmatraders%40okicici'));
  assert.ok(upi.includes('am=1475.50'));

  const tender = computeCashTenderBreakdown(1320, 2000);
  assert.equal(tender.changeToReturn, 680);
  assert.equal(tender.shortfall, 0);
  const denomSum = tender.denominationBreakup.reduce((s, d) => s + d.note * d.count, 0);
  assert.equal(denomSum, 680);
});

// ---------------------------------------------------------------------------
// MODULE 9: Vault AES-256-GCM, PIN Brute-Force Rate Limiter & RBAC Roles
// ---------------------------------------------------------------------------
await test('M9-SecurityVault', 'AES-256-GCM Vault wrap/unwrap, Recovery Key, tamper detection, PIN rate limiter & RBAC', async () => {
  const { vaultMeta, dek, recoveryCode } = await createVault('482910', { ownerName: 'Abhishek', iterations: 10000 });
  assert.ok(recoveryCode.length >= 20);

  // Wrong PIN fails
  await assert.rejects(() => unlockVaultWithPin(vaultMeta, '000000'), /Wrong PIN/);
  // Correct PIN unlocks DEK and opens sealed book record
  const sealed = await sealRecord(dek, 'books_v1', { secretRevenue: 950000 });
  const unlocked = await unlockVaultWithPin(vaultMeta, '482910');
  const opened = await openRecord(unlocked.dek, 'books_v1', sealed);
  assert.equal(opened.secretRevenue, 950000);

  // Tampered ciphertext rejected by AES-GCM authentication tag
  const corrupted = { ...sealed, ct: `AAAA${sealed.ct.slice(4)}` };
  await assert.rejects(() => openRecord(unlocked.dek, 'books_v1', corrupted), /Tampered/);

  // Recovery Code unlocks DEK and resets Owner PIN without re-encrypting books
  const recovered = await recoverVaultWithCode(vaultMeta, recoveryCode, '918273');
  const openedViaRec = await openRecord(recovered.dek, 'books_v1', sealed);
  assert.equal(openedViaRec.secretRevenue, 950000);

  // Encrypted .fgsb backup archive round-trip
  const archive = await encryptBackupArchive({ bills: [{ id: 'b1', total: 500 }] }, 'StrongPass#2026', 10000);
  const restored = await decryptBackupArchive(archive, 'StrongPass#2026');
  assert.equal(restored.bills[0].total, 500);

  // Exponential PIN brute-force rate limiter
  let clock = 1_000_000;
  const limiter = createPinRateLimiter({ maxFreeAttempts: 2, baseCooldownMs: 3000, maxCooldownMs: 30000, nowFn: () => clock });
  limiter.recordFailure();
  assert.equal(limiter.canAttempt().allowed, true);
  limiter.recordFailure();
  assert.equal(limiter.canAttempt().allowed, true);
  limiter.recordFailure(); // 3rd failure -> 3s lockout
  assert.equal(limiter.canAttempt().allowed, false);
  assert.equal(limiter.canAttempt().remainingMs, 3000);
  clock += 3000;
  assert.equal(limiter.canAttempt().allowed, true);
  limiter.recordFailure(); // 4th failure -> 6s lockout
  assert.equal(limiter.canAttempt().remainingMs, 6000);
  limiter.recordSuccess();
  assert.equal(limiter.canAttempt().allowed, true);

  // Role-based access control (Owner, Accountant, Cashier, Viewer)
  assert.equal(canRolePerform('owner', 'manage_users'), true);
  assert.equal(canRolePerform('accountant', 'export_gst'), true);
  assert.equal(canRolePerform('accountant', 'manage_users'), false);
  assert.equal(canRolePerform('cashier', 'create_bill'), true);
  assert.equal(canRolePerform('cashier', 'delete_bill'), false);
  assert.equal(canRolePerform('viewer', 'create_bill'), false);
  assert.ok(checkRoleApiPermission('viewer', 'DELETE', '/api/bills/1') !== null);
  assert.equal(checkRoleApiPermission('viewer', 'GET', '/api/bills'), null);
});

// ---------------------------------------------------------------------------
// MODULE 10: SHA-256 Audit Chain + External Cryptographic Anchor Verification
// ---------------------------------------------------------------------------
await test('M10-AuditChain', 'Detects single-block tamper AND full local chain rewrite via External Anchor + .bharatca AES-256-GCM', async () => {
  const v1 = validateManualVoucher({
    id: 'v1', voucherType: 'RECEIPT', voucherNo: 'RCP-01', date: '2026-11-20',
    lines: [{ account: 'CASH_IN_HAND', debit: 5000, credit: 0 }, { account: 'SALES_ACCOUNT', debit: 0, credit: 5000 }],
  }).voucher;
  const v2 = validateManualVoucher({
    id: 'v2', voucherType: 'PAYMENT', voucherNo: 'PAY-01', date: '2026-11-21',
    lines: [{ account: 'OPERATING_EXPENSES', debit: 1200, credit: 0 }, { account: 'CASH_IN_HAND', debit: 0, credit: 1200 }],
  }).voucher;

  const chain = await buildAuditChainFromVouchers([v1, v2]);
  const verified = await verifyAuditChain(chain);
  assert.equal(verified.valid, true);
  assert.equal(verified.checkedCount, 2);

  // Empty chain anchor edge-case
  const emptyAnchor = await createExternalAuditAnchor([]);
  assert.equal(emptyAnchor.blockCount, 0);
  assert.equal((await verifyChainAgainstExternalAnchor([], emptyAnchor)).valid, true);

  const expectedVer = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version;
  // Export external cryptographic anchor BEFORE any attacker touches IndexedDB
  const anchor = await createExternalAuditAnchor(chain, { businessGstin: '09AAPFU0939F1ZV', fyLabel: '2026-27' });
  assert.equal(anchor.version, expectedVer);

  // Case A: Appending a legitimate new voucher v3 STILL passes external anchor check!
  const v3 = validateManualVoucher({
    id: 'v3', voucherType: 'JOURNAL', voucherNo: 'JRN-01', date: '2026-11-21',
    lines: [{ account: 'OPERATING_EXPENSES', debit: 300, credit: 0 }, { account: 'BANK_ACCOUNTS', debit: 0, credit: 300 }],
  }).voucher;
  const extendedChain = await buildAuditChainFromVouchers([v1, v2, v3]);
  const extCheck = await verifyChainAgainstExternalAnchor(extendedChain, anchor);
  assert.equal(extCheck.valid, true);
  assert.equal(extCheck.appendedBlocksSinceAnchor, 1);

  // Case B: Sophisticated attacker alters historical v1 amount AND rebuilds every local SHA-256 hash!
  // Internal `verifyAuditChain` alone would see self-consistent hashes,
  // BUT `verifyChainAgainstExternalAnchor` catches the historical rewrite immediately!
  const forgedV1 = {
    ...v1,
    lines: [{ account: 'CASH_IN_HAND', debit: 500, credit: 0 }, { account: 'SALES_ACCOUNT', debit: 0, credit: 500 }],
  };
  const rebuiltForgedChain = await buildAuditChainFromVouchers([forgedV1, v2, v3]);
  assert.equal((await verifyAuditChain(rebuiltForgedChain)).valid, true);
  const anchorCatch = await verifyChainAgainstExternalAnchor(rebuiltForgedChain, anchor);
  assert.equal(anchorCatch.valid, false);
  assert.match(anchorCatch.reason, /Historical chain rewrite detected/i);

  // Encrypted .bharatca CA workpaper bundle round-trip
  const caBundle = await buildCaWorkpaperBundle({ profile: { businessName: 'Sharma Traders' }, vouchers: [v1, v2], auditChain: chain });
  assert.equal(caBundle.version, expectedVer);
  const sealedPkg = await sealCaPackage(caBundle, 'CA-Audit-2026');
  const openedPkg = await openCaPackage(sealedPkg, 'CA-Audit-2026');
  assert.equal(openedPkg.voucherCount, 2);
});

// ---------------------------------------------------------------------------
// MODULE 11: Hindi / Hinglish / English AI Voice Billing + Command History
// ---------------------------------------------------------------------------
await test('M11-VoiceBilling', 'Parses Hinglish "Sharma Traders ke naam se 5 packet rice, rate 500 rupaye." + Devanagari Hindi + History', () => {
  const hinglish = parseVoiceTranscript('Sharma Traders ke naam se 5 packet rice, rate 500 rupaye.');
  assert.equal(hinglish.clientName, 'Sharma Traders');
  assert.equal(hinglish.items.length, 1);
  assert.equal(hinglish.items[0].description, 'Rice');
  assert.equal(hinglish.items[0].quantity, 5);
  assert.equal(hinglish.items[0].unit, 'Pkt');
  assert.equal(hinglish.items[0].rate, 500);

  const hindi = parseVoiceTranscript('दो किलो चीनी 45 रुपये और पांच पैकेट बिस्किट 20 रुपये जीएसटी 18%');
  assert.equal(hindi.items.length, 2);
  assert.equal(hindi.items[0].quantity, 2);
  assert.equal(hindi.items[0].rate, 45);
  assert.equal(hindi.items[1].quantity, 5);
  assert.equal(hindi.items[1].rate, 20);
  assert.equal(hindi.items[1].gstRate, 18);

  // Mock localStorage for voice command history test
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  recordVoiceCommandHistory('Sharma Traders ke naam se 5 packet rice, rate 500 rupaye.', { clientName: 'Sharma Traders', itemCount: 1 });
  assert.equal(readVoiceCommandHistory().length, 1);
  clearVoiceCommandHistory();
  assert.equal(readVoiceCommandHistory().length, 0);
});

// ---------------------------------------------------------------------------
// MODULE 12: Hardware Bridge & Mobile/PWA Fallback Capabilities
// ---------------------------------------------------------------------------
await test('M12-HardwarePWA', 'Weighing scale parser (Kg & Grams) + safe mobile/Safari fallback capability report', () => {
  const kg = parseScaleWeightLine('ST,GS,+002.450kg');
  assert.equal(kg.weightKg, 2.45);
  const gm = parseScaleWeightLine('+ 500 g');
  assert.equal(gm.weightKg, 0.5);

  const caps = getHardwareCapabilities();
  assert.equal(caps.browserPrintFallback, true);
  assert.equal(caps.weightManualFallback, true);
  assert.ok(caps.platformNotice.length > 20);
});

console.log(`\n===================================================================`);
console.log(`v6.0.0 Complete Audit Summary: ${passed} passed, ${failed} failed`);
console.log(`===================================================================\n`);

if (failed > 0) {
  process.exit(1);
}

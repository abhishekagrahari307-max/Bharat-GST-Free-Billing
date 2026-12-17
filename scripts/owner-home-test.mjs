import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { formatOwnerCurrency, summarizeOwnerBills } from '../src/utils/ownerHome.js';
import { calculateGstAmount } from '../src/utils/gstCalculator.js';

const sample = [
  { id: 'old', invoiceNumber: 'INV-1', invoiceDate: '2026-01-01', invoiceType: 'tax-invoice', currency: 'INR', totalAmount: 120, paidAmount: 20 },
  { id: 'new', invoiceNumber: 'INV-2', invoiceDate: '2026-02-01', invoiceType: 'tax-invoice', currency: 'INR', totalAmount: 80, paidAmount: 80 },
  { id: 'usd', invoiceNumber: 'INV-3', invoiceDate: '2026-03-01', invoiceType: 'tax-invoice', currency: 'USD', totalAmount: 5, paidAmount: 0 },
  { id: 'quote', invoiceNumber: 'Q-1', invoiceDate: '2026-04-01', invoiceType: 'proforma', currency: 'INR', totalAmount: 999 },
  { id: 'cancelled', invoiceNumber: 'INV-4', invoiceDate: '2026-05-01', invoiceType: 'tax-invoice', status: 'cancelled', currency: 'INR', totalAmount: 700 },
  { id: 'credit', invoiceNumber: 'CN-1', invoiceDate: '2026-06-01', invoiceType: 'credit-note', currency: 'INR', totalAmount: 40 },
];
const summary = summarizeOwnerBills(sample);
assert.equal(summary.count, 3, 'counts real sales only, excluding quotes, cancelled bills and credit notes');
assert.deepEqual(summary.byCurrency.INR, { billed: 200, received: 100, outstanding: 100, count: 2 });
assert.deepEqual(summary.byCurrency.USD, { billed: 5, received: 0, outstanding: 5, count: 1 });
assert.deepEqual(summary.recent.map((bill) => bill.id), ['usd', 'new', 'old'], 'latest invoices first');
assert.match(formatOwnerCurrency(1250, 'INR'), /1,250/);
assert.match(formatOwnerCurrency(12, 'not-a-currency'), /not-a-currency/);

const intra = calculateGstAmount({ amount: 1000, rate: 18 });
assert.deepEqual([intra.taxableValue, intra.cgst, intra.sgst, intra.igst, intra.totalTax, intra.total], [1000, 90, 90, 0, 180, 1180]);
const inter = calculateGstAmount({ amount: 1180, rate: 18, inclusive: true, interstate: true });
assert.deepEqual([inter.taxableValue, inter.cgst, inter.sgst, inter.igst, inter.totalTax, inter.total], [1000, 0, 0, 180, 180, 1180]);
assert.equal(calculateGstAmount({ amount: 10, rate: 5 }).total, 10.5);
assert.equal(calculateGstAmount({ amount: '', rate: 18 }).ok, false);
assert.equal(calculateGstAmount({ amount: 100, rate: '' }).ok, false);
assert.equal(calculateGstAmount({ amount: -1, rate: 18 }).ok, false);
assert.equal(calculateGstAmount({ amount: 100, rate: 101 }).ok, false);

const [app, ownerUi, styles, toggle, modePrefs] = await Promise.all([
  readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/OwnerHome.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/index.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/WorkspaceModeToggle.jsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/workspaceMode.js', import.meta.url), 'utf8'),
]);
assert.match(app, /workspaceMode === 'SHOP'[\s\S]*?<OwnerHome/);
assert.match(app, /currentView === 'clients'[\s\S]*?<ClientsView/);
assert.match(app, /currentView === 'inventory'[\s\S]*?<InventoryView/);
assert.match(app, /currentView === 'gst-calculator'[\s\S]*?<GstCalculator/);
assert.match(ownerUi, /gst-calculator/);
assert.match(ownerUi, /What would you like to do\?/);
assert.match(ownerUi, /Latest bills/);
assert.match(ownerUi, /onOpenInvoiceList/);
assert.match(styles, /@media \(max-width: 680px\)[\s\S]*?\.owner-action-grid/);
assert.match(styles, /prefers-reduced-motion: reduce/);
assert.match(modePrefs, /return v === 'PRO' \? 'PRO' : 'SHOP'/);
assert.match(toggle, /setItem\(MODE_KEY, nextMode\)/);
console.log('Owner home summary and UI wiring tests passed.');

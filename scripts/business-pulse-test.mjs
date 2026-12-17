import assert from 'node:assert/strict';
import { buildBusinessPulse, buildBusinessPulseCsv } from '../src/utils/businessPulse.js';

const pulse = buildBusinessPulse({
  today: new Date(2026, 10, 21, 12),
  stockThreshold: 3,
  bills: [
    { id: 'due', invoiceNumber: 'INV-1', invoiceType: 'tax-invoice', clientName: '=CMD()', totalAmount: 1000, amountPaid: 200, data: { details: { invoiceDate: '2026-11-02', dueDate: '2026-11-20' } } },
    { id: 'open', invoiceNumber: 'INV-2', invoiceType: 'tax-invoice', totalAmount: 300, payments: [{ amount: 50 }], data: { details: { invoiceDate: '2026-10-02', dueDate: '2026-12-01' } } },
    { id: 'cancelled', invoiceType: 'tax-invoice', totalAmount: 900, status: 'cancelled', data: { details: { invoiceDate: '2026-11-01' } } },
    { id: 'credit', invoiceType: 'credit-note', totalAmount: 600, data: { details: { invoiceDate: '2026-11-01' } } },
  ],
  purchases: [{ billDate: '2026-11-05', totalAmount: 400 }],
  expenses: [{ date: '2026-11-09', amount: 75 }],
  products: [
    { id: 'low', name: 'Low item', stock: 2, unit: 'kg' },
    { id: 'zero', name: 'Out item', stock: 0 },
    { id: 'healthy', name: 'Healthy', stock: 8 },
    { id: 'untracked', name: 'Untracked', stock: '' },
    { id: 'service', name: 'Service', kind: 'service', stock: 0 },
  ],
});

assert.equal(pulse.monthKey, '2026-11');
assert.equal(pulse.monthSales, 1000);
assert.equal(pulse.monthPurchases, 400);
assert.equal(pulse.monthExpenses, 75);
assert.equal(pulse.receivableTotal, 1050);
assert.equal(pulse.overdueTotal, 800);
assert.equal(pulse.overdueCount, 1);
assert.deepEqual(pulse.lowStockItems.map((item) => item.id), ['zero', 'low']);
const csv = buildBusinessPulseCsv(pulse);
assert.match(csv, /Business Pulse|Section/);
assert.match(csv, /'=CMD\(\)/, 'CSV formulas from user data are neutralized');
assert.match(csv, /Review reorder/);
console.log('business-pulse-test: passed');

import assert from 'node:assert/strict';
import { buildDashboardTrend } from '../src/utils/dashboardTrend.js';

const now = new Date(2026, 10, 21, 12);
const bill = (invoiceDate, totalAmount, extra = {}) => ({
  invoiceDate,
  totalAmount,
  invoiceType: 'tax-invoice',
  status: 'unpaid',
  currency: 'INR',
  ...extra,
});

const trend = buildDashboardTrend([
  bill('2026-06-10', 1200),
  bill('2026-06-22', 300),
  bill('2026-07-03', 500, { invoiceType: 'credit-note' }),
  bill('2026-09-12', 900, { status: 'cancelled' }),
  bill('2026-10-01', 999, { invoiceType: 'proforma' }),
  bill('2026-05-03', 100, { currency: 'USD' }), // outside the six-month window
], 'INR', now);

assert.equal(trend.length, 6, 'shows six calendar months including the current month');
assert.deepEqual(trend.map(({ key }) => key), ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
assert.equal(trend[0].total, 1500, 'aggregates sales in a month');
assert.equal(trend[0].invoiceCount, 2);
assert.equal(trend[1].total, -500, 'credit notes reduce the month they were dated');
assert.equal(trend[2].total, 0);
assert.equal(trend[3].invoiceCount, 0, 'cancelled invoices are excluded');
assert.equal(trend[4].invoiceCount, 0, 'proforma documents are excluded');

const foreign = buildDashboardTrend([
  bill('2026-11-06', 100, { currency: 'USD', data: { invoiceOptions: { exchangeRate: 83 } } }),
  bill('2026-11-07', 75, { currency: 'USD' }),
], 'INR', now);
assert.equal(foreign[5].total, 8300, 'converts using the exchange rate saved on the invoice');
assert.equal(foreign[5].missingRateCount, 1, 'reports foreign invoices that have no saved rate');
assert.equal(foreign[5].invoiceCount, 1);

console.log('Dashboard trend tests passed');

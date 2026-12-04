import { billInInr } from './fx.js';
import { salesSign } from '../utils.js';

const monthKey = (year, month) => `${year}-${String(month + 1).padStart(2, '0')}`;

/**
 * Build a six-month invoiced-sales trend from saved sales documents only.
 * Credit notes reduce the month they belong to; void, quote and delivery
 * documents are excluded by the existing salesSign business rule. Foreign
 * currency documents use their saved exchange rate, never today's rate.
 */
export function buildDashboardTrend(bills = [], baseCurrency = 'INR', now = new Date()) {
  const current = now instanceof Date ? now : new Date(now);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(current.getFullYear(), current.getMonth() - (5 - index), 1);
    return {
      key: monthKey(date.getFullYear(), date.getMonth()),
      label: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(date),
      total: 0,
      invoiceCount: 0,
      missingRateCount: 0,
    };
  });
  const lookup = new Map(months.map((month) => [month.key, month]));

  for (const bill of Array.isArray(bills) ? bills : []) {
    const sign = salesSign(bill);
    if (!sign) continue;
    const date = String(bill?.invoiceDate || '').slice(0, 10);
    const month = lookup.get(date.slice(0, 7));
    if (!month) continue;
    const converted = billInInr(bill, baseCurrency);
    if (!converted) {
      month.missingRateCount += 1;
      continue;
    }
    month.total += sign * (Number(converted.totalAmount) || 0);
    month.invoiceCount += 1;
  }

  return months.map((month) => ({ ...month, total: Math.round(month.total * 100) / 100 }));
}

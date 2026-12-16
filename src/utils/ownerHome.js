import { amountDue, salesSign } from '../utils.js';

const currencyOf = (bill) => bill.currency || bill.data?.invoiceOptions?.currency || 'INR';

/** Build owner-friendly, currency-safe dashboard totals from the active business only. */
export function summarizeOwnerBills(bills = []) {
  const byCurrency = {};
  const sales = bills.filter((bill) => salesSign(bill) > 0 && bill.status !== 'cancelled');
  for (const bill of sales) {
    const currency = currencyOf(bill);
    const row = byCurrency[currency] ||= { billed: 0, received: 0, outstanding: 0, count: 0 };
    const total = Number(bill.totalAmount ?? bill.data?.totals?.total ?? 0) || 0;
    const paid = Number(bill.paidAmount ?? bill.amountPaid ?? 0) || 0;
    row.billed += total;
    row.received += Math.min(total, Math.max(0, paid));
    row.outstanding += Math.max(0, amountDue(bill) - paid);
    row.count += 1;
  }
  return {
    count: sales.length,
    byCurrency: Object.fromEntries(Object.entries(byCurrency).map(([currency, values]) => [currency, Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, Math.round(value * 100) / 100]),
    )])),
    recent: [...sales].sort((a, b) => String(b.invoiceDate || '').localeCompare(String(a.invoiceDate || ''))).slice(0, 5),
  };
}

export function formatOwnerCurrency(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0);
  } catch {
    return `${currency} ${Math.round(amount || 0).toLocaleString('en-IN')}`;
  }
}

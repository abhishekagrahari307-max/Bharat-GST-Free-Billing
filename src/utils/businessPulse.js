import { SALES_INVOICE_TYPES, trackedStock } from '../utils.js';

const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

const billTotal = (bill) => toAmount(bill?.totalAmount ?? bill?.data?.totals?.grandTotal);
const paidAmount = (bill) => {
  if (bill?.amountPaid !== undefined && bill?.amountPaid !== null) return toAmount(bill.amountPaid);
  return Array.isArray(bill?.payments)
    ? bill.payments.reduce((sum, payment) => sum + toAmount(payment?.amount), 0)
    : 0;
};
const billDate = (bill) => String(
  bill?.data?.details?.invoiceDate || bill?.invoiceDate || bill?.createdAt || ''
).slice(0, 10);
const itemName = (item) => String(item?.name || item?.productName || 'Unnamed item');

export function buildBusinessPulse({ bills = [], purchases = [], expenses = [], products = [], today = new Date(), stockThreshold = 5 } = {}) {
  const date = today instanceof Date ? today : new Date(today);
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const todayKey = `${monthKey}-${String(date.getDate()).padStart(2, '0')}`;
  const validSales = bills.filter((bill) => bill && bill.status !== 'cancelled'
    && SALES_INVOICE_TYPES.includes(bill.invoiceType || 'tax-invoice'));
  const monthSales = validSales
    .filter((bill) => billDate(bill).startsWith(monthKey))
    .reduce((sum, bill) => sum + billTotal(bill), 0);
  const monthPurchases = purchases
    .filter((entry) => String(entry?.billDate || entry?.date || entry?.createdAt || '').slice(0, 7) === monthKey)
    .reduce((sum, entry) => sum + toAmount(entry?.totalAmount ?? entry?.amount), 0);
  const monthExpenses = expenses
    .filter((entry) => String(entry?.date || entry?.expenseDate || entry?.createdAt || '').slice(0, 7) === monthKey)
    .reduce((sum, entry) => sum + toAmount(entry?.amount ?? entry?.totalAmount), 0);

  const receivables = validSales.map((bill) => {
    const outstanding = Math.max(0, Math.round((billTotal(bill) - paidAmount(bill)) * 100) / 100);
    const dueDate = String(bill?.data?.details?.dueDate || bill?.dueDate || '').slice(0, 10);
    return {
      id: bill.id || bill.invoiceNumber || `${billDate(bill)}-${bill.clientName || ''}`,
      invoiceNumber: String(bill.invoiceNumber || bill.id || '—'),
      customer: String(bill.clientName || bill?.data?.client?.name || 'Walk-in Customer'),
      outstanding,
      dueDate,
      overdue: outstanding > 0 && Boolean(dueDate) && dueDate < todayKey,
    };
  }).filter((row) => row.outstanding > 0).sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return b.outstanding - a.outstanding;
  });

  const lowStockItems = products.map((product) => ({
    id: product?.id,
    name: itemName(product),
    stock: trackedStock(product),
    unit: String(product?.unit || 'unit'),
  })).filter((product) => product.stock !== null && product.stock <= Math.max(0, toAmount(stockThreshold)))
    .sort((a, b) => a.stock - b.stock);

  return {
    monthKey,
    monthSales: Math.round(monthSales * 100) / 100,
    monthPurchases: Math.round(monthPurchases * 100) / 100,
    monthExpenses: Math.round(monthExpenses * 100) / 100,
    receivableTotal: Math.round(receivables.reduce((sum, row) => sum + row.outstanding, 0) * 100) / 100,
    overdueTotal: Math.round(receivables.filter((row) => row.overdue).reduce((sum, row) => sum + row.outstanding, 0) * 100) / 100,
    overdueCount: receivables.filter((row) => row.overdue).length,
    receivables,
    lowStockItems,
  };
}

function safeCsvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildBusinessPulseCsv(pulse) {
  const rows = [
    ['Section', 'Name', 'Reference', 'Amount / Stock', 'Due Date', 'Status'],
    ...pulse.receivables.map((row) => [
      'Receivable', row.customer, row.invoiceNumber, row.outstanding, row.dueDate, row.overdue ? 'Overdue' : 'Open',
    ]),
    ...pulse.lowStockItems.map((row) => [
      'Low stock', row.name, row.id || '', `${row.stock} ${row.unit}`, '', 'Review reorder',
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.map(safeCsvCell).join(',')).join('\r\n')}`;
}

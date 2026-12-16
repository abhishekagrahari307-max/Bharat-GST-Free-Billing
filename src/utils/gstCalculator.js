const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Calculate GST from a tax-exclusive or tax-inclusive price without coercing invalid input to zero. */
export function calculateGstAmount({ amount, rate, inclusive = false, interstate = false } = {}) {
  const value = Number(amount);
  const taxRate = Number(rate);
  if (amount === null || amount === undefined || String(amount).trim() === '' || !Number.isFinite(value) || value < 0) return { ok: false, error: 'Enter a valid amount of zero or more.' };
  if (rate === null || rate === undefined || String(rate).trim() === '' || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return { ok: false, error: 'Enter a GST rate between 0% and 100%.' };

  const taxableValue = round2(inclusive ? value / (1 + taxRate / 100) : value);
  const totalTax = round2(inclusive ? value - taxableValue : taxableValue * taxRate / 100);
  const total = round2(inclusive ? value : taxableValue + totalTax);
  const cgst = interstate ? 0 : round2(totalTax / 2);
  const sgst = interstate ? 0 : round2(totalTax - cgst);
  const igst = interstate ? totalTax : 0;
  return { ok: true, taxableValue, rate: taxRate, totalTax, cgst, sgst, igst, total, inclusive: Boolean(inclusive), interstate: Boolean(interstate) };
}

export function formatGstRupees(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);
}

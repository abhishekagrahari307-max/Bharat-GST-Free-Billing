export const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
// The same day format as the Invoices list (4/11/2026).
export const day = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-IN') : '-'; };

export const daysLeft = (trashedAt, now = Date.now()) => {
  const t = Date.parse(trashedAt || '');
  if (!Number.isFinite(t)) return TRASH_DAYS;
  return Math.max(0, TRASH_DAYS - Math.floor((now - t) / DAY));
};


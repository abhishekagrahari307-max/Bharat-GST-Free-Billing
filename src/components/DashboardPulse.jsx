import { ArrowUpRight, FilePlus2, Package, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../utils.js';

function trendPoints(months) {
  const max = Math.max(1, ...months.map((month) => Math.max(0, month.total)));
  return months.map((month, index) => ({
    ...month,
    x: 24 + (index * 592) / Math.max(1, months.length - 1),
    y: 105 - (Math.max(0, month.total) / max) * 76,
  }));
}

export default function DashboardPulse({ months = [], currency = 'INR', businessName, onNew, onOpenProducts }) {
  const points = trendPoints(months);
  const total = months.reduce((sum, month) => sum + month.total, 0);
  const invoiceCount = months.reduce((sum, month) => sum + month.invoiceCount, 0);
  const missingRateCount = months.reduce((sum, month) => sum + month.missingRateCount, 0);
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = points.length ? `${points[0].x},124 ${line} ${points[points.length - 1].x},124` : '';
  const displayName = String(businessName || '').trim();

  return (
    <section className="dashboard-pulse" aria-labelledby="dashboard-pulse-title">
      <div className="dashboard-pulse-copy">
        <span className="dashboard-pulse-eyebrow"><span className="dashboard-pulse-mark" /> BUSINESS OVERVIEW</span>
        <h2 id="dashboard-pulse-title">{displayName ? `Welcome to ${displayName}` : 'Your business, at a glance'}</h2>
        <p>Smart billing. Seamless business. Simplified GST.</p>
        <div className="dashboard-pulse-actions">
          <button type="button" className="dashboard-pulse-primary" onClick={onNew}>
            <FilePlus2 size={16} /> Create an invoice <ArrowUpRight size={15} />
          </button>
          {onOpenProducts && (
            <button type="button" className="dashboard-pulse-secondary" onClick={onOpenProducts}>
              <Package size={16} /> Manage inventory
            </button>
          )}
        </div>
        <div className="dashboard-pulse-footnote">
          <TrendingUp size={15} aria-hidden="true" />
          <span>{invoiceCount} sales document{invoiceCount === 1 ? '' : 's'} in the last 6 months</span>
        </div>
      </div>

      <div className="dashboard-pulse-chart-card">
        <div className="dashboard-pulse-chart-head">
          <div>
            <span className="dashboard-pulse-chart-label">NET INVOICED SALES</span>
            <strong>{formatCurrency(total, currency)}</strong>
          </div>
          <span className="dashboard-pulse-period">6 months</span>
        </div>
        {invoiceCount > 0 ? (
          <>
            <svg className="dashboard-pulse-chart" viewBox="0 0 640 136" role="img"
              aria-label={`Net invoiced sales over the last six months, totaling ${formatCurrency(total, currency)} in ${currency}`}>
              <defs>
                <linearGradient id="pulse-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[28, 66, 105].map((y) => <line key={y} x1="20" x2="620" y1={y} y2={y} className="pulse-gridline" />)}
              <polygon points={area} fill="url(#pulse-area)" />
              <polyline points={line} className="pulse-trend-line" />
              {points.map((point) => (
                <circle key={point.key} cx={point.x} cy={point.y} r="4" className="pulse-trend-dot">
                  <title>{`${point.label}: ${formatCurrency(point.total, currency)} (${point.invoiceCount} documents)`}</title>
                </circle>
              ))}
            </svg>
            <div className="dashboard-pulse-months" aria-hidden="true">
              {months.map((month) => <span key={month.key}>{month.label}</span>)}
            </div>
          </>
        ) : (
          <div className="dashboard-pulse-empty">
            <span className="dashboard-pulse-empty-icon"><TrendingUp size={19} /></span>
            <span>{missingRateCount > 0
              ? 'Some saved sales need an exchange rate before they can be included in this trend.'
              : 'Sales activity will appear here when you create invoices.'}</span>
          </div>
        )}
        <div className="dashboard-pulse-chart-foot">
          <span><span className="pulse-legend-dot" /> Monthly sales</span>
          {missingRateCount > 0 && <span className="pulse-missing-rate">{missingRateCount} foreign-currency bill{missingRateCount === 1 ? '' : 's'} need an exchange rate</span>}
        </div>
      </div>
    </section>
  );
}

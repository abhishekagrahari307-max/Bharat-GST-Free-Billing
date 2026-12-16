import { createElement, useEffect, useMemo, useState } from 'react';
import { ArrowRight, BarChart3, Boxes, Building2, Calculator, CheckCircle2, CircleHelp, FilePlus2, FileText, Package, RefreshCw, ShieldCheck, ShoppingBag, Users, Wallet } from 'lucide-react';
import PageHeader from './PageHeader';
import { getAllBills, getAllClients, getAllProducts } from '../store';
import { belongsToProfile } from '../utils';
import { formatOwnerCurrency, summarizeOwnerBills } from '../utils/ownerHome.js';

const ACTIONS = [
  { id: 'new', title: 'Create an invoice', description: 'Make a GST or simple bill in a few steps.', icon: FilePlus2, tone: 'mint', action: 'new' },
  { id: 'clients', title: 'Customers', description: 'Find a customer or add someone new.', icon: Users, tone: 'blue', action: 'clients' },
  { id: 'inventory', title: 'Products & stock', description: 'Update your items, prices and stock.', icon: Boxes, tone: 'violet', action: 'inventory' },
  { id: 'gst-calculator', title: 'GST calculator', description: 'Estimate tax and split CGST, SGST or IGST.', icon: Calculator, tone: 'blue', action: 'gst-calculator' },
  { id: 'connect-sync', title: 'Connect another device', description: 'Explore your device and data options.', icon: RefreshCw, tone: 'amber', action: 'connect-sync' },
];

function moneySummary(valueMap, key) {
  const parts = Object.entries(valueMap).map(([currency, totals]) => formatOwnerCurrency(totals[key], currency));
  return parts.length ? parts.join('  ·  ') : formatOwnerCurrency(0, 'INR');
}

export default function OwnerHome({ activeProfile, onNavigate, onNew, onEdit, onOpenInvoiceList }) {
  const [records, setRecords] = useState({ bills: [], clients: [], products: [] });
  const [loadedProfileKey, setLoadedProfileKey] = useState('');
  const [loadError, setLoadError] = useState(false);
  const profileForOwner = useMemo(() => ({ gstin: activeProfile?.gstin, businessName: activeProfile?.businessName }), [activeProfile?.gstin, activeProfile?.businessName]);
  const profileKey = `${profileForOwner.gstin || ''}|${profileForOwner.businessName || ''}`;
  const loading = loadedProfileKey !== profileKey;

  useEffect(() => {
    let alive = true;
    Promise.allSettled([getAllBills(), getAllClients(), getAllProducts()]).then((results) => {
      if (!alive) return;
      const [bills, clients, products] = results;
      setRecords({
        bills: bills.status === 'fulfilled' && Array.isArray(bills.value) ? bills.value.filter((bill) => belongsToProfile(bill, profileForOwner)) : [],
        clients: clients.status === 'fulfilled' && Array.isArray(clients.value) ? clients.value : [],
        products: products.status === 'fulfilled' && Array.isArray(products.value) ? products.value : [],
      });
      setLoadError(results.some((result) => result.status === 'rejected'));
      setLoadedProfileKey(profileKey);
    });
    return () => { alive = false; };
  }, [profileForOwner, profileKey]);

  const summary = useMemo(() => summarizeOwnerBills(records.bills), [records.bills]);
  const businessName = String(activeProfile?.businessName || 'your business').trim();
  const nav = (id) => id === 'new' ? onNew?.() : onNavigate?.(id);

  return (
    <div className="owner-home">
      <PageHeader title="Owner home" subtitle="Your daily business, made simple." meta={businessName} />
      <section className="owner-hero" aria-labelledby="owner-greeting">
        <div className="owner-hero-glow owner-hero-glow-one" aria-hidden="true" />
        <div className="owner-hero-glow owner-hero-glow-two" aria-hidden="true" />
        <div className="owner-hero-copy">
          <span className="owner-eyebrow"><span className="owner-status-dot" /> YOUR BUSINESS AT A GLANCE</span>
          <h1 id="owner-greeting">Namaste, {businessName}</h1>
          <p>Bill, keep track of customers, and check your day from one calm, simple place.</p>
          <button type="button" className="owner-hero-cta" onClick={onNew}>
            <FilePlus2 size={18} /> Create your first bill <ArrowRight size={17} />
          </button>
          <span className="owner-privacy-note"><ShieldCheck size={14} /> Your business records stay in your workspace.</span>
        </div>
        <div className="owner-hero-art" aria-hidden="true">
          <div className="owner-orbit owner-orbit-back" />
          <div className="owner-orbit owner-orbit-front" />
          <div className="owner-art-card owner-art-card-main"><FileText size={23} /><span>Today’s work</span><strong>{loading ? '…' : `${summary.count} bills`}</strong></div>
          <div className="owner-art-card owner-art-card-float"><CheckCircle2 size={17} /><span>Easy to follow</span></div>
          <div className="owner-art-cube"><span /><span /><span /></div>
        </div>
      </section>

      <section className="owner-section" aria-labelledby="owner-overview-title">
        <div className="owner-section-heading">
          <div><span className="owner-kicker">A CLEAR VIEW</span><h2 id="owner-overview-title">Your business overview</h2></div>
          <span className="owner-live-label"><span /> Live from your saved records</span>
        </div>
        {loadError && <div className="owner-inline-alert" role="status">Some details could not load. You can still use the actions below; check your connection and refresh to try again.</div>}
        <div className="owner-stat-grid" aria-live="polite" aria-busy={loading}>
          <article className="owner-stat-card owner-stat-billed"><span className="owner-stat-icon"><BarChart3 size={18} /></span><span className="owner-stat-label">Total billed</span><strong>{loading ? 'Loading…' : moneySummary(summary.byCurrency, 'billed')}</strong><small>Sales invoices · by currency</small></article>
          <article className="owner-stat-card owner-stat-paid"><span className="owner-stat-icon"><Wallet size={18} /></span><span className="owner-stat-label">Received</span><strong>{loading ? 'Loading…' : moneySummary(summary.byCurrency, 'received')}</strong><small>Payments recorded on invoices</small></article>
          <article className="owner-stat-card owner-stat-due"><span className="owner-stat-icon"><ShoppingBag size={18} /></span><span className="owner-stat-label">Still to collect</span><strong>{loading ? 'Loading…' : moneySummary(summary.byCurrency, 'outstanding')}</strong><small>Open invoice balances</small></article>
          <article className="owner-stat-card owner-stat-records"><span className="owner-stat-icon"><Building2 size={18} /></span><span className="owner-stat-label">Your records</span><strong>{loading ? 'Loading…' : `${records.clients.length} customers · ${records.products.length} items`}</strong><small>Saved in this workspace</small></article>
        </div>
      </section>

      <section className="owner-section" aria-labelledby="owner-actions-title">
        <div className="owner-section-heading"><div><span className="owner-kicker">ONE STEP AT A TIME</span><h2 id="owner-actions-title">What would you like to do?</h2></div></div>
        <div className="owner-action-grid">
          {ACTIONS.map(({ id, title, description, icon: Icon, tone, action }) => (
            <button type="button" className={`owner-action-card owner-tone-${tone}`} key={id} onClick={() => nav(action)}>
              <span className="owner-action-icon">{createElement(Icon, { size: 21 })}</span><span className="owner-action-copy"><strong>{title}</strong><small>{description}</small></span><ArrowRight className="owner-action-arrow" size={18} />
            </button>
          ))}
        </div>
      </section>

      <div className="owner-bottom-grid">
        <section className="owner-panel" aria-labelledby="owner-recent-title">
          <div className="owner-panel-heading"><div><span className="owner-kicker">RECENT ACTIVITY</span><h2 id="owner-recent-title">Latest bills</h2></div><button type="button" className="owner-text-action" onClick={onOpenInvoiceList}>Open full invoice list <ArrowRight size={15} /></button></div>
          {loading ? <p className="owner-empty">Loading your bills…</p> : summary.recent.length ? (
            <div className="owner-recent-list">{summary.recent.map((bill, index) => {
              const id = bill.id || bill.invoiceNumber || `${bill.invoiceDate}-${index}`;
              const total = Number(bill.totalAmount ?? bill.data?.totals?.total ?? 0) || 0;
              return <button type="button" className="owner-recent-row" key={id} onClick={() => onEdit?.(bill)}>
                <span className="owner-recent-icon"><FileText size={17} /></span><span className="owner-recent-name"><strong>{bill.invoiceNumber || bill.id || 'Invoice'}</strong><small>{bill.clientName || bill.data?.client?.name || 'Customer'} · {bill.invoiceDate || 'Date not set'}</small></span><span className="owner-recent-total">{formatOwnerCurrency(total, bill.currency || 'INR')}<small>{bill.status || 'Saved'}</small></span><ArrowRight size={15} />
              </button>;
            })}</div>
          ) : <div className="owner-empty-state"><span><FileText size={20} /></span><div><strong>No bills yet</strong><p>Your first invoice is only a few steps away.</p></div><button type="button" className="owner-text-action" onClick={onNew}>Create a bill <ArrowRight size={15} /></button></div>}
        </section>
        <aside className="owner-help-card">
          <span className="owner-help-icon"><CircleHelp size={20} /></span><span className="owner-kicker">NEED A HAND?</span><h2>Keep it simple.</h2><p>Each task opens its own dedicated workspace. You can switch to the full professional workspace any time.</p><button type="button" onClick={() => onNavigate?.('newfeatures')}>Explore help &amp; tools <ArrowRight size={16} /></button>
        </aside>
      </div>
      <div className="owner-page-note"><Package size={15} /> Dedicated screens keep invoices, customers, products and sync tools organised separately.</div>
    </div>
  );
}

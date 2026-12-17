import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Smartphone,
  Activity,
  Cpu,
  Database,
  ShoppingBag,
  Sparkles,
  CalendarCheck2,
  Briefcase,
  SearchCheck,
  ShieldAlert,
  Brain,
  FileSpreadsheet,
  Warehouse,
  TrendingUp,
  LifeBuoy,
  HardDrive,
  Search,
  ChevronUp,
  ChevronDown,
  Wifi,
  Cloud,
} from 'lucide-react';
import PageHeader from './PageHeader';
import EnterpriseAiHub from './EnterpriseAiHub';
import CloudflareZeroCostHub from './CloudflareZeroCostHub';
import {
  getAllBills,
  getAllPurchases,
  getAllExpenses,
  getAllProducts,
  getProfile,
  DATA_SAVED_EVENT,
} from '../store';

import { NEW_FUNCTIONS_CATALOG } from './newFunctionsCatalog';

function useWorkspaceData(activeProfileProp = null) {
  const [bills, setBills] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [products, setProducts] = useState([]);
  const [ownerProfile, setOwnerProfile] = useState(activeProfileProp);

  const reload = useCallback(async () => {
    try {
      const [b, pur, exp, prod, prof] = await Promise.all([
        getAllBills(),
        getAllPurchases(),
        getAllExpenses(),
        getAllProducts(),
        activeProfileProp ? Promise.resolve(activeProfileProp) : getProfile(),
      ]);
      setBills(Array.isArray(b) ? b : []);
      setPurchases(Array.isArray(pur) ? pur : []);
      setExpenses(Array.isArray(exp) ? exp : []);
      setProducts(Array.isArray(prod) ? prod : []);
      if (prof) setOwnerProfile(prof);
    } catch { /* ignore transient read */ }
  }, [activeProfileProp]);

  useEffect(() => {
    const task = window.setTimeout(() => { void reload(); }, 0);
    const onSaved = () => reload();
    window.addEventListener(DATA_SAVED_EVENT, onSaved);
    return () => { window.clearTimeout(task); window.removeEventListener(DATA_SAVED_EVENT, onSaved); };
  }, [reload]);

  return { bills, purchases, expenses, products, ownerProfile, reload };
}

/**
 * Dedicated Top-Level View 1:
 * "5G WebRTC P2P Sync & Smart Connectivity Section" (`currentView === 'p2psync'`)
 */
export function P2pSyncDedicatedView({
  activeProfile = null,
  onOpenSettingsData,
  onOpenAllNewFunctions,
  onOpenHelpDesk,
}) {
  const { bills, purchases, expenses, products, ownerProfile, reload } =
    useWorkspaceData(activeProfile);
  const [syncTab, setSyncTab] = useState('p2p');

  const SYNC_TABS = [
    {
      id: 'p2p',
      label: '📡 5G WebRTC Mobile ↔ PC Sync',
      desc: 'Counter PC QR + 6-Digit PIN + Offline Queue',
      Icon: Smartphone,
    },
    {
      id: 'hardware',
      label: '⚖️ Weighing Scale & Silent POS',
      desc: 'WebSerial Scale + WebUSB Thermal Printer',
      Icon: Cpu,
    },
    {
      id: 'migrate',
      label: '📥 Tally XML & Vyapar Import',
      desc: '1-Click Party, HSN Stock & Voucher Import',
      Icon: Database,
    },
    {
      id: 'fifo',
      label: '🛍️ B2B Catalog & WhatsApp Sync',
      desc: 'Shareable Offline Catalog + FIFO Settlement',
      Icon: ShoppingBag,
    },
    {
      id: 'cloud0',
      label: '☁️ $0 Cloudflare + 24 Free AI',
      desc: 'Pages + Workers + D1 SQL + R2 + Groq/Gemini/OpenRouter',
      Icon: Cloud,
    },
  ];

  return (
    <div className="page-container">
      <PageHeader
        title="5G WebRTC P2P Sync & Smart Devices"
        subtitle="Connect 5G mobile staff phones to Counter PC, pair WebSerial weighing scales & thermal printers, or import Tally/Vyapar books"
        meta="Zero-Server · 6-Digit PIN"
        primary={
          onOpenAllNewFunctions ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenAllNewFunctions}
            >
              <Sparkles size={15} /> All New Functions Hub
            </button>
          ) : null
        }
      />

      {/* Dedicated Connectivity & Sync Section Selector */}
      <div
        className="glass-panel"
        style={{
          padding: '1rem',
          marginBottom: '1.15rem',
          borderLeft: '4px solid #2563eb',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <Wifi size={20} style={{ color: '#2563eb', flexShrink: 0 }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                Dedicated 5G Sync, Hardware &amp; Migration Center
              </h3>
              <p className="text-muted" style={{ margin: '0.15rem 0 0', fontSize: '0.8rem' }}>
                मोबाइल स्टाफ और काउंटर PC को 5G/हॉटस्पॉट पर जोड़ें, कांटा मशीन व थर्मल प्रिंटर चलाएँ, या पुराना डेटा इम्पोर्ट करें।
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {onOpenSettingsData && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenSettingsData}
              >
                <HardDrive size={14} /> PC Folder Mirror &amp; System Health
              </button>
            )}
            {onOpenHelpDesk && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenHelpDesk('HELP')}
              >
                <LifeBuoy size={14} /> Sync Troubleshooting (SOS)
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
            gap: '0.6rem',
          }}
        >
          {SYNC_TABS.map((t) => {
            const TabIcon = t.Icon;
            const active = syncTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSyncTab(t.id)}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.6rem',
                  padding: '0.7rem 0.8rem',
                  borderRadius: '10px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: active
                    ? '2px solid #2563eb'
                    : '1px solid var(--border-color, #cbd5e1)',
                  background: active
                    ? 'rgba(37, 99, 235, 0.10)'
                    : 'var(--bg-secondary, #f8fafc)',
                  color: 'var(--text-primary, #0f172a)',
                }}
              >
                <TabIcon
                  size={18}
                  style={{
                    color: active ? '#2563eb' : 'var(--text-secondary, #475569)',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.83rem' }}>{t.label}</div>
                  <div
                    style={{
                      fontSize: '0.73rem',
                      color: 'var(--text-secondary, #64748b)',
                      marginTop: '0.12rem',
                    }}
                  >
                    {t.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {syncTab === 'cloud0' ? (
        <CloudflareZeroCostHub
          bills={bills}
          purchases={purchases}
          expenses={expenses}
          products={products}
          ownerProfile={ownerProfile}
          onDataRestored={reload}
        />
      ) : (
        <EnterpriseAiHub
          bills={bills}
          purchases={purchases}
          expenses={expenses}
          products={products}
          ownerProfile={ownerProfile}
          activeSection={syncTab}
          onSectionChange={setSyncTab}
          hideTopPills
          onBillsUpdated={reload}
          onProductsUpdated={reload}
        />
      )}
    </div>
  );
}

/**
 * Dedicated Top-Level View 2:
 * "All New Functions Hub" (`currentView === 'newfeatures'`)
 * Organizes every new function into clear categorized cards + live interactive workspace below.
 */
export function AllNewFunctionsHubView({
  activeProfile = null,
  initialFunctionId = 'p2p',
  onOpenHelpDesk,
  onOpenSettingsData,
  onOpenDedicatedP2p,
}) {
  const { bills, purchases, expenses, products, ownerProfile, reload } =
    useWorkspaceData(activeProfile);
  const [selection, setSelection] = useState(() => {
    let value = initialFunctionId || 'p2p';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('fn');
      const fromSession = sessionStorage.getItem('gst_hubFn');
      const candidate = fromUrl || fromSession || initialFunctionId || 'p2p';
      if (fromSession) sessionStorage.removeItem('gst_hubFn');
      value = NEW_FUNCTIONS_CATALOG.some((c) => c.id === candidate && !c.id.startsWith('action:'))
        ? candidate
        : (initialFunctionId || 'p2p');
    } catch { /* use the supplied/default function */ }
    return { initialFunctionId, value };
  });
  const selectedFn = selection.initialFunctionId === initialFunctionId
    ? selection.value
    : (initialFunctionId || 'p2p');
  const setSelectedFn = useCallback((value) => setSelection({ initialFunctionId, value }), [initialFunctionId]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cardsExpanded, setCardsExpanded] = useState(true);


  useEffect(() => {
    const onHubOpen = (e) => {
      const fnId = e?.detail;
      if (!fnId) return;
      if (fnId === 'action:sos') {
        onOpenHelpDesk?.('REVIEW');
        return;
      }
      if (fnId === 'action:health') {
        onOpenSettingsData?.();
        return;
      }
      if (NEW_FUNCTIONS_CATALOG.some((c) => c.id === fnId)) {
        setCategoryFilter('ALL');
        setSearchQuery('');
        setSelectedFn(fnId);
        setTimeout(() => {
          document.getElementById('new-functions-live-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    };
    window.addEventListener('fgsb:hub-open', onHubOpen);
    return () => window.removeEventListener('fgsb:hub-open', onHubOpen);
  }, [onOpenHelpDesk, onOpenSettingsData, setSelectedFn]);

  const CATEGORIES = [
    { id: 'ALL', label: '🌟 सभी कार्ड (14 मॉड्यूल + 2 शॉर्टकट)' },
    { id: 'SYNC', label: '📡 5G Sync, Cloud, Hardware & Import (5)' },
    { id: 'CA_GST', label: '🏛️ CA Hub, Year-End & GST (4)' },
    { id: 'AI_ERP', label: '🧠 AI Munim, ITR & Godown ERP (5)' },
    { id: 'SUPPORT', label: '🛟 SOS Support & Backup Health (2)' },
  ];

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NEW_FUNCTIONS_CATALOG.filter((item) => {
      const catOk = categoryFilter === 'ALL' || item.category === categoryFilter;
      const queryOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q));
      return catOk && queryOk;
    });
  }, [categoryFilter, searchQuery]);

  const activeMeta =
    NEW_FUNCTIONS_CATALOG.find((x) => x.id === selectedFn) || NEW_FUNCTIONS_CATALOG[0];

  const handleSelectCard = (card) => {
    if (card.id === 'action:sos') {
      if (typeof onOpenHelpDesk === 'function') onOpenHelpDesk('REVIEW');
      return;
    }
    if (card.id === 'action:health') {
      if (typeof onOpenSettingsData === 'function') onOpenSettingsData();
      return;
    }
    setSelectedFn(card.id);
    const workspaceEl = document.getElementById('new-functions-live-workspace');
    if (workspaceEl && window.innerWidth < 900) {
      workspaceEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="page-container functions-hub-page">
      <PageHeader
        title="All New Functions Hub"
        subtitle="14 interactive modules plus 2 shortcuts for SOS Support and Backup Health"
        meta="14 Modules · 2 Shortcuts"
        primary={
          onOpenDedicatedP2p ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenDedicatedP2p}
            >
              <Smartphone size={15} /> Dedicated 5G Sync Screen
            </button>
          ) : null
        }
      />

      {/* Categorized Launchpad Header & Cards */}
      <div className="glass-panel function-directory" style={{ padding: '1.05rem', marginBottom: '1.2rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: cardsExpanded ? '0.85rem' : 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={20} style={{ color: '#4f46e5', flexShrink: 0 }} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                सभी नए फ़ंक्शन एक ही जगह (All New Functions Directory)
              </h3>
              <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                सक्रिय मॉड्यूल: <strong>{activeMeta.title}</strong> — किसी भी कार्ड पर क्लिक करके तुरंत नीचे इस्तेमाल करें
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            {cardsExpanded && (
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: '9px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    opacity: 0.6,
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="फ़ंक्शन खोजें (5G, 2B, Rollover, ITR)…"
                  aria-label="Search all new functions"
                  style={{
                    padding: '0.36rem 0.65rem 0.36rem 28px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #cbd5e1)',
                    background: 'var(--bg-secondary, #f8fafc)',
                    color: 'var(--text-primary, #0f172a)',
                    fontSize: '0.79rem',
                    width: '230px',
                  }}
                />
              </div>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCardsExpanded((v) => !v)}
            >
              {cardsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}{' '}
              {cardsExpanded ? 'कार्ड ग्रिड छोटा करें' : 'सभी 16 कार्ड दिखाएँ'}
            </button>
          </div>
        </div>

        {cardsExpanded && (
          <>
            {/* Category Filter Pills */}
            <div
              style={{
                display: 'flex',
                gap: '0.4rem',
                flexWrap: 'wrap',
                marginBottom: '0.85rem',
              }}
            >
              {CATEGORIES.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    aria-pressed={active}
                    style={{ fontSize: '0.76rem' }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Cards Grid */}
            <div className="function-card-grid" aria-label="Function workspaces">
              {filteredCards.map((card) => {
                const CardIcon = card.icon;
                const isSelected = selectedFn === card.id;
                const isShortcut = card.id.startsWith('action:');
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`function-card${isSelected ? ' is-active' : ''}${isShortcut ? ' is-shortcut' : ''}`}
                    style={{ '--function-accent': card.accent }}
                    onClick={() => handleSelectCard(card)}
                    aria-pressed={isShortcut ? undefined : isSelected}
                    data-function-id={card.id}
                  >
                    <span className="function-card-topline">
                      <span className="function-card-icon"><CardIcon size={18} aria-hidden="true" /></span>
                      <span className="function-card-badge">{isSelected ? '✓ Workspace open' : card.badge}</span>
                    </span>
                    <span className="function-card-title">{card.title}</span>
                    <span className="function-card-description">{card.subtitle}</span>
                    <span className="function-card-open">{isShortcut ? 'Open shortcut' : isSelected ? 'Currently open' : 'Open workspace'} <span aria-hidden="true">↗</span></span>
                  </button>
                );
              })}
              {filteredCards.length === 0 && (
                <div className="function-search-empty" role="status">No functions match “{searchQuery}”. Try another search or category.</div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Live Interactive Module Workspace */}
      <div id="new-functions-live-workspace">
        {selectedFn === 'cloud0' ? (
          <CloudflareZeroCostHub
            bills={bills}
            purchases={purchases}
            expenses={expenses}
            products={products}
            ownerProfile={ownerProfile}
            onDataRestored={reload}
          />
        ) : (
          <EnterpriseAiHub
            bills={bills}
            purchases={purchases}
            expenses={expenses}
            products={products}
            ownerProfile={ownerProfile}
            activeSection={selectedFn}
            onSectionChange={setSelectedFn}
            hideTopPills
            onBillsUpdated={reload}
            onProductsUpdated={reload}
          />
        )}
      </div>
    </div>
  );
}

export default AllNewFunctionsHubView;

import { BookOpen, Users, Calculator, ShieldCheck } from 'lucide-react';

/**
 * 4-Pillar Segmented Reports & CA Desk Workspace Header (v5.4.0).
 * Replaces 12 crowded flat buttons with 4 organized commercial report pillars:
 * 1. Financial Statements (P&L, Trial Balance & JV, Balance Sheet)
 * 2. Party, Stock & Aging (Outstanding Aging, Party Ledger, Client/Product Analytics, Stock, Cost Centres)
 * 3. Income Tax, 2B & GST Shield (GSTR-2B Action Sheet, ITR-3/4 & 26Q, Sec 43B(h) Munim, Notice Shield, TDS/TCS)
 * 4. CA Audit & Year-End (SHA-256 Audit Chain, CA Multi-Client .bharatca Hub, 31-Mar Year-End Rollover, Godown/BOM)
 */
import { REPORT_PILLARS } from './reportsWorkspaceData';


export default function ReportsWorkspace({
  activePillar = 'FINANCIAL',
  activeSubTab = 'pl',
  costCentresEnabled = false,
  helpSlot = null,
  onSelectPillar,
  onSelectSubTab,
}) {
  const currentPillar =
    REPORT_PILLARS.find((p) => p.id === activePillar) || REPORT_PILLARS[0];

  const visibleSubTabs = currentPillar.tabs.filter(
    (t) => !t.requiresCostCentre || costCentresEnabled
  );

  return (
    <div
      className="pro-card"
      style={{
        padding: '14px 16px',
        marginBottom: '18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Top Row: 4 Segmented Pillars + Contextual Subtitle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div className="segmented-tabs" role="tablist" aria-label="Report categories">
          {REPORT_PILLARS.map((pillar) => {
            const PillarIcon = pillar.Icon;
            const isActive = currentPillar.id === pillar.id;
            return (
              <button
                key={pillar.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectPillar?.(pillar.id, pillar.tabs[0].id)}
                className={`segmented-tab${isActive ? ' active' : ''}`}
              >
                <PillarIcon size={15} /> {pillar.label}
              </button>
            );
          })}
        </div>

        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
          Select a category &amp; report below
        </span>
      </div>

      {/* Second Row: Clean Contextual Sub-Tabs for the Selected Pillar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          flexWrap: 'wrap',
          paddingTop: '10px',
          borderTop: '1px solid var(--border-subtle, #e2e8f0)',
        }}
      >
        {visibleSubTabs.map((sub) => {
          const active = activeSubTab === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSelectSubTab?.(sub.id)}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontWeight: active ? 700 : 600 }}
            >
              {sub.label}
            </button>
          );
        })}
        {helpSlot && <div style={{ marginLeft: 'auto' }}>{helpSlot}</div>}
      </div>
    </div>
  );
}

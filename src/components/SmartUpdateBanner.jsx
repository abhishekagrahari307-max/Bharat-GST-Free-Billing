import { useState, useEffect } from 'react';
import { Download, Clock, Sparkles, ShieldCheck } from 'lucide-react';
import {
  SMART_UPDATE_EVENT,
  SNOOZE_DURATION_OPTIONS,
  getUpdateSnoozeMinutes,
  setUpdateSnoozeMinutes,
} from '../utils/smartUpdateManager';

export default function SmartUpdateBanner({
  visible = false,
  latestVersion = '',
  updating = false,
  autoUpdateCountdown = null,
  onUpdateNow,
  onRemindLater,
  onOpenDetails,
}) {
  const [selectedMins, setSelectedMins] = useState(getUpdateSnoozeMinutes);

  useEffect(() => {
    const sync = () => setSelectedMins(getUpdateSnoozeMinutes());
    window.addEventListener(SMART_UPDATE_EVENT, sync);
    return () => window.removeEventListener(SMART_UPDATE_EVENT, sync);
  }, []);

  if (!visible && autoUpdateCountdown === null) return null;

  const verLabel = latestVersion && latestVersion !== 'sw-ready' ? `v${latestVersion}` : 'Latest Build';

  if (autoUpdateCountdown !== null) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="no-print"
        style={{
          margin: '0.55rem 1rem 0',
          padding: '0.65rem 0.95rem',
          borderRadius: '11px',
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(37, 99, 235, 0.12))',
          border: '1px solid rgba(16, 185, 129, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <Clock size={17} style={{ color: '#059669', flexShrink: 0 }} />
          <span style={{ fontSize: '0.83rem', fontWeight: 700 }}>
            Scheduled Auto-Update ({verLabel}) starting in {autoUpdateCountdown}s…
          </span>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            Your invoices &amp; settings stay 100% untouched.
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onRemindLater?.(30)}
          >
            <Clock size={13} /> Remind Me Later (+30m)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={updating}
            onClick={onUpdateNow}
          >
            <Download size={13} /> {updating ? 'Updating…' : 'Update Now'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="App update available"
      className="no-print"
      style={{
        margin: '0.55rem 1rem 0',
        padding: '0.65rem 0.95rem',
        borderRadius: '11px',
        background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.10), rgba(79, 70, 229, 0.09))',
        border: '1px solid rgba(59, 130, 246, 0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.65rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
        <Sparkles size={17} style={{ color: 'var(--primary)', flexShrink: 0 }} />
        <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
          Update Available ({verLabel})
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          <ShieldCheck size={13} style={{ color: '#16a34a' }} /> Data 100% safe · Auto-updates later when idle
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.42rem', flexWrap: 'wrap' }}>
        <select
          aria-label="Remind me later delay"
          value={selectedMins}
          onChange={(e) => {
            const m = setUpdateSnoozeMinutes(Number(e.target.value));
            setSelectedMins(m);
          }}
          className="form-input"
          style={{ width: 'auto', padding: '0.25rem 0.45rem', fontSize: '0.75rem', height: 'auto' }}
        >
          {SNOOZE_DURATION_OPTIONS.map((opt) => (
            <option key={opt.mins} value={opt.mins}>{opt.label}</option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onRemindLater?.(selectedMins)}
          title="Hide for now and automatically update later when your screen is idle"
        >
          <Clock size={13} /> Remind Me Later
        </button>

        {onOpenDetails && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenDetails}
          >
            What&apos;s New
          </button>
        )}

        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={updating}
          onClick={onUpdateNow}
        >
          <Download size={13} /> {updating ? 'Updating…' : 'Update Now'}
        </button>
      </div>
    </div>
  );
}

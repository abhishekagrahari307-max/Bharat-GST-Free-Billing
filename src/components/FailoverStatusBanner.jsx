import { useEffect, useState, useCallback } from 'react';
import {
  GITHUB_MIRROR_URL,
  buildGitHubFailoverUrl,
  evaluateClientFailover,
  isGitHubMirrorHostname,
  isVercelHostname,
  probeGitHubMirrorReachable,
  shouldBypassFailover,
} from '../utils/vercelFailover.js';
import { getAllBills, exportAllData } from '../store.js';

/**
 * Runtime Vercel -> GitHub Pages Failover Guardian & Mirror Arrival Notice:
 *  - On `*.vercel.app`: periodically checks `/api/cloud/health` (every 45s while
 *    tab is visible & online) and listens for high-load / 5xx signals.
 *    * Clean visitor (0 local bills, no active invoice draft) -> auto-redirects
 *      immediately to `https://abhishekagrahari307-max.github.io/Bharat-GST-Free-Billing/`!
 *    * Active merchant (has local IndexedDB bills or open draft) -> keeps local
 *      billing 100% safe and displays a 1-click Backup + Switch to GitHub Mirror bar.
 *  - On `abhishekagrahari307-max.github.io` with `?failover_from=vercel`: shows
 *    a reassuring green confirmation banner and cleans the URL query params.
 */
export default function FailoverStatusBanner() {
  const [arrivedFromFailover, setArrivedFromFailover] = useState(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('failover_from') === 'vercel'
      ? (params.get('failover_reason') || 'high-traffic')
      : null;
  });
  const [vercelOverloadReason, setVercelOverloadReason] = useState(null);
  const [exporting, setExporting] = useState(false);

  // 1. Clean one-shot failover query params from URL bar on GitHub Mirror arrival
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('failover_from') === 'vercel') {
      params.delete('failover_from');
      params.delete('failover_reason');
      const qs = params.toString();
      const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
      try {
        window.history.replaceState({}, '', cleanUrl);
      } catch { /* ignore */ }
    }
  }, []);

  // 2. Runtime Vercel Health & Overload Watchdog (runs only on *.vercel.app)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const host = window.location.hostname || '';
    if (!isVercelHostname(host) || isGitHubMirrorHostname(host)) return undefined;
    if (shouldBypassFailover(window.location.search)) return undefined;

    let cancelled = false;
    let consecutiveFailures = 0;

    async function checkHasLocalData() {
      try {
        if (sessionStorage.getItem('gst_invoiceDraft')) return true;
        const bills = await getAllBills();
        const hasBills = Array.isArray(bills) && bills.length > 0;
        try {
          localStorage.setItem('fgsb_has_local_bills', hasBills ? '1' : '0');
        } catch { /* ignore */ }
        return hasBills;
      } catch {
        return false;
      }
    }

    async function inspectVercelHealth() {
      if (cancelled || !navigator.onLine) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

      let status = 200;
      let failoverHeader = '';

      try {
        const res = await fetch(`/api/cloud/health?t=${Date.now()}`, { cache: 'no-store' });
        status = res.status;
        failoverHeader = res.headers?.get?.('x-bharat-failover') || '';
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.failover?.overloaded) failoverHeader = 'github-pages';
          consecutiveFailures = 0;
        } else if (status === 429 || status >= 500) {
          consecutiveFailures += 1;
        }
      } catch {
        status = 503;
        consecutiveFailures += 1;
      }

      if (cancelled) return;
      if (!failoverHeader && consecutiveFailures < 2) {
        setVercelOverloadReason(null);
        return;
      }

      const [githubReachable, hasLocalData] = await Promise.all([
        probeGitHubMirrorReachable(),
        checkHasLocalData(),
      ]);
      if (cancelled) return;

      const decision = evaluateClientFailover({
        hostname: host,
        search: window.location.search,
        status,
        failoverHeader,
        consecutiveFailures,
        failureThreshold: 2,
        hasLocalData,
        githubReachable,
      });

      if (decision.action === 'redirect') {
        const target = buildGitHubFailoverUrl(window.location.href, { reason: decision.reason });
        window.location.replace(target);
      } else if (decision.action === 'banner') {
        setVercelOverloadReason(decision.reason);
      }
    }

    const initialTimer = setTimeout(inspectVercelHealth, 2500);
    const interval = setInterval(inspectVercelHealth, 45_000);
    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  const handleBackupAndSwitch = useCallback(async () => {
    setExporting(true);
    try {
      const jsonStr = await exportAllData();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `bharat-gst-backup-before-switch-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
    } catch { /* ignore */ }
    setExporting(false);
    const target = buildGitHubFailoverUrl(window.location.href, {
      reason: vercelOverloadReason || 'manual-mirror-switch',
    });
    window.location.assign(target);
  }, [vercelOverloadReason]);

  if (arrivedFromFailover) {
    return (
      <div
        role="status"
        style={{
          margin: '0.6rem 1rem 0',
          padding: '0.65rem 0.9rem',
          borderRadius: '10px',
          background: 'rgba(16, 185, 129, 0.12)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          fontSize: '0.8rem',
          lineHeight: 1.45,
        }}
      >
        <div>
          <strong style={{ color: '#059669' }}>⚡ High-Availability GitHub Mirror Active:</strong>{' '}
          Vercel server par high traffic ya error ({arrivedFromFailover}) detect hone par aapko automatically{' '}
          <strong>GitHub Live Server</strong> par shift kar diya gaya hai — 100% GST Billing bina ruke chalu hai.
        </div>
        <button
          type="button"
          className="btn-secondary"
          style={{ padding: '0.25rem 0.6rem', fontSize: '0.74rem', whiteSpace: 'nowrap' }}
          onClick={() => setArrivedFromFailover(null)}
        >
          OK
        </button>
      </div>
    );
  }

  if (vercelOverloadReason) {
    return (
      <div
        role="alert"
        style={{
          margin: '0.6rem 1rem 0',
          padding: '0.7rem 0.95rem',
          borderRadius: '10px',
          background: 'rgba(245, 158, 11, 0.14)',
          border: '1px solid rgba(245, 158, 11, 0.42)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          fontSize: '0.8rem',
          lineHeight: 1.45,
        }}
      >
        <div>
          <strong style={{ color: '#d97706' }}>⚠️ Vercel Server High Load Detected:</strong>{' '}
          Aapke device par saved bills surakshit hain (Offline Billing 100% kaam kar rahi hai). Chahein toh 1-click backup lekar{' '}
          <strong>GitHub Mirror Server</strong> par switch karein:
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '0.32rem 0.75rem', fontSize: '0.75rem' }}
            disabled={exporting}
            onClick={handleBackupAndSwitch}
          >
            {exporting ? 'Saving Backup…' : '💾 Backup & Switch to GitHub'}
          </button>
          <a
            href={GITHUB_MIRROR_URL}
            className="btn-secondary"
            style={{ padding: '0.32rem 0.65rem', fontSize: '0.75rem', textDecoration: 'none' }}
          >
            Open GitHub Mirror
          </a>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '0.32rem 0.55rem', fontSize: '0.74rem' }}
            onClick={() => setVercelOverloadReason(null)}
          >
            Continue Offline Here
          </button>
        </div>
      </div>
    );
  }

  return null;
}

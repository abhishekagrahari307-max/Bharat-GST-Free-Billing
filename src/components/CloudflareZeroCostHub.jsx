import { useState, useMemo } from 'react';
import { getAiDailyQuotaStatus } from '../utils/networkAndQuotaGuard';
import {
  Cloud,
  Sparkles,
  Database,
  HardDrive,
  Copy,
  CheckCircle2,
  RefreshCw,
  Upload,
  Download,
  ExternalLink,
  Send,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { exportAllData, importData } from '../store';
import {
  FREE_AI_PROVIDERS,
  FREE_AI_MODELS,
  getModelsByProvider,
  readFreeAiSettings,
  saveFreeAiSettings,
  askAiCaMunim,
} from '../utils/freeAiModels';
import {
  CLOUDFLARE_FREE_STACK_LAYERS,
  readCloudflareSyncConfig,
  saveCloudflareSyncConfig,
  checkCloudflareStackHealth,
  initCloudflareD1Schema,
  pushWorkspaceToD1,
  pullWorkspaceFromD1,
  uploadBackupToR2,
  listR2Backups,
  estimateCloudflareFreeTierUsage,
} from '../utils/cloudflareSyncClient';
import { toast } from './toastApi';

const SAMPLE_AI_PROMPTS = [
  'Mera turnover ₹2.4 Crore hai aur 97% digital bank se aata hai — kya Sec 44AD (6%/8%) milega?',
  'Agar ek supplier ko ek din mein ₹15,000 cash payment kiya to ITR mein Sec 40A(3) ka kya asar hoga?',
  'Basmati Rice 25Kg branded pack aur Wheat par GST HSN aur rate kya lagta hai?',
  'MSME Udyam supplier ka payment 45 din se upar pending ho to Sec 43B(h) kaise kaam karta hai?',
];

export default function CloudflareZeroCostHub({
  bills = [],
  purchases = [],
  expenses = [],
  products = [],
  ownerProfile = null,
  onDataRestored,
}) {
  const [cfCfg, setCfCfg] = useState(() => readCloudflareSyncConfig());
  const [aiCfg, setAiCfg] = useState(() => readFreeAiSettings());
  const [health, setHealth] = useState(null);
  const [r2Objects, setR2Objects] = useState([]);
  const [busyAction, setBusyAction] = useState('');

  // Quota estimator state
  const [dailyReqs, setDailyReqs] = useState(2500);
  const [dailyWrites, setDailyWrites] = useState(1200);
  const [r2Gb, setR2Gb] = useState(1.5);
  const [dailyAiCalls, setDailyAiCalls] = useState(60);

  // AI Playground state
  const [question, setQuestion] = useState(SAMPLE_AI_PROMPTS[0]);
  const [aiReply, setAiReply] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiQuota, setAiQuota] = useState(() => getAiDailyQuotaStatus());

  const providerModels = useMemo(
    () => getModelsByProvider(aiCfg.provider),
    [aiCfg.provider]
  );
  const activeProviderMeta = useMemo(
    () => FREE_AI_PROVIDERS.find((p) => p.id === aiCfg.provider) || FREE_AI_PROVIDERS[0],
    [aiCfg.provider]
  );
  const quotaEstimate = useMemo(
    () =>
      estimateCloudflareFreeTierUsage({
        dailyApiRequests: dailyReqs,
        dailyD1Reads: dailyReqs * 8,
        dailyD1Writes: dailyWrites,
        d1StorageMb: Math.max(25, Math.round(bills.length * 0.05)),
        r2StorageGb: r2Gb,
        dailyWorkersAiPrompts: dailyAiCalls,
      }),
    [dailyReqs, dailyWrites, r2Gb, dailyAiCalls, bills.length]
  );

  const updateCfCfg = (patch) => {
    setCfCfg((prev) => saveCloudflareSyncConfig({ ...prev, ...patch }));
  };

  const updateAiCfg = (patch) => {
    setAiCfg((prev) => {
      const merged = {
        ...prev,
        ...patch,
        apiKeys: { ...prev.apiKeys, ...(patch.apiKeys || {}) },
      };
      // Ensure model belongs to provider when switching provider
      if (patch.provider && patch.provider !== prev.provider) {
        const firstForProv = getModelsByProvider(patch.provider)[0];
        if (firstForProv) merged.model = firstForProv.id;
      }
      return saveFreeAiSettings(merged);
    });
  };

  const copyCommand = async (cmd) => {
    try {
      await navigator.clipboard.writeText(cmd);
      toast('Command copied to clipboard!', 'success');
    } catch {
      toast(cmd, 'info');
    }
  };

  const handleCheckHealth = async () => {
    try {
      setBusyAction('health');
      const res = await checkCloudflareStackHealth(cfCfg);
      setHealth(res);
      toast('Cloudflare Edge Worker is online!', 'success');
    } catch (err) {
      setHealth({ ok: false, error: err.message });
      toast(err.message || 'Could not reach Cloudflare Worker', 'warning');
    } finally {
      setBusyAction('');
    }
  };

  const handleInitD1 = async () => {
    try {
      setBusyAction('init-d1');
      const res = await initCloudflareD1Schema(cfCfg);
      toast(`D1 tables initialized (${res.tables?.length || 5} tables ready)!`, 'success');
    } catch (err) {
      toast(err.message || 'Could not initialize D1 tables', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handlePushD1 = async () => {
    try {
      setBusyAction('push-d1');
      const snapshot = await exportAllData();
      const res = await pushWorkspaceToD1(snapshot, cfCfg);
      updateCfCfg({ lastSyncedAt: res.updatedAt, lastSha256: res.sha256 });
      toast(`Synced ${res.invoiceCount} invoices & ${res.productCount} items to Cloudflare D1!`, 'success');
    } catch (err) {
      toast(err.message || 'Cloudflare D1 push failed', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handlePullD1 = async () => {
    try {
      setBusyAction('pull-d1');
      const res = await pullWorkspaceFromD1(cfCfg);
      if (!res.found || !res.snapshot) {
        toast(`No D1 snapshot found yet for tenant "${cfCfg.tenantId}". Push first!`, 'info');
        return;
      }
      await importData(res.snapshot);
      updateCfCfg({ lastSyncedAt: res.updatedAt, lastSha256: res.sha256 });
      onDataRestored?.();
      toast(`Restored ${res.invoiceCount} invoices from Cloudflare D1!`, 'success');
    } catch (err) {
      toast(err.message || 'Cloudflare D1 pull failed', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadR2 = async () => {
    try {
      setBusyAction('r2-up');
      const snapshot = await exportAllData();
      const fname = `BharatGST-${new Date().toISOString().slice(0, 10)}.json`;
      await uploadBackupToR2(fname, JSON.stringify(snapshot), cfCfg);
      const list = await listR2Backups(cfCfg).catch(() => []);
      setR2Objects(list);
      toast(`Uploaded ${fname} to Cloudflare R2 ($0 egress)!`, 'success');
    } catch (err) {
      toast(err.message || 'Cloudflare R2 upload failed', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleAskAi = async () => {
    if (!question.trim()) return;
    try {
      setAiBusy(true);
      const totalSales = bills.reduce((s, b) => s + (Number(b?.total ?? b?.totalAmount ?? 0) || 0), 0);
      const res = await askAiCaMunim(question, {
        settings: aiCfg,
        summaryContext: {
          businessName: ownerProfile?.businessName || 'Firm',
          gstin: ownerProfile?.gstin || '',
          invoiceCount: bills.length,
          purchaseCount: purchases.length,
          expenseCount: expenses.length,
          productCount: products.length,
          approxGrossSalesInr: Math.round(totalSales),
        },
      });
      setAiReply(res);
    } catch (err) {
      toast(err.message || 'Free AI request failed', 'error');
    } finally {
      setAiQuota(getAiDailyQuotaStatus());
      setAiBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* 1. $0/Month Full-Stack Cloudflare Blueprint */}
      <div className="glass-panel" style={{ padding: '1.25rem', borderLeft: '4px solid #f97316' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.08rem' }}>
              <Cloud size={20} style={{ color: '#f97316' }} /> Run Full-Stack Bharat GST on Cloudflare for $0/Month
            </h3>
            <p className="text-muted" style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>
              GitHub + Cloudflare Pages + Workers + D1 SQL + R2 Storage + Cloudflare DNS — pre-wired via <code>wrangler.toml</code> &amp; <code>cloudflare/worker.js</code>.
            </p>
          </div>
          <span
            style={{
              padding: '0.35rem 0.8rem',
              borderRadius: 999,
              fontSize: '0.78rem',
              fontWeight: 700,
              background: 'rgba(16,185,129,0.14)',
              color: '#059669',
            }}
          >
            ✓ Est. Monthly Cost: ${quotaEstimate.estimatedMonthlyCostUsd}.00 / mo
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(275px, 100%), 1fr))', gap: '0.75rem' }}>
          {CLOUDFLARE_FREE_STACK_LAYERS.map((layer) => (
            <div
              key={layer.id}
              style={{
                padding: '0.85rem',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-secondary)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.45rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.86rem' }}>{layer.name}</strong>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#059669' }}>{layer.monthlyCost}</span>
                </div>
                <p style={{ margin: '0.25rem 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{layer.role}</p>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>Free limit: {layer.freeLimit}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', marginTop: '0.25rem', paddingTop: '0.4rem', borderTop: '1px dashed var(--border)' }}>
                <code style={{ fontSize: '0.69rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {layer.command}
                </code>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.7rem', flexShrink: 0 }}
                  onClick={() => copyCommand(layer.command)}
                  title="Copy CLI command"
                >
                  <Copy size={12} /> Copy
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Free-Tier Usage Estimator Strip */}
        <div style={{ marginTop: '1rem', padding: '0.85rem', borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            Free-Tier Capacity Calculator (Best for MVPs, Student Projects, Shops &amp; Small Businesses)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem', fontSize: '0.76rem' }}>
            <label>
              Daily Worker API Calls ({quotaEstimate.metrics.workerPct}% of 100K)
              <input type="number" min="0" className="form-input" value={dailyReqs} onChange={(e) => setDailyReqs(Number(e.target.value) || 0)} />
            </label>
            <label>
              Daily D1 Row Writes ({quotaEstimate.metrics.d1WritePct}% of 100K)
              <input type="number" min="0" className="form-input" value={dailyWrites} onChange={(e) => setDailyWrites(Number(e.target.value) || 0)} />
            </label>
            <label>
              R2 Storage GB ({quotaEstimate.metrics.r2StoragePct}% of 10 GB)
              <input type="number" min="0" step="0.5" className="form-input" value={r2Gb} onChange={(e) => setR2Gb(Number(e.target.value) || 0)} />
            </label>
            <label>
              Daily Workers AI Prompts ({quotaEstimate.metrics.workersAiPct}% of 10K neurons)
              <input type="number" min="0" className="form-input" value={dailyAiCalls} onChange={(e) => setDailyAiCalls(Number(e.target.value) || 0)} />
            </label>
          </div>
          {!quotaEstimate.staysWithinFreeTier && (
            <div style={{ marginTop: '0.5rem', color: '#d97706', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={14} /> Heavy production traffic exceeds one or more free daily caps — Workers Paid starts at $5/month.
            </div>
          )}
        </div>
      </div>

      {/* 2. Live Cloudflare D1 SQL Sync & R2 Backup Console */}
      <div className="glass-panel" style={{ padding: '1.25rem' }}>
        <h3 style={{ margin: '0 0 0.3rem', display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.02rem' }}>
          <Database size={18} style={{ color: '#2563eb' }} /> Cloudflare D1 SQL Sync &amp; R2 Zero-Egress Backup
        </h3>
        <p className="text-muted" style={{ margin: '0 0 0.85rem', fontSize: '0.8rem' }}>
          Deploy <code>npx wrangler deploy</code>, then enter your Worker URL below (leave blank if already hosted on Cloudflare Pages/Workers).
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <label className="form-label">Cloudflare Worker / Pages URL</label>
            <input
              type="url"
              className="form-input"
              placeholder="https://bharat-gst.yourname.workers.dev"
              value={cfCfg.endpointUrl}
              onChange={(e) => updateCfCfg({ endpointUrl: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label">Tenant / Firm Slug (Protected Partition)</label>
            <input
              type="text"
              className="form-input"
              placeholder="firm-9a4e1c82b07f"
              value={cfCfg.tenantId}
              onChange={(e) => updateCfCfg({ tenantId: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label">Tenant Ownership Secret (`X-Tenant-Secret`)</label>
            <input
              type="password"
              className="form-input"
              placeholder="Auto-generated 256-bit firm lock"
              value={cfCfg.tenantSecret || ''}
              onChange={(e) => updateCfCfg({ tenantSecret: e.target.value })}
            />
          </div>
          <div>
            <label className="form-label">Bearer Token (Optional `SYNC_BEARER_TOKEN`)</label>
            <input
              type="password"
              className="form-input"
              placeholder="Optional master token"
              value={cfCfg.bearerToken}
              onChange={(e) => updateCfCfg({ bearerToken: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center' }}>
          <button type="button" className="btn btn-secondary" onClick={handleCheckHealth} disabled={!!busyAction}>
            <RefreshCw size={14} /> {busyAction === 'health' ? 'Checking…' : 'Check Edge Health'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleInitD1} disabled={!!busyAction}>
            <Database size={14} /> {busyAction === 'init-d1' ? 'Creating Tables…' : '1-Click Init D1 Tables'}
          </button>
          <button type="button" className="btn btn-primary" onClick={handlePushD1} disabled={!!busyAction}>
            <Upload size={14} /> {busyAction === 'push-d1' ? 'Syncing…' : 'Push Books → Cloudflare D1'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handlePullD1} disabled={!!busyAction}>
            <Download size={14} /> {busyAction === 'pull-d1' ? 'Pulling…' : 'Pull Books ← Cloudflare D1'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleUploadR2} disabled={!!busyAction}>
            <HardDrive size={14} /> {busyAction === 'r2-up' ? 'Uploading…' : 'Upload Backup → Cloudflare R2'}
          </button>
          {cfCfg.lastSyncedAt && (
            <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
              <CheckCircle2 size={13} style={{ verticalAlign: '-2px' }} /> Last D1 Sync: {new Date(cfCfg.lastSyncedAt).toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {health && (
          <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.85rem', borderRadius: 8, background: health.ok ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.12)', fontSize: '0.78rem' }}>
            {health.ok ? (
              <span>
                <strong>✓ {health.service} (v{health.version}):</strong>{' '}
                D1: <b>{health.bindings?.d1Database ? 'Bound' : 'Not Bound'}</b> ·{' '}
                R2: <b>{health.bindings?.r2Storage ? 'Bound' : 'Not Bound'}</b> ·{' '}
                Workers AI: <b>{health.bindings?.workersAi ? 'Bound' : 'Not Bound'}</b>
              </span>
            ) : (
              <span style={{ color: '#b45309' }}>⚠ {health.error}</span>
            )}
          </div>
        )}

        {r2Objects.length > 0 && (
          <div style={{ marginTop: '0.75rem', fontSize: '0.76rem' }}>
            <strong>Recent Cloudflare R2 Backups ({r2Objects.length}):</strong>{' '}
            {r2Objects.slice(0, 5).map((o) => o.key).join(', ')}
          </div>
        )}
      </div>

      {/* 3. 24+ Free AI Models Hub (Groq, Gemini, Gemma 4, Cloudflare AI, OpenRouter :free) */}
      <div className="glass-panel" style={{ padding: '1.25rem', borderLeft: '4px solid #7c3aed' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem' }}>
              <Sparkles size={19} style={{ color: '#7c3aed' }} /> {FREE_AI_MODELS.length} Free-Tier AI Models Router &amp; Live AI CA Munim
            </h3>
            <p className="text-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.8rem' }}>
              Tap into Google Gemini (3.8 / 3.6 / 3.5 / 3.1 / 2.5 Flash-Lite), Gemma 4 (31B &amp; 26B A4B), Llama 4 Scout, Llama 3.3 70B, GPT-OSS (120B &amp; 20B), DeepSeek R1, Mistral Small 3.1, Qwen 3.8/3/2.5, NVIDIA Nemotron 3, GLM 4.7 Flash &amp; QwQ 32B.
            </p>
          </div>
          <a
            href={activeProviderMeta.signupUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
            style={{ fontSize: '0.76rem', padding: '0.3rem 0.65rem' }}
          >
            <ExternalLink size={13} /> Get Free {activeProviderMeta.id.toUpperCase()} Key
          </a>
        </div>

        {/* Provider Selector Pills */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.55rem', marginBottom: '0.85rem' }}>
          {FREE_AI_PROVIDERS.map((p) => {
            const active = aiCfg.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => updateAiCfg({ provider: p.id })}
                style={{
                  textAlign: 'left',
                  padding: '0.65rem 0.8rem',
                  borderRadius: 10,
                  cursor: 'pointer',
                  border: active ? '2px solid #7c3aed' : '1px solid var(--border)',
                  background: active ? 'rgba(124,58,237,0.09)' : 'var(--bg-secondary)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.83rem', color: 'var(--text-primary)' }}>{p.name}</div>
                <div style={{ fontSize: '0.7rem', color: '#7c3aed', fontWeight: 600, marginTop: 2 }}>{p.badge}</div>
              </button>
            );
          })}
        </div>

        {/* Model + API Key Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem', marginBottom: '0.85rem' }}>
          <div>
            <label className="form-label">Select Free Model ({providerModels.length} in {activeProviderMeta.name})</label>
            <select
              className="form-input"
              value={aiCfg.model}
              onChange={(e) => updateAiCfg({ model: e.target.value })}
            >
              {providerModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.contextWindow}) — {m.bestFor}
                </option>
              ))}
            </select>
          </div>

          {activeProviderMeta.requiresApiKey ? (
            <div>
              <label className="form-label">
                {activeProviderMeta.name} API Key (Stored Only in This Browser)
              </label>
              <input
                type="password"
                className="form-input"
                placeholder={`Paste free ${activeProviderMeta.id} API key…`}
                value={aiCfg.apiKeys?.[aiCfg.provider] || ''}
                onChange={(e) => updateAiCfg({ apiKeys: { [aiCfg.provider]: e.target.value } })}
              />
            </div>
          ) : (
            <div>
              <label className="form-label">Cloudflare Worker Base URL (for `env.AI` binding)</label>
              <input
                type="url"
                className="form-input"
                placeholder="https://bharat-gst.yourname.workers.dev (or blank on Cloudflare)"
                value={aiCfg.workerBaseUrl}
                onChange={(e) => updateAiCfg({ workerBaseUrl: e.target.value })}
              />
            </div>
          )}
        </div>

        <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', margin: '0 0 0.85rem' }}>
          <ShieldCheck size={13} style={{ verticalAlign: '-2px', color: '#059669' }} /> {activeProviderMeta.freeQuotaNote} Your chosen model also powers <b>✨ AI Smart Parse</b> inside Voice Billing!
        </p>

        {/* Live AI CA Munim Test Chat */}
        <div style={{ padding: '0.85rem', borderRadius: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem', fontSize: '0.74rem' }}>
            <span><ShieldCheck size={13} style={{ verticalAlign: '-2px', color: '#059669' }} /> Daily free AI safety limit</span>
            <strong>{aiQuota.used} / {aiQuota.limit} requests · {aiQuota.remaining} remaining today</strong>
          </div>
          <div style={{ height: 5, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', marginBottom: '0.65rem' }}>
            <div style={{ height: '100%', width: `${Math.min(100, (aiQuota.used / Math.max(1, aiQuota.limit)) * 100)}%`, background: aiQuota.exhausted ? '#dc2626' : '#7c3aed' }} />
          </div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.45rem' }}>
            Ask Bharat AI CA Munim (GST, ITR-3/4, Sec 40A(3), Sec 269ST, MSME 43B(h) &amp; HSN)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.55rem' }}>
            {SAMPLE_AI_PROMPTS.map((sp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setQuestion(sp)}
                style={{
                  fontSize: '0.71rem',
                  padding: '0.2rem 0.55rem',
                  borderRadius: 999,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-primary)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {sp.slice(0, 52)}…
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: '1 1 280px' }}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask any GST, e-Way Bill, ITR or accounting question…"
            />
            <button type="button" className="btn btn-primary" onClick={handleAskAi} disabled={aiBusy || aiQuota.exhausted} title={aiQuota.exhausted ? 'Daily AI allowance used. Try Ask Munim offline or return tomorrow.' : ''}>
              <Send size={14} /> {aiBusy ? 'Thinking…' : aiQuota.exhausted ? 'Daily limit reached' : 'Ask Free AI'}
            </button>
          </div>
          {aiReply && (
            <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)', fontSize: '0.82rem', whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#7c3aed', marginBottom: 4 }}>
                Answered by {aiReply.provider.toUpperCase()} · {aiReply.model}
              </div>
              {aiReply.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

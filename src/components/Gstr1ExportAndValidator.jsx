import { useMemo, useState } from 'react';
import { CheckCircle, Download, ShieldCheck, AlertTriangle } from 'lucide-react';
import { decodeGstin, gstinChecksumOk } from '../utils';
import { validateGstinForCountry } from '../utils/profileValidation';

/**
 * Reusable, offline GSTIN checksum validator and GSTR-1 export launcher.
 *
 * The application already has a complete GSTN Offline Tool-compatible GSTR-1
 * builder in GSTReturns. This component deliberately delegates export to its
 * onExportJson callback instead of constructing a simplified JSON payload that
 * could be mistaken for a filing-ready return.
 */
export default function Gstr1ExportAndValidator({
  supplierGstin = '',
  filingPeriod = '',
  invoiceCount = 0,
  onExportJson,
  className = '',
}) {
  const [testGstin, setTestGstin] = useState('');

  const result = useMemo(() => {
    const gstin = testGstin.trim().toUpperCase();
    if (!gstin) return null;
    const error = validateGstinForCountry('India', gstin);
    const decoded = decodeGstin(gstin);
    return {
      isValid: !error && gstinChecksumOk(gstin),
      error: error || (!gstinChecksumOk(gstin) ? 'GSTIN checksum check failed.' : ''),
      details: decoded,
    };
  }, [testGstin]);

  const supplier = String(supplierGstin || '').trim().toUpperCase();
  const supplierError = supplier ? validateGstinForCountry('India', supplier) : 'Business GSTIN is not set.';

  return (
    <section
      className={className}
      aria-label="GSTR-1 export and GSTIN validator"
      style={{
        marginBottom: '0.75rem',
        padding: '0.75rem 0.9rem',
        borderRadius: 10,
        border: '1px solid var(--border, #dbe3ed)',
        background: 'var(--bg-secondary, rgba(148, 163, 184, 0.06))',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.8rem', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 190 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 750 }}>
            <ShieldCheck size={16} style={{ color: '#059669' }} />
            Offline GSTIN Validator &amp; GSTR-1 Export
          </div>
          <div style={{ marginTop: '0.2rem', fontSize: '0.72rem', color: 'var(--text-muted, #64748b)' }}>
            GSTIN checksum is validated locally. Return export uses saved invoices and the GST portal schema.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <span className="invoice-badge" title="Supplier GSTIN from Company Settings">
            Supplier: {supplier || 'Not set'}
          </span>
          {filingPeriod && <span className="invoice-badge">Period: {filingPeriod}</span>}
          <span className="invoice-badge">Invoices: {Number(invoiceCount) || 0}</span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onExportJson}
            disabled={typeof onExportJson !== 'function' || !invoiceCount || !!supplierError}
            title={supplierError || (!invoiceCount ? 'No invoices in the selected period' : 'Export the GSTN-compatible GSTR-1 JSON')}
            style={{ fontSize: '0.76rem', padding: '0.32rem 0.58rem' }}
          >
            <Download size={13} /> Export portal JSON
          </button>
        </div>
      </div>

      {supplierError && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.45rem', fontSize: '0.74rem', color: '#b45309' }}>
          <AlertTriangle size={14} /> {supplierError} Add or correct the GSTIN in Company Settings before exporting.
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
        <label htmlFor="gstr1-gstin-check" style={{ fontSize: '0.73rem', fontWeight: 650 }}>
          Test any GSTIN offline
        </label>
        <input
          id="gstr1-gstin-check"
          type="text"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={15}
          value={testGstin}
          onChange={(event) => setTestGstin(event.target.value.toUpperCase())}
          placeholder="15-character GSTIN"
          className="form-input"
          style={{ width: 'min(260px, 100%)', padding: '0.32rem 0.55rem', fontSize: '0.78rem', fontFamily: 'monospace' }}
        />
        {result && (
          <div
            role="status"
            aria-live="polite"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.73rem',
              color: result.isValid ? '#047857' : '#b91c1c',
            }}
          >
            {result.isValid ? (
              <>
                <CheckCircle size={14} />
                {result.details?.state || `State code ${result.details?.stateCode}`} · PAN {result.details?.pan}
              </>
            ) : <><AlertTriangle size={14} /> {result.error}</>}
          </div>
        )}
      </div>
    </section>
  );
}

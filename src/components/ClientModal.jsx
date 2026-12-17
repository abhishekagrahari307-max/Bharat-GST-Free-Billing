import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Mic, ContactRound, ScanLine, ClipboardPaste, LoaderCircle } from 'lucide-react';
import { parseClientContactText, parseVCardContact } from '../utils/clientDataCapture';
import { getCountryConfig, getStatesForCountry, detectCountryFromBrowser, getCountriesForRegion, PAPER_SIZES, decodeGstin, COUNTRIES, localToday } from '../utils';
import { validateClientDetails, validateGstinForCountry } from '../utils/profileValidation';
import { fyStartDate, openingFields } from '../utils/clientLedger';
import { getRegionMode, activePriceLevels } from '../store';
import { PriceLevelSelect } from './PriceLevelFields';
import { toast } from './toastApi';
import HelpButton from './HelpButton';

// v1.10.86 (#214) - businessKey: the business an opening balance typed here is with.
export default function ClientModal({ show, onClose, onSave, client, isEditing, defaultCountry, businessKey = '' }) {
  // Country defaults: explicit prop (active business profile) → browser locale → 'India'.
  const fallbackCountry = defaultCountry || detectCountryFromBrowser();
  const emptyForm = useMemo(() => ({
    name: '', address: '', city: '', pin: '', state: '', gstin: '', email: '', phone: '',
    country: fallbackCountry, isSEZ: false, isDeemedExport: false,
    // v1.9.1 — per-client print preferences. When set, they auto-populate
    // invoiceOptions when the user creates a new invoice for this client.
    // Left blank = use app-wide defaults.
    preferredPaperSize: '',   // '' | 'a4' | 'a5' | 'thermal80' | ...
    preferredCurrency: '',    // '' | 'INR' | 'USD' | ...
    autoPrint: false,          // per-client auto-print override
    // v1.10.85 - optional: a warning on New Invoice above this outstanding,
    // and the price level (Settings -> Features -> Price levels).
    creditLimit: '',
    priceLevel: '',
    // v1.10.86 (#214) - optional: what they owed you (or paid in advance)
    // when you started; as on 1 April of this financial year unless changed.
    openingBalance: '',
    openingBalanceDate: fyStartDate(localToday()),
    openingBalanceType: 'receivable',
    openingBalanceBusiness: '',
  }), [fallbackCountry]);
  const [form, setForm] = useState({ ...emptyForm });
  const [taxIdWarning, setTaxIdWarning] = useState('');
  const [errors, setErrors] = useState({});
  const [captureStatus, setCaptureStatus] = useState('');
  const [captureBusy, setCaptureBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedDetails, setPastedDetails] = useState('');
  const captureFileRef = useRef(null);
  const vcardFileRef = useRef(null);

  useEffect(() => {
    const task = window.setTimeout(() => {
      if (show && client) {
        setForm({
          name: client.name || '', address: client.address || '', city: client.city || '',
          pin: client.pin || '', state: client.state || '', gstin: client.gstin || '',
          email: client.email || '', phone: client.phone || '', country: client.country || fallbackCountry,
          isSEZ: !!client.isSEZ,
          isDeemedExport: !!client.isDeemedExport,
          preferredPaperSize: client.preferredPaperSize || '',
          preferredCurrency: client.preferredCurrency || '',
          autoPrint: !!client.autoPrint,
          creditLimit: client.creditLimit || '',
          priceLevel: client.priceLevel || '',
          openingBalance: client.openingBalance || '',
          openingBalanceDate: client.openingBalanceDate || fyStartDate(localToday()),
          openingBalanceType: client.openingBalanceType === 'advance' ? 'advance' : 'receivable',
          openingBalanceBusiness: client.openingBalanceBusiness || '',
        });
      } else if (show) {
        setForm({ ...emptyForm });
      }
      if (show) {
        setCaptureStatus('');
        setPasteOpen(false);
        setPastedDetails('');
      }
      setTaxIdWarning('');
      setErrors({});
    }, 0);
    return () => window.clearTimeout(task);
  }, [show, client, fallbackCountry, emptyForm]);

  if (!show) return null;

  const cc = getCountryConfig(form.country);
  const stateOptions = getStatesForCountry(form.country);
  // v1.10.83 - a client in another country than the business.
  const abroad = !!form.country && form.country !== (defaultCountry || 'India');
  const currencyCodes = [...new Set(COUNTRIES.map(c => c.currency))];

  const applyCapturedDetails = (details, source) => {
    const fields = ['name', 'address', 'city', 'pin', 'state', 'gstin', 'email', 'phone', 'country'];
    const patch = Object.fromEntries(fields
      .filter((key) => details?.[key] !== undefined && details[key] !== null && String(details[key]).trim())
      .map((key) => [key, String(details[key]).trim()]));
    if (!Object.keys(patch).length) {
      setCaptureStatus(`No client details were detected from ${source}. You can type or paste the details instead.`);
      return false;
    }
    setForm((previous) => {
      const next = { ...previous, ...patch };
      if (next.country === 'India' && next.gstin && !next.state) {
        const decoded = decodeGstin(next.gstin);
        if (decoded?.checksumOk && decoded.state) next.state = decoded.state;
      }
      return next;
    });
    setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => !patch[key])));
    setTaxIdWarning('');
    setCaptureStatus(`${Object.keys(patch).length} field${Object.keys(patch).length === 1 ? '' : 's'} filled from ${source}. Review and correct them before saving.`);
    return true;
  };

  const chooseDeviceContact = async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.contacts?.select) {
        setCaptureStatus('This browser does not provide the Contacts picker. Import a .vcf contact file or paste contact details.');
        vcardFileRef.current?.click();
        return;
      }
      const contacts = await navigator.contacts.select(['name', 'tel', 'email', 'address'], { multiple: false });
      const contact = contacts?.[0];
      if (!contact) return;
      const first = (value) => Array.isArray(value) ? value[0] : value;
      const address = first(contact.address);
      applyCapturedDetails({
        name: first(contact.name), phone: first(contact.tel), email: first(contact.email),
        address: address && typeof address === 'object'
          ? [address.addressLine?.join?.(' '), address.city, address.region, address.postalCode].filter(Boolean).join(', ')
          : address,
        city: address?.city, state: address?.region, pin: address?.postalCode,
        country: address?.country,
      }, 'device contacts');
    } catch (error) {
      if (error?.name !== 'AbortError') setCaptureStatus('Could not read that contact. You can import a .vcf file or type the details.');
    }
  };

  const startVoiceCapture = () => {
    const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!Recognition) {
      setCaptureStatus('Voice entry needs a browser with speech recognition (for example Chrome). Use contact import, scan, or paste instead.');
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = 'hi-IN';
      recognition.continuous = false;
      recognition.interimResults = false;
      setCaptureBusy(true);
      setCaptureStatus('Listening… say the client name, phone, email, GSTIN, address, city and PIN.');
      recognition.onresult = (event) => {
        const transcript = [...(event.results || [])].map((result) => result?.[0]?.transcript || '').join(' ');
        applyCapturedDetails(parseClientContactText(transcript), 'voice input');
      };
      recognition.onerror = (event) => setCaptureStatus(event?.error === 'not-allowed'
        ? 'Microphone access was blocked. Allow it in browser settings, then try again.'
        : `Voice entry stopped (${event?.error || 'no speech detected'}). You can try again or use another input method.`);
      recognition.onend = () => setCaptureBusy(false);
      recognition.start();
    } catch {
      setCaptureBusy(false);
      setCaptureStatus('Could not start voice entry. Check microphone permission and try again.');
    }
  };

  const handleCaptureFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setCaptureBusy(true);
    try {
      if (/\.vcf$/i.test(file.name) || /vcard/i.test(file.type)) {
        applyCapturedDetails(parseVCardContact(await file.text()), 'VCF contact file');
        return;
      }
      if (!file.type.startsWith('image/')) {
        setCaptureStatus('Choose an image of a visiting card/GST document or a .vcf contact file.');
        return;
      }
      setCaptureStatus('Scanning image on this device…');
      const Tesseract = await import('tesseract.js');
      const [localAssets, hasHindiData] = await Promise.all([
        fetch('./tesseract/worker.min.js', { method: 'HEAD' })
          .then((response) => response.ok && !String(response.headers.get('content-type') || '').includes('text/html'))
          .catch(() => false),
        fetch('./tesseract/lang/hin.traineddata', { method: 'HEAD' })
          .then((response) => response.ok && !String(response.headers.get('content-type') || '').includes('text/html'))
          .catch(() => false),
      ]);
      // Vercel/Desktop use bundled, offline traineddata. GitHub Pages omits
      // multi-megabyte OCR binaries from its repo root, so fetch the Hindi +
      // English models from the CSP-allowed jsDelivr mirror on first scan.
      const language = !localAssets || hasHindiData ? 'eng+hin' : 'eng';
      const worker = await Tesseract.createWorker(language, 1, localAssets ? {
        workerPath: './tesseract/worker.min.js', corePath: './tesseract/core', langPath: './tesseract/lang', gzip: false,
      } : {
        langPath: 'https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main', gzip: false,
      });
      try {
        const { data } = await worker.recognize(file);
        applyCapturedDetails(parseClientContactText(data?.text || ''), 'scanned image');
      } finally {
        await worker.terminate();
      }
    } catch (error) {
      setCaptureStatus(`Could not read those details (${error?.message || 'scan failed'}). You can type or paste them instead.`);
    } finally {
      setCaptureBusy(false);
    }
  };

  // v1.10.68 (#68, idea from @deppen12) — a GSTIN already says which state the
  // client is registered in and carries a checksum, so fill the state in and
  // catch a typo here, offline. The state drives place of supply, so a wrong
  // one silently swaps CGST + SGST for IGST on every invoice to this client.
  const handleTaxIdBlur = () => {
    const msg = validateGstinForCountry(form.country || 'India', form.gstin, form.state);
    setTaxIdWarning(msg);
    setErrors(prev => ({ ...prev, gstin: msg }));
    if (form.country !== 'India') return;
    const decoded = decodeGstin(form.gstin);
    if (!decoded || !decoded.checksumOk || !decoded.state) return;
    if (!form.state?.trim()) {
      setForm(prev => ({ ...prev, state: decoded.state }));
    }
  };

  const handleSave = async () => {
    if (saving) return;
    const check = validateClientDetails(form);
    if (!check.ok) {
      setErrors(check.errors);
      toast(check.firstError, 'error');
      return;
    }
    setErrors({});
    const limit = Number(form.creditLimit);
    const payload = {
      ...form,
      name: String(form.name || '').trim(),
      gstin: (form.gstin || '').trim().toUpperCase(),
      creditLimit: Number.isFinite(limit) && limit > 0 ? Math.round(limit * 100) / 100 : '',
      ...openingFields(form, businessKey, localToday()),
    };
    setSaving(true);
    try {
      await onSave(payload);
    } catch (error) {
      toast(error?.message || 'Could not save this client. Please check the connection and try again.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const levels = activePriceLevels();

  return (
    <div className="modal-overlay">
      <div className="modal-content client-modal-content" style={{ maxWidth: '520px' }}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="section-title" style={{ margin: 0 }}>{isEditing ? 'Edit Client' : 'Add New Client'} <HelpButton title="Adding and editing a client" doc="clients#client-form" size={16} /></h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Close"><X size={18} /></button>
        </div>
        <section className="client-capture-tools" aria-label="Auto-fill client details">
          <div className="client-capture-title">Fill details faster <span>Check everything before saving</span></div>
          <div className="client-capture-actions">
            <button type="button" className="btn btn-secondary" disabled={captureBusy || saving} onClick={startVoiceCapture}>
              {captureBusy ? <LoaderCircle size={15} className="spin" /> : <Mic size={15} />} Voice
            </button>
            <button type="button" className="btn btn-secondary" disabled={captureBusy || saving} onClick={() => captureFileRef.current?.click()}>
              <ScanLine size={15} /> Scan photo
            </button>
            <button type="button" className="btn btn-secondary" disabled={captureBusy || saving} onClick={chooseDeviceContact}>
              <ContactRound size={15} /> Phone contact
            </button>
            <button type="button" className="btn btn-secondary" disabled={captureBusy || saving} onClick={() => vcardFileRef.current?.click()}>
              <ContactRound size={15} /> Import .vcf
            </button>
            <button type="button" className="btn btn-secondary client-capture-paste-toggle" disabled={captureBusy || saving} onClick={() => setPasteOpen((open) => !open)}>
              <ClipboardPaste size={15} /> Paste details
            </button>
          </div>
          <input ref={captureFileRef} type="file" accept="image/*" capture="environment" hidden onChange={handleCaptureFile} aria-label="Take or choose a client document photo" />
          <input ref={vcardFileRef} type="file" accept=".vcf,text/vcard" hidden onChange={handleCaptureFile} aria-label="Import a VCF contact file" />
          {pasteOpen && (
            <div className="client-capture-paste">
              <textarea className="form-input" rows={3} value={pastedDetails} onChange={(event) => setPastedDetails(event.target.value)}
                placeholder={'Paste text such as:\nClient: Sharma Traders\nPhone: 9876543210\nGSTIN: 09ABCDE1234F1Z5'} />
              <button type="button" className="btn btn-primary" onClick={() => applyCapturedDetails(parseClientContactText(pastedDetails), 'pasted text')}>Fill form</button>
            </div>
          )}
          <p className="client-capture-hint">Photo text is processed on this device; the first scan may download OCR language files. Voice recognition/privacy depends on your browser. Auto-filled values stay editable; review before saving.</p>
          {captureStatus && <div className="client-capture-status" role="status" aria-live="polite">{captureStatus}</div>}
        </section>
        <div className="grid grid-cols-2 gap-4">
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Client / Business Name *</label>
            <input type="text" className="form-input"
              style={errors.name ? { borderColor: '#dc2626' } : undefined}
              value={form.name}
              onChange={e => { setForm(prev => ({ ...prev, name: e.target.value })); setErrors(er => ({ ...er, name: '' })); }}
              placeholder="e.g. Acme Corp" />
            {errors.name && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.name}</small>}
          </div>
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Address</label>
            <input type="text" className="form-input"
              style={errors.address ? { borderColor: '#dc2626' } : undefined}
              value={form.address}
              onChange={e => { setForm(prev => ({ ...prev, address: e.target.value })); setErrors(er => ({ ...er, address: '' })); }}
              placeholder="Street address, locality" />
            {errors.address && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.address}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">Country</label>
            <select className="form-input" value={form.country} onChange={e => { setForm(prev => ({ ...prev, country: e.target.value, state: '' })); setErrors({}); setTaxIdWarning(''); }}>
              {(() => {
                const visible = getCountriesForRegion(getRegionMode());
                const out = [];
                if (form.country && !visible.some(c => c.name === form.country)) {
                  out.push(<option key={form.country} value={form.country}>{form.country}</option>);
                }
                return out.concat(visible.map(c => <option key={c.code} value={c.name}>{c.name}</option>));
              })()}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input type="text" className="form-input"
              style={errors.city ? { borderColor: '#dc2626' } : undefined}
              value={form.city}
              onChange={e => { setForm(prev => ({ ...prev, city: e.target.value })); setErrors(er => ({ ...er, city: '' })); }}
              placeholder={abroad ? 'City' : 'e.g. Mumbai'} />
            {errors.city && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.city}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">{cc.postalLabel}</label>
            <input type="text" className="form-input"
              style={errors.pin ? { borderColor: '#dc2626' } : undefined}
              value={form.pin}
              onChange={e => {
                const v = (form.country || 'India') === 'India' ? e.target.value.replace(/[^\d]/g, '').slice(0, 6) : e.target.value;
                setForm(prev => ({ ...prev, pin: v }));
                setErrors(er => ({ ...er, pin: '' }));
              }}
              placeholder={cc.postalLabel} />
            {errors.pin && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.pin}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">{cc.stateLabel}{abroad ? ' (optional)' : ''}</label>
            {stateOptions.length > 0 ? (
              <select className="form-input"
                style={errors.state ? { borderColor: '#dc2626' } : undefined}
                value={form.state}
                onChange={e => { setForm(prev => ({ ...prev, state: e.target.value })); setErrors(er => ({ ...er, state: '', gstin: '' })); }}>
                <option value="">Select {cc.stateLabel}</option>
                {stateOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : (
              <input type="text" className="form-input"
                style={errors.state ? { borderColor: '#dc2626' } : undefined}
                value={form.state}
                onChange={e => { setForm(prev => ({ ...prev, state: e.target.value })); setErrors(er => ({ ...er, state: '', gstin: '' })); }}
                placeholder={cc.stateLabel} />
            )}
            {errors.state && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.state}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">{abroad ? `${cc.taxIdLabel} (optional)` : cc.taxIdLabel}</label>
            <input type="text" className="form-input"
              style={errors.gstin ? { borderColor: '#dc2626' } : taxIdWarning ? { borderColor: '#f59e0b' } : undefined}
              value={form.gstin}
              onChange={e => {
                const v = e.target.value.toUpperCase().replace(/\s+/g, '');
                const decoded = form.country === 'India' ? decodeGstin(v) : null;
                setForm(prev => ({
                  ...prev,
                  gstin: v,
                  ...(decoded?.checksumOk && decoded?.state && !prev.state?.trim() ? { state: decoded.state } : {}),
                }));
                if (taxIdWarning) setTaxIdWarning('');
                setErrors(er => ({ ...er, gstin: '' }));
              }}
              onBlur={handleTaxIdBlur}
              placeholder={cc.taxIdPlaceholder} maxLength={form.country === 'India' ? 15 : 20} />
            {(errors.gstin || taxIdWarning) && (
              <small style={{ color: errors.gstin ? '#dc2626' : '#d97706', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>
                ⚠ {errors.gstin || taxIdWarning}
              </small>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" className="form-input"
              style={errors.email ? { borderColor: '#dc2626' } : undefined}
              value={form.email}
              onChange={e => { setForm(prev => ({ ...prev, email: e.target.value })); setErrors(er => ({ ...er, email: '' })); }}
              placeholder="client@example.com" />
            {errors.email && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.email}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input type="tel" className="form-input"
              style={errors.phone ? { borderColor: '#dc2626' } : undefined}
              value={form.phone}
              onChange={e => { setForm(prev => ({ ...prev, phone: e.target.value })); setErrors(er => ({ ...er, phone: '' })); }}
              placeholder={abroad ? 'With country code, e.g. +1 415 555 0100' : '+91 98765 43210'} />
            {errors.phone && <small style={{ color: '#dc2626', fontSize: '0.72rem', display: 'block', marginTop: '0.2rem' }}>⚠ {errors.phone}</small>}
          </div>
          {abroad && (defaultCountry || 'India') === 'India' && (
            <div className="form-group notice notice-info" style={{ gridColumn: 'span 2', display: 'block', fontSize: '0.78rem', lineHeight: 1.5, padding: '0.5rem 0.75rem', borderRadius: 6 }}>
              Client outside India: no GSTIN or state is needed. Their tax ID (if they have one) and country print on the invoice, and the place of supply prints as &quot;Outside India&quot;. Invoices to them are exports: with a LUT, no IGST is charged.
              <HelpButton title="Billing clients abroad (exports)" doc="gst-basics#exports" size={14} />
            </div>
          )}
          {form.country === 'India' && (
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!form.isSEZ}
                  onChange={e => setForm(prev => ({ ...prev, isSEZ: e.target.checked }))}
                  style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                <span><strong>SEZ unit / Developer</strong> — supplies will be charged IGST regardless of state (Section 16, IGST Act).</span>
              </label>
              {/* v1.10.84 - GSTR-1 files their invoices as deemed exports (DE). */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer', marginTop: '0.4rem' }}>
                <input type="checkbox" checked={!!form.isDeemedExport}
                  onChange={e => setForm(prev => ({ ...prev, isDeemedExport: e.target.checked }))}
                  style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                <span><strong>Deemed export</strong> — for example an EOU, or supplies against Advance Authorisation. GST is charged as usual; GSTR-1 files them as deemed exports.</span>
              </label>
            </div>
          )}

          {/* v1.10.85 - credit limit and price level, both optional. */}
          <div className="form-group" style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)', marginTop: '0.5rem' }}>
            <div>
              <label htmlFor="client-credit-limit" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                Credit limit (optional) <HelpButton title="Credit limit" doc="clients#credit-limit" size={14} />
              </label>
              <input id="client-credit-limit" type="number" min="0" step="any" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                value={form.creditLimit} placeholder="No limit"
                onChange={e => setForm(prev => ({ ...prev, creditLimit: e.target.value }))}
                title="New Invoice warns when what they owe plus the new invoice goes over this. It never stops you." />
            </div>
            <PriceLevelSelect levels={levels} value={form.priceLevel} onChange={(v) => setForm(prev => ({ ...prev, priceLevel: v }))} />
          </div>

          {/* v1.10.86 (#214) - opening balance, optional. */}
          <div className="form-group" style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.6rem' }}>
            <div>
              <label htmlFor="client-opening" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                Opening balance (optional) <HelpButton title="Opening balance" doc="clients#opening-balance" size={14} />
              </label>
              <input id="client-opening" type="number" min="0" step="any" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                value={form.openingBalance} placeholder="0"
                onChange={e => setForm(prev => ({ ...prev, openingBalance: e.target.value }))}
                title="What this client owed you, or had paid you in advance, when you started using this app." />
            </div>
            <div>
              <label htmlFor="client-opening-date" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>As on</label>
              <input id="client-opening-date" type="date" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                value={form.openingBalanceDate}
                onChange={e => setForm(prev => ({ ...prev, openingBalanceDate: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="client-opening-type" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>It is</label>
              <select id="client-opening-type" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                value={form.openingBalanceType}
                onChange={e => setForm(prev => ({ ...prev, openingBalanceType: e.target.value }))}>
                <option value="receivable">Owed to you</option>
                <option value="advance">Their advance</option>
              </select>
            </div>
          </div>

          {/* v1.9.1 — per-client print preferences. All optional; leave blank
              to use the app-wide defaults from Settings. When set, they
              auto-apply the next time an invoice is created for this client. */}
          <div className="form-group" style={{ gridColumn: 'span 2', paddingTop: '0.5rem', borderTop: '1px solid var(--border)', marginTop: '0.5rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
              Print preferences (optional) <HelpButton title="Client print preferences" doc="clients#client-print-prefs" size={16} />
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.5rem' }}>
              Auto-applied when you create a new invoice for this client. Leave blank to use app-wide defaults.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Preferred paper size</label>
                <select className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                  value={form.preferredPaperSize}
                  onChange={e => setForm(prev => ({ ...prev, preferredPaperSize: e.target.value }))}>
                  <option value="">Use app default</option>
                  {Object.entries(PAPER_SIZES).map(([key, ps]) => (
                    <option key={key} value={key}>{ps.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Preferred currency</label>
                <select className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                  value={form.preferredCurrency}
                  onChange={e => setForm(prev => ({ ...prev, preferredCurrency: e.target.value }))}>
                  <option value="">{abroad ? "Their country's currency" : 'Use invoice default'}</option>
                  {/* v1.10.83 - every currency the app knows (was seven). */}
                  {currencyCodes.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <label style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', cursor: 'pointer', marginTop: '0.2rem' }}>
                <input type="checkbox" checked={!!form.autoPrint}
                  onChange={e => setForm(prev => ({ ...prev, autoPrint: e.target.checked }))}
                  style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                <span><strong>Auto-print on save for this client</strong> — overrides global setting</span>
              </label>
            </div>
          </div>
        </div>
        <div className="flex gap-2 justify-end mt-4 client-modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving} aria-busy={saving}>
            {saving ? <><LoaderCircle size={15} className="spin" /> Saving…</> : isEditing ? 'Update Client' : 'Save Client'}
          </button>
        </div>
      </div>
    </div>
  );
}

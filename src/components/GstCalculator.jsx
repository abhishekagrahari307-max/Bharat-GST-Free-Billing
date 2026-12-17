import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Calculator, Check, Copy, Info, RotateCcw, ShieldCheck } from 'lucide-react';
import PageHeader, { BarButton } from './PageHeader';
import { toast } from './toastApi';
import { calculateGstAmount, formatGstRupees } from '../utils/gstCalculator.js';

const GST_RATES = ['0', '0.1', '0.25', '3', '5', '12', '18', '28'];

export default function GstCalculator({ onBack }) {
  const [amount, setAmount] = useState('1000');
  const [rate, setRate] = useState('18');
  const [customRate, setCustomRate] = useState('');
  const [priceIncludesTax, setPriceIncludesTax] = useState(false);
  const [interstate, setInterstate] = useState(false);
  const [copied, setCopied] = useState(false);
  const activeRate = rate === 'custom' ? customRate : rate;
  const result = useMemo(() => calculateGstAmount({ amount, rate: activeRate, inclusive: priceIncludesTax, interstate }), [amount, activeRate, priceIncludesTax, interstate]);

  const copyBreakdown = async () => {
    if (!result.ok) { toast(result.error, 'warning'); return; }
    const lines = [
      `Taxable value: ${formatGstRupees(result.taxableValue)}`,
      ...(interstate ? [`IGST (${result.rate}%): ${formatGstRupees(result.igst)}`] : [`CGST (${result.rate / 2}%): ${formatGstRupees(result.cgst)}`, `SGST (${result.rate / 2}%): ${formatGstRupees(result.sgst)}`]),
      `Total GST: ${formatGstRupees(result.totalTax)}`,
      `Total ${priceIncludesTax ? '(GST included)' : '(including GST)'}: ${formatGstRupees(result.total)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast('GST breakdown copied', 'success');
    } catch {
      toast('Clipboard access was blocked. Select and copy the results instead.', 'warning');
    }
  };

  return (
    <div className="gst-calc-page">
      <PageHeader title="GST Calculator" subtitle="Estimate GST and split the tax before you make a bill." meta="India" secondary={<BarButton icon={ArrowLeft} label="Back to owner home" onClick={onBack} />} />
      <div className="gst-calc-intro">
        <span className="gst-calc-badge"><Calculator size={15} /> QUICK GST ESTIMATE</span>
        <h2>Know the tax before you bill.</h2>
        <p>Enter a price, select the GST rate and choose whether the price already includes GST.</p>
      </div>
      <div className="gst-calc-layout">
        <section className="gst-calc-form-card" aria-labelledby="gst-calc-form-title">
          <div className="gst-calc-card-heading"><div><span className="gst-calc-step">STEP 01</span><h3 id="gst-calc-form-title">Price &amp; tax settings</h3></div><span className="gst-calc-icon"><Calculator size={19} /></span></div>
          <label className="gst-calc-label" htmlFor="gst-calc-amount">Amount (₹)</label>
          <div className="gst-calc-input-wrap"><span aria-hidden="true">₹</span><input id="gst-calc-amount" type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-describedby="gst-calc-amount-help" /></div>
          <small className="gst-calc-help" id="gst-calc-amount-help">Use the item's price or the bill total, depending on the option below.</small>

          <div className="gst-calc-label-row"><span className="gst-calc-label">GST rate</span><span className="gst-calc-selected">{activeRate ? `${activeRate}%` : 'Set rate'}</span></div>
          <div className="gst-rate-grid" role="group" aria-label="GST rate">
            {GST_RATES.map((option) => <button type="button" key={option} className={rate === option ? 'gst-rate-chip active' : 'gst-rate-chip'} aria-pressed={rate === option} onClick={() => setRate(option)}>{option}%</button>)}
            <button type="button" className={rate === 'custom' ? 'gst-rate-chip active' : 'gst-rate-chip'} aria-pressed={rate === 'custom'} onClick={() => setRate('custom')}>Custom</button>
          </div>
          {rate === 'custom' && <label className="gst-calc-label gst-custom-rate" htmlFor="gst-custom-rate">Custom rate (%)<input id="gst-custom-rate" type="number" min="0" max="100" step="0.01" inputMode="decimal" value={customRate} onChange={(event) => setCustomRate(event.target.value)} placeholder="e.g. 7.5" /></label>}

          <div className="gst-calc-divider" />
          <span className="gst-calc-label">How is your price entered?</span>
          <div className="gst-calc-segment" role="group" aria-label="Price tax treatment">
            <button type="button" aria-pressed={!priceIncludesTax} className={!priceIncludesTax ? 'active' : ''} onClick={() => setPriceIncludesTax(false)}>Add GST to price</button>
            <button type="button" aria-pressed={priceIncludesTax} className={priceIncludesTax ? 'active' : ''} onClick={() => setPriceIncludesTax(true)}>Price includes GST</button>
          </div>
          <button type="button" className={`gst-place-toggle${interstate ? ' is-interstate' : ''}`} aria-pressed={interstate} onClick={() => setInterstate((current) => !current)}>
            <span className="gst-place-icon"><ArrowRightLeft size={17} /></span><span><strong>{interstate ? 'Inter-state supply' : 'Within-state supply'}</strong><small>{interstate ? 'IGST applies' : 'CGST + SGST apply'}</small></span><span className="gst-switch" aria-hidden="true"><i /></span>
          </button>
          <p className="gst-calc-disclaimer"><Info size={14} /> Estimate only. Confirm the applicable GST rate and place of supply before filing or issuing a tax invoice.</p>
        </section>

        <section className="gst-calc-result-card" aria-labelledby="gst-calc-result-title" aria-live="polite">
          <div className="gst-calc-card-heading"><div><span className="gst-calc-step">STEP 02</span><h3 id="gst-calc-result-title">Your GST breakdown</h3></div><span className="gst-result-shield"><ShieldCheck size={20} /></span></div>
          {!result.ok ? <div className="gst-calc-error" role="alert">{result.error}</div> : <>
            <div className="gst-result-total"><span>{priceIncludesTax ? 'Total price (GST included)' : 'Total after GST'}</span><strong>{formatGstRupees(result.total)}</strong><small>{result.rate}% GST · {interstate ? 'Inter-state' : 'Within state'}</small></div>
            <div className="gst-result-lines">
              <div><span>Taxable value</span><strong>{formatGstRupees(result.taxableValue)}</strong></div>
              {interstate ? <div><span>IGST <small>({result.rate}%)</small></span><strong>{formatGstRupees(result.igst)}</strong></div> : <><div><span>CGST <small>({result.rate / 2}%)</small></span><strong>{formatGstRupees(result.cgst)}</strong></div><div><span>SGST <small>({result.rate / 2}%)</small></span><strong>{formatGstRupees(result.sgst)}</strong></div></>}
              <div className="gst-result-tax-total"><span>Total GST</span><strong>{formatGstRupees(result.totalTax)}</strong></div>
            </div>
            <button type="button" className="gst-copy-button" onClick={copyBreakdown}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? 'Copied to clipboard' : 'Copy breakdown'}</button>
          </>}
          <button type="button" className="gst-reset-button" onClick={() => { setAmount('1000'); setRate('18'); setCustomRate(''); setPriceIncludesTax(false); setInterstate(false); }}><RotateCcw size={14} /> Reset calculator</button>
        </section>
      </div>
      <div className="gst-calc-footer-note"><Info size={15} /><span>This is a calculation aid, not a GST filing or tax-advice service. Rates and tax treatment may depend on the supply and applicable rules.</span></div>
    </div>
  );
}

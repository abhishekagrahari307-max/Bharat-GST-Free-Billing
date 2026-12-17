// v1.10.85 (#168) - purchase returns: "Return to supplier" on a purchase bill
// makes a Debit Note (DN/26-27/0001), and the Returns tab of Purchases lists
// them. The maths (what can go back, totals, stock, ITC) is in
// utils/debitNotes.js; this file is the screens and the PDF.
import { useState } from 'react';
import { RotateCcw, Download, Printer, Ban, Undo2, Trash2, X, Save } from 'lucide-react';
import ActionsMenu from './ActionsMenu';
import HelpButton from './HelpButton';
import { toast } from './toastApi';
import { confirmAction } from './confirmModalApi';
import { formatCurrency, parseLocalDate, localToday, businessKeyOf, stockDelta } from '../utils';
import { returnableLines, returnProblem, debitNoteFromBill, debitNoteTotals, freeDnNumber } from '../utils/debitNotes';
import { applyStockChanges, deleteDebitNote, getNextDnNumber } from '../store';
import ComboInput from './ComboInput';
import { saveDebitNoteWithStock, downloadDebitNotePdf, printDebitNote } from './debitNoteActions';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const REASONS = ['Damaged goods', 'Wrong item sent', 'Excess quantity', 'Quality not as ordered', 'Expired / near expiry'];
// "Return to supplier": the bill's lines, how many can still go back, and the
// quantity going back now.
export function ReturnToSupplierModal({ bill, debitNotes, ownerProfile, onClose, onSaved }) {
  const lines = returnableLines(bill, debitNotes);
  const [qty, setQty] = useState({});
  const [date, setDate] = useState(localToday());
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  // A bill saved before bills had a business gets the open one.
  const owner = { gstin: ownerProfile?.gstin || '', name: ownerProfile?.businessName || '' };
  const draft = debitNoteFromBill(bill, debitNotes, qty, { date, reason, note, owner });
  const t = debitNoteTotals(draft);

  const save = async () => {
    const problem = (!date ? 'Enter the date of the return' : '') || returnProblem(bill, debitNotes, qty, date);
    if (problem) { toast(problem, 'warning'); return; }
    setBusy(true);
    try {
      // Skips a number already used (an older backup restored puts the counter back).
      const dnNumber = await freeDnNumber(() => getNextDnNumber({ businessKey: businessKeyOf(ownerProfile), date }), debitNotes);
      const { saved, stockOk, unmatched } = await saveDebitNoteWithStock({ ...draft, dnNumber, createdAt: new Date().toISOString() });
      if (!stockOk) toast(`${dnNumber} is saved, but the stock could not be changed. Check the stock of the returned items in Products.`, 'warning', 10000);
      else if (unmatched.length) toast(`${dnNumber} saved. No product is named ${unmatched.join(', ')}, so no stock moved for ${unmatched.length === 1 ? 'it' : 'them'}.`, 'warning', 10000);
      else toast(`${dnNumber} saved: ${formatCurrency(t.total)} returned, stock and ITC reduced`, 'success');
      onSaved(saved);
    } catch (err) {
      console.error('Debit note save failed:', err);
      toast('Could not save the debit note', 'error');
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 760 }} role="dialog" aria-label="Return to supplier">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h3 className="section-title" style={{ margin: 0 }}>Return to supplier · {bill.invoiceNumber} <HelpButton title="Purchase returns (debit notes)" doc="purchases#purchase-returns" size={16} style={{ marginLeft: 6 }} /></h3>
          <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        <p className="text-muted" style={{ fontSize: '0.82rem', margin: '0 0 0.75rem' }}>
          {bill.supplierName} · bill dated {showDate(bill.date)}. Enter how many of each item go back. A debit note is made against this bill: the goods go out of stock, and the GST on them comes off your input tax credit.
        </p>
        <div className="table-scroll" style={{ marginBottom: '0.75rem' }}>
          <table className="data-table" style={{ fontSize: '0.82rem', minWidth: 560 }}>
            <thead><tr><th>Item</th><th style={{ textAlign: 'right' }}>Bought</th><th style={{ textAlign: 'right' }}>Returned</th><th style={{ textAlign: 'right' }}>Rate</th><th style={{ textAlign: 'right' }}>Return now</th></tr></thead>
            <tbody>
              {lines.map(l => (
                <tr key={l.line}>
                  <td style={{ whiteSpace: 'normal' }}>{l.name}<span className="text-muted"> · {l.taxPercent}% GST</span></td>
                  <td style={{ textAlign: 'right' }}>{l.bought}</td>
                  <td style={{ textAlign: 'right' }} className="text-muted">{l.returned || '-'}</td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(l.rate)}{l.discount ? <span className="text-muted"> less {l.discountType === 'percent' ? `${l.discount}%` : formatCurrency(l.discount)}</span> : null}</td>
                  <td style={{ textAlign: 'right' }}>
                    <input type="number" min="0" max={l.left} step="any" className="form-input" style={{ width: 90, textAlign: 'right' }}
                      aria-label={`Return quantity of ${l.name}`} disabled={l.left <= 0} placeholder={`max ${l.left}`}
                      value={qty[l.line] ?? ''} onChange={e => setQty(prev => ({ ...prev, [l.line]: e.target.value }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
          <div className="form-group"><label className="form-label">Debit note date</label>
            <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Reason</label>
            <ComboInput className="form-input" options={REASONS} listLabel="Reasons" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Damaged goods" maxLength={120} /></div>
          <div className="form-group"><label className="form-label">Note (optional)</label>
            <input className="form-input" value={note} onChange={e => setNote(e.target.value)} maxLength={300} placeholder="e.g. sent back by VRL, LR 4471" /></div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'flex-end', fontSize: '0.88rem', margin: '0.5rem 0' }}>
          <span>Taxable: <strong>{formatCurrency(t.taxable)}</strong></span>
          {bill.interstate ? <span>IGST: <strong>{formatCurrency(t.igst)}</strong></span>
            : <><span>CGST: <strong>{formatCurrency(t.cgst)}</strong></span><span>SGST: <strong>{formatCurrency(t.sgst)}</strong></span></>}
          {t.cess > 0.005 && <span>Cess: <strong>{formatCurrency(t.cess)}</strong></span>}
          <span>Debit note total: <strong>{formatCurrency(t.total)}</strong></span>
        </div>
        <div className="flex gap-2 justify-end mt-4">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}><Save size={16} /> Save debit note</button>
        </div>
      </div>
    </div>
  );
}

// The Returns tab: every debit note, with PDF, Print, Cancel / Undo and Delete.
export default function DebitNotesList({ notes, purchases = [], ownerProfile, onChanged }) {
  const setCancelled = async (dn, cancelled) => {
    // Undo: never more back than the bill has left (another return may have
    // been made while this one was cancelled).
    const bill = purchases.find((p) => p.id === dn.purchaseId);
    const problem = !cancelled && bill
      ? returnProblem(bill, notes.filter((n) => n.id !== dn.id), Object.fromEntries((dn.items || []).map((it) => [it.line, it.quantity])))
      : '';
    if (problem) { toast(`${dn.dnNumber} cannot come back: ${problem}`, 'warning', 8000); return; }
    if (!await confirmAction(cancelled ? {
      title: `Cancel ${dn.dnNumber}?`,
      message: 'It keeps its number but stops counting: the goods come back into stock, and the input tax credit and the amount you owe the supplier go back to what they were. Undo it from the same menu.',
      confirmLabel: 'Cancel debit note', cancelLabel: 'Keep it', tone: 'danger',
    } : {
      title: `Undo the cancel of ${dn.dnNumber}?`,
      message: 'The goods go out of stock again, and the return comes off your input tax credit and what you owe the supplier.',
      confirmLabel: 'Yes, undo', cancelLabel: 'No',
    })) return;
    try {
      const next = { ...dn, cancelled, cancelledAt: cancelled ? new Date().toISOString() : undefined };
      const { stockOk } = await saveDebitNoteWithStock(next, dn);
      if (!stockOk) toast(`${dn.dnNumber} is ${cancelled ? 'cancelled' : 'back'}, but the stock could not be changed. Check Products.`, 'warning', 10000);
      else toast(cancelled ? `${dn.dnNumber} cancelled, stock put back` : `${dn.dnNumber} is back`, 'success');
      onChanged();
    } catch { toast('Could not change the debit note', 'error'); }
  };
  const remove = async (dn) => {
    if (!await confirmAction({
      title: `Delete ${dn.dnNumber}?`,
      message: 'It is removed for good, and its goods come back into stock. To keep its number in your records instead, use Cancel debit note.',
      confirmLabel: 'Delete', tone: 'danger',
    })) return;
    try {
      await deleteDebitNote(dn.id);
      let stockOk = true;
      try { await applyStockChanges(stockDelta(dn.stockApplied || {}, {})); } catch { stockOk = false; }
      toast(stockOk ? `${dn.dnNumber} deleted` : `${dn.dnNumber} deleted, but its stock could not be put back. Check Products.`, stockOk ? 'success' : 'warning');
      onChanged();
    } catch { toast('Could not delete the debit note', 'error'); }
  };

  const active = notes.filter(dn => !dn.cancelled).map(debitNoteTotals);
  const sum = (k) => active.reduce((s, t) => s + t[k], 0);

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Purchase returns (debit notes) <HelpButton title="Purchase returns (debit notes)" doc="purchases#purchase-returns" size={16} /></h3>
        <span className="text-muted" style={{ fontSize: '0.82rem' }}>Returned {formatCurrency(sum('total'))} · ITC taken back {formatCurrency(sum('tax') + sum('cess'))}</span>
      </div>
      {notes.length === 0 ? (
        <div className="empty-state">
          <RotateCcw size={48} />
          {/* v1.10.86 (#213) - the Returns tab is always there now: say how to make one. */}
          <p>No purchase returns yet. To send goods back, open a purchase bill's ⋯ menu and pick Return to supplier (debit note).</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: '800px' }}>
            <thead>
              <tr>
                <th>Date</th><th>Debit note</th><th>Supplier</th><th>Against bill</th>
                <th style={{ textAlign: 'right' }}>Taxable</th><th style={{ textAlign: 'right' }}>GST</th><th style={{ textAlign: 'right' }}>Total</th>
                <th>Status</th><th className="col-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {notes.map(dn => {
                const t = debitNoteTotals(dn);
                return (
                  <tr key={dn.id} style={dn.cancelled ? { opacity: 0.65 } : undefined}>
                    <td className="text-muted">{showDate(dn.date)}</td>
                    <td><span className="invoice-badge">{dn.dnNumber}</span></td>
                    <td className="font-medium">{dn.supplierName}</td>
                    <td className="text-muted">{dn.billNumber}{dn.billDate ? ` · ${showDate(dn.billDate)}` : ''}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(t.taxable)}</td>
                    <td style={{ textAlign: 'right' }} className="text-muted">{formatCurrency(t.tax + t.cess)}</td>
                    <td style={{ textAlign: 'right' }} className="font-bold">{formatCurrency(t.total)}</td>
                    <td><span className="type-badge">{dn.cancelled ? 'Cancelled' : 'Issued'}</span></td>
                    <td>
                      <div className="table-actions" style={{ justifyContent: 'center' }}>
                        <button className="icon-btn icon-btn-blue" onClick={() => downloadDebitNotePdf(dn, ownerProfile)} title="Download PDF" aria-label={`Download ${dn.dnNumber}`}><Download size={15} /></button>
                        <ActionsMenu label={`More actions for ${dn.dnNumber}`} items={[
                          { label: 'Print', icon: Printer, onClick: () => printDebitNote(dn, ownerProfile) },
                          { label: 'Cancel debit note', icon: Ban, tone: 'danger', onClick: () => setCancelled(dn, true), hidden: !!dn.cancelled },
                          { label: 'Undo cancel', icon: Undo2, onClick: () => setCancelled(dn, false), hidden: !dn.cancelled },
                          { label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => remove(dn) },
                        ]} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

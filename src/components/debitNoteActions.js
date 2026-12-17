import { formatCurrency, parseLocalDate, numberToWords, stockDelta } from '../utils';
import { debitNoteStock, debitNoteTotals, unmatchedLines } from '../utils/debitNotes';
import { purchaseLineTax } from '../utils/purchaseOrders';
import { getPrintSettings } from '../utils/printSettings';
import { getAllProducts, applyStockChanges, saveDebitNote } from '../store';
import { toast } from './toastApi';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const fmt = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function accentRGB(ps) {
  const hex = String(ps?.userColorsEnabled ? ps.pdfAccent || '' : '').replace('#', '');
  return /^[0-9a-f]{6}$/i.test(hex) ? [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) : [30, 64, 175];
}

// Saves a debit note and moves stock from what it did before (`prev`) to
// what it does now: a new or restored one takes the goods out, a cancelled
// one puts them back. The note is saved first, so a failed save moves nothing.
// Throws only when the note itself was not saved; a stock problem after it was
// saved comes back as stockOk: false (the caller reloads and warns, so a retry
// can never save the note twice). `unmatched` = returned lines with no product.
export async function saveDebitNoteWithStock(next, prev = null) {
  const products = await getAllProducts();
  const applied = debitNoteStock(next, products);
  const saved = await saveDebitNote({ ...next, stockApplied: applied });
  let stockOk = true;
  try { await applyStockChanges(stockDelta(prev?.stockApplied || {}, applied)); } catch { stockOk = false; }
  return { saved, stockOk, unmatched: unmatchedLines(next, products) };
}

// The debit note as an A4 PDF for the supplier: your business, the supplier,
// the bill it is against, the returned goods with their GST, and a signature.
async function buildDnPdf(dn, profile) {
  const { jsPDF } = await import('jspdf');
  const ps = getPrintSettings();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const L = 15, R = 195;
  const t = debitNoteTotals(dn);
  let y = 18;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(0);
  doc.text('DEBIT NOTE', R, y, { align: 'right' });
  doc.setFontSize(14);
  const nameLines = doc.splitTextToSize(profile?.businessName || dn.ownerName || '', 105);
  nameLines.forEach((line, i) => doc.text(line, L, y + i * 6));
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(80);
  let ly = y + Math.max(1, nameLines.length) * 6;
  [...doc.splitTextToSize(profile?.address || '', 105), profile?.state ? `State: ${profile.state}` : '',
    (profile?.gstin || dn.ownerGstin) ? `GSTIN: ${profile?.gstin || dn.ownerGstin}` : ''].filter(Boolean)
    .forEach(line => { doc.text(line, L, ly); ly += 4.5; });
  let ry = y + 8;
  doc.setFontSize(10); doc.setTextColor(0);
  [['Debit note No', dn.dnNumber || '-'], ['Date', showDate(dn.date) || '-'], ['Against bill No', dn.billNumber || '-'], ['Bill date', showDate(dn.billDate) || '-']]
    .forEach(([k, v]) => { doc.setFont('helvetica', 'normal'); doc.text(`${k}:`, R - 62, ry); doc.setFont('helvetica', 'bold'); doc.text(String(v), R, ry, { align: 'right' }); ry += 5; });
  y = Math.max(ly, ry) + 3;
  doc.setDrawColor(...accentRGB(ps)); doc.setLineWidth(0.5); doc.line(L, y, R, y); y += 7;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(100);
  doc.text('TO (SUPPLIER)', L, y); y += 5;
  doc.setFontSize(11); doc.setTextColor(0); doc.text(dn.supplierName || '-', L, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60);
  if (dn.supplierAddress) doc.splitTextToSize(dn.supplierAddress, 120).forEach(line => { doc.text(line, L, y); y += 4.5; });
  if (dn.supplierGstin) { doc.text(`GSTIN: ${dn.supplierGstin}`, L, y); y += 4.5; }
  doc.text(dn.interstate ? 'Inter-state supply (IGST)' : 'Within the state (CGST + SGST)', L, y); y += 6;
  if (dn.reason) { doc.setTextColor(0); doc.text(`Reason: ${dn.reason}`, L, y); y += 6; }
  y += 2;

  const cols = { n: L, d: L + 7, h: L + 82, q: L + 112, u: L + 114, r: L + 145, g: L + 160 };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(0);
  doc.text('#', cols.n, y); doc.text('Goods returned', cols.d, y); doc.text('HSN', cols.h, y);
  doc.text('Qty', cols.q, y, { align: 'right' }); doc.text('Unit', cols.u, y);
  doc.text('Rate', cols.r, y, { align: 'right' }); doc.text('GST%', cols.g, y, { align: 'right' });
  doc.text('Taxable', R, y, { align: 'right' });
  y += 2; doc.setLineWidth(0.2); doc.setDrawColor(150); doc.line(L, y, R, y); y += 5;
  doc.setFont('helvetica', 'normal');
  (dn.items || []).forEach((it, idx) => {
    const name = doc.splitTextToSize(String(it.name || '-'), 72);
    const rowH = Math.max(6, name.length * 4.5);
    if (y + rowH > 270) { doc.addPage(); y = 20; }
    doc.text(String(idx + 1), cols.n, y);
    name.forEach((line, i) => doc.text(line, cols.d, y + i * 4.5));
    doc.text(String(it.hsn || '-'), cols.h, y);
    doc.text(String(it.quantity || 0), cols.q, y, { align: 'right' });
    doc.text(String(it.unit || ''), cols.u, y);
    doc.text(fmt(it.rate), cols.r, y, { align: 'right' });
    doc.text(`${Number(it.taxPercent) || 0}%`, cols.g, y, { align: 'right' });
    // v1.10.85 (#171) - after its discount, as on the bill.
    doc.text(fmt(purchaseLineTax(it).amount), R, y, { align: 'right' });
    y += rowH;
  });

  if (y > 225) { doc.addPage(); y = 20; }
  y += 2; doc.setDrawColor(...accentRGB(ps)); doc.setLineWidth(0.4); doc.line(L + 100, y, R, y); y += 6;
  doc.setFontSize(9); doc.setTextColor(60);
  [['Taxable value', t.taxable], ...(dn.interstate ? [['IGST', t.igst]] : [['CGST', t.cgst], ['SGST', t.sgst]]), ...(t.cess > 0.005 ? [['Cess', t.cess]] : [])]
    .forEach(([k, v]) => { doc.text(k, L + 100, y); doc.text(fmt(v), R, y, { align: 'right' }); y += 5; });
  doc.setDrawColor(0); doc.setLineWidth(0.5); doc.line(L + 100, y - 2, R, y - 2); y += 4;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(0);
  doc.text('TOTAL DEBIT (INR)', L + 100, y); doc.text(fmt(t.total), R, y, { align: 'right' }); y += 6;
  doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(80);
  doc.splitTextToSize(numberToWords(t.total), R - L).forEach(line => { doc.text(line, L, y); y += 4.2; });
  y += 3;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(40);
  doc.splitTextToSize(`We have returned the goods above against your bill ${dn.billNumber || ''}${dn.billDate ? ` dated ${showDate(dn.billDate)}` : ''}, and debited your account with ${formatCurrency(t.total)}. Please issue your credit note for it.`, R - L)
    .forEach(line => { doc.text(line, L, y); y += 4.5; });
  if (dn.note) doc.splitTextToSize(`Note: ${dn.note}`, R - L).forEach(line => { y += 0.5; doc.text(line, L, y); y += 4.5; });
  if (dn.cancelled) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(40); doc.setTextColor(220, 38, 38);
    doc.text('CANCELLED', 105, 150, { align: 'center', angle: 20 });
  }
  if (y > 250) { doc.addPage(); y = 20; }
  const sy = Math.max(y + 8, 252);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(0);
  doc.text(`For ${profile?.businessName || dn.ownerName || ''}`, R, sy, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text('Authorised signatory', R, sy + 22, { align: 'right' });
  return doc;
}
const pdfName = (dn) => `${String(dn.dnNumber || 'Debit-note').replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
export async function downloadDebitNotePdf(dn, profile) {
  try { (await buildDnPdf(dn, profile)).save(pdfName(dn)); }
  catch (err) { console.error('Debit note PDF failed:', err); toast('Could not make the PDF', 'error'); }
}
export async function printDebitNote(dn, profile) {
  try {
    const doc = await buildDnPdf(dn, profile);
    doc.autoPrint();
    if (!window.open(doc.output('bloburl'), '_blank')) doc.save(pdfName(dn));
  } catch (err) { console.error('Debit note print failed:', err); toast('Could not make the PDF', 'error'); }
}



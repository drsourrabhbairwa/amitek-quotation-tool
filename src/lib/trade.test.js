import { describe, it, expect } from 'vitest';
import { blankTradeDoc, computeTradeTotals, tradeHsnSummary, wordsFor, financialYear, tradeRefNo, sellerOf, defaultTradeSettings, convertTradeDoc, panFromGstin, counterKey, reconcileTradeSettings } from './trade';

const S = defaultTradeSettings();
const line = (o) => ({ id: Math.random().toString(36), name: 'x', hsn: '', qty: 0, rate: 0, gstPercent: 18, unit: 'Kg', ...o });

describe('trade documents', () => {
  it('reproduces the Toluene invoice: 688 kg x ₹120, CGST+SGST 9% each, round off 0.20', () => {
    const q = { ...blankTradeDoc('invoice', S, 'aipl_jpr'), lines: [line({ name: 'Toluene', hsn: '29023000', qty: 688, rate: 120 })] };
    q.client.state = 'Rajasthan';
    const t = computeTradeTotals(q);
    expect(t.subtotal).toBe(82560);
    expect(t.gstBreakup).toMatchObject({ mode: 'cgst_sgst', cgst: 7430.4, sgst: 7430.4 });
    expect(t.grand).toBe(97421);
    expect(t.roundOff).toBeCloseTo(0.2);
    expect(wordsFor(t.grand)).toBe('Indian Rupees Ninety Seven Thousand Four Hundred Twenty One Only');
    expect(wordsFor(t.gst)).toBe('Indian Rupees Fourteen Thousand Eight Hundred Sixty and Eighty Paise Only');
  });

  it('charges IGST when the goods go to another state (Mundra unit selling to Rajasthan, or Jaipur to Gujarat)', () => {
    const q = { ...blankTradeDoc('proforma', S, 'aipl_mun'), lines: [line({ name: 'Glass Beads', hsn: '7018', qty: 10000, rate: 39.5 })] };
    q.client.state = 'Rajasthan';
    let t = computeTradeTotals(q);
    expect(t.interstate).toBe(true);
    expect(t.gstBreakup).toMatchObject({ mode: 'igst', igst: 71100 });
    expect(t.grand).toBe(466100);
    // shipped to the seller's own state: CGST+SGST, whatever the buyer's billing state
    t = computeTradeTotals({ ...q, consigneeSame: false, consignee: { ...q.consignee, state: 'Gujarat' } });
    expect(t.interstate).toBe(false);
  });

  it('mixed GST rates are taxed per line; taxable freight takes the highest rate; non-taxable charges are added after tax', () => {
    const q = { ...blankTradeDoc('quotation', S), lines: [line({ qty: 100, rate: 10, gstPercent: 5, hsn: 'A' }), line({ qty: 100, rate: 10, gstPercent: 18, hsn: 'B' })],
      charges: [{ id: 'f', label: 'Freight', amount: 500, taxable: true }, { id: 'i', label: 'Insurance', amount: 100, taxable: false }] };
    q.client.state = 'Rajasthan';
    const t = computeTradeTotals(q);
    expect(t.taxRows.map(r => [r.rate, r.taxable])).toEqual([[5, 1000], [18, 1500]]);
    expect(t.gst).toBeCloseTo(50 + 270);
    expect(t.grand).toBe(Math.round(2000 + 500 + 320 + 100));
    const h = tradeHsnSummary(q);
    expect(h.rows.map(r => r.hsn)).toEqual(['A', 'B', 'Other charges']);
    expect(h.total.tax).toBeCloseTo(t.gst);
  });

  it('line discount reduces the amount', () => {
    const q = { ...blankTradeDoc('quotation', S), lines: [line({ qty: 10, rate: 100, discount: 10, gstPercent: 0 })] };
    expect(computeTradeTotals(q).subtotal).toBe(900);
  });

  it('export under LUT: USD, no GST, freight added, cents kept, words in dollars', () => {
    const q = { ...blankTradeDoc('export', S), lines: [line({ qty: 1, unit: 'MT', rate: 1022.15 }), line({ qty: 0.5, unit: 'MT', rate: 655 })], charges: [{ id: 'o', label: 'Ocean Freight', amount: 2450, taxable: true }] };
    expect(q.currency).toBe('USD');
    expect(q.sellerKey).toBe('aipl_mun');
    const t = computeTradeTotals(q);
    expect(t.gst).toBe(0);
    expect(t.grand).toBeCloseTo(1022.15 + 327.5 + 2450);
    expect(wordsFor(3799.65, 'USD')).toBe('US Dollars Three Thousand Seven Hundred Ninety Nine and Sixty Five Cents Only');
  });

  it('numbers by financial year and seller; PAN from GSTIN; one counter per seller and type', () => {
    expect(financialYear('13-12-2026').label).toBe('26-27');
    expect(financialYear('15-02-2027').label).toBe('26-27');
    expect(financialYear('01-04-2027').label).toBe('27-28');
    expect(tradeRefNo(sellerOf(S, 'aipl_mun'), 'invoice', 7, '13-12-2026')).toBe('AIPL/MUN/INV/26-27/007');
    expect(panFromGstin('08AALCA8782F1Z8')).toBe('AALCA8782F');
    expect(counterKey('invoice', 'app')).toBe('invoice:app');
  });

  it('converting a quotation to a tax invoice keeps buyer and lines but starts a new, unnumbered document', () => {
    const q = { ...blankTradeDoc('quotation', S), refNo: 'AIPL/JPR/QTN/26-27/001', lines: [line({ qty: 5, rate: 2 })] };
    q.client.name = 'ABC Ltd';
    const inv = convertTradeDoc(q, 'invoice', S);
    expect(inv.docType).toBe('invoice');
    expect(inv.refNo).toBe('');
    expect(inv.id).not.toBe(q.id);
    expect(inv.client.name).toBe('ABC Ltd');
    expect(inv.lines[0].id).not.toBe(q.lines[0].id);
    expect(inv.convertedFromRefNo).toBe('AIPL/JPR/QTN/26-27/001');
  });

  it('saved settings keep edits and gain new defaults', () => {
    const r = reconcileTradeSettings({ sellers: [{ key: 'app', gstin: 'EDITED' }], templates: { invoice: { payment: '30 days' } } });
    expect(r.sellers[0].gstin).toBe('EDITED');
    expect(r.sellers[0].legalName).toBe('APP PAINTS CHEMICALS PRIVATE LIMITED');
    expect(r.templates.invoice.payment).toBe('30 days');
    expect(r.templates.tpm.payment).toBeTruthy();
  });
});

import { marginCheck, shipmentTotals, paymentStatus, receivables, dueDateOf, isExportType } from './trade';

describe('margin check', () => {
  it('flags a loss, a low margin and a missing cost; converts dollar prices at the document rate', () => {
    const q = { ...blankTradeDoc('quotation', S), lines: [
      line({ id: 'a', name: 'Toluene', qty: 100, rate: 120, cost: 100 }),        // 2,000 on 12,000 = 16.7% ok
      line({ id: 'b', name: 'Beads', qty: 100, rate: 39.5, cost: 37 }),          // 250 on 3,950 = 6.3% low
      line({ id: 'c', name: 'Xylene', qty: 10, rate: 90, cost: 95 }),            // loss
      line({ id: 'd', name: 'No cost', qty: 10, rate: 50 }),
      line({ id: 'e', name: 'Disc', qty: 100, rate: 100, discount: 10, cost: 85 }), // sells 9,000, cost 8,500 = 5.6% low
    ] };
    const m = marginCheck(q, 10);
    expect(m.lines.map(l => l.level)).toEqual(['ok', 'low', 'loss', 'unknown', 'low']);
    expect(m.lines[0].pct).toBe(16.7);
    expect(m.lines[2].margin).toBe(-50);
    expect(m.loss).toBe(true);
    expect(m.missing).toBe(1);
    expect(m.sell).toBe(12000 + 3950 + 900 + 9000);
    const ex = { ...blankTradeDoc('export', S), lines: [line({ qty: 1000, rate: 0.62, cost: 39.5 })] };
    ex.export.exchangeRate = 84;
    expect(marginCheck(ex).lines[0]).toMatchObject({ sell: 52080, cost: 39500, level: 'ok' });
    ex.export.exchangeRate = '';
    expect(marginCheck(ex)).toMatchObject({ noRate: true });
  });
});

describe('export shipping documents', () => {
  it('Commercial Invoice and Packing List are export documents in USD with no GST under LUT', () => {
    for (const t of ['commercial', 'packing']) {
      const d = blankTradeDoc(t, S);
      expect(isExportType(t)).toBe(true);
      expect(d.currency).toBe('USD');
      expect(d.sellerKey).toBe('aipl_mun');
      expect(computeTradeTotals({ ...d, lines: [line({ qty: 10, rate: 2 })] }).gst).toBe(0);
    }
  });
  it('works out packages and net/gross weight; typed weights win', () => {
    const q = { lines: [
      line({ qty: 20000, unit: 'Kg', packCount: 800, packType: 'Bag', grossWeight: 20160 }),
      line({ qty: 2, unit: 'MT', packCount: 10, packType: 'Drum' }),
      line({ qty: 50, unit: 'Pcs', packCount: 2, packType: 'Box', netWeight: 30, grossWeight: 33 }),
    ] };
    expect(shipmentTotals(q)).toEqual({ packages: 812, byType: { Bag: 800, Drum: 10, Box: 2 }, net: 22030, gross: 22193 });
  });
  it('Export PI turns into a Commercial Invoice (keeping money received) and a Packing List', () => {
    const ex = { ...blankTradeDoc('export', S), id: 'ex1', refNo: 'AIPL/MUN/EXP/26-27/001', payments: [{ id: 'p', amount: 5000, date: '2026-12-10' }], lines: [line({ qty: 1 })] };
    ex.export.portDischarge = 'San Antonio';
    const ci = convertTradeDoc(ex, 'commercial', S);
    expect(ci).toMatchObject({ docType: 'commercial', currency: 'USD', convertedFromId: 'ex1' });
    expect(ci.export.portDischarge).toBe('San Antonio');
    expect(ci.payments).toHaveLength(1);
    expect(convertTradeDoc(ex, 'packing', S).payments).toHaveLength(0);
    expect(tradeRefNo(sellerOf(S, 'aipl_mun'), 'packing', 3, '01-05-2026')).toBe('AIPL/MUN/PL/26-27/003');
  });
});

describe('payments', () => {
  const inv = (o = {}) => {
    const d = { ...blankTradeDoc('invoice', S, 'aipl_jpr'), refNo: 'X/1', date: '01-12-2026', lines: [line({ qty: 688, rate: 120 })], ...o };
    d.client.state = 'Rajasthan';
    return d;
  };
  it('due date is the bill date plus credit days', () => {
    expect(dueDateOf(inv())).toBe('01-12-2026');
    expect(dueDateOf(inv({ meta: { ...inv().meta, creditDays: 30 } }))).toBe('31-12-2026');
    expect(dueDateOf(inv({ date: '15-01-2027', meta: { ...inv().meta, creditDays: '45' } }))).toBe('01-03-2027');
  });
  it('balance, part payment and overdue days', () => {
    const today = new Date(2026, 11, 13);
    let p = paymentStatus(inv(), today);
    expect(p).toMatchObject({ grand: 97421, received: 0, balance: 97421, state: 'unpaid', overdue: true, daysLate: 12 });
    p = paymentStatus(inv({ meta: { ...inv().meta, creditDays: 30 }, payments: [{ amount: 50000 }, { amount: '7421' }] }), today);
    expect(p).toMatchObject({ received: 57421, balance: 40000, state: 'part', overdue: false });
    p = paymentStatus(inv({ payments: [{ amount: 97421 }] }), today);
    expect(p).toMatchObject({ state: 'paid', balance: 0, overdue: false });
    expect(paymentStatus(inv({ payments: [{ amount: 98000 }] }), today).extra).toBe(579);
  });
  it('money to collect: a PI stops counting once invoiced; closed and paid bills are left out; ₹ and $ apart', () => {
    const today = new Date(2026, 11, 13);
    const pi = { ...inv(), id: 'pi1', docType: 'proforma' };
    const billOfPi = { ...inv(), id: 'in1', convertedFromId: 'pi1', payments: [{ amount: 20000 }] };
    const other = { ...inv(), id: 'in2', meta: { ...inv().meta, creditDays: 30 } };
    const closed = { ...inv(), id: 'in3', collectionClosed: true };
    const paid = { ...inv(), id: 'in4', payments: [{ amount: 97421 }] };
    const draft = { ...inv(), id: 'in5', refNo: '' };
    const quote = { ...inv(), id: 'q1', docType: 'quotation' };
    const ex = { ...blankTradeDoc('export', S), id: 'ex1', refNo: 'E/1', date: '01-12-2026', lines: [line({ qty: 1000, rate: 0.62 })] };
    const r = receivables([pi, billOfPi, other, closed, paid, draft, quote, ex], today);
    expect(r.rows.map(x => x.doc.id)).toEqual(['in1', 'ex1', 'in2']);
    expect(r.totals.INR).toEqual({ balance: 77421 + 97421, overdue: 77421, count: 2 });
    expect(r.totals.USD).toEqual({ balance: 620, overdue: 620, count: 1 });
  });
});

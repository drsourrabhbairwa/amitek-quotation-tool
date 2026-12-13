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

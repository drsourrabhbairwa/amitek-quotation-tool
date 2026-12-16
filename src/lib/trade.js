/* ============================================================
   TRADE & MANUFACTURING DIVISION ("tr")
   Bulk supply (raw materials, packed products) and third-party
   manufacturing, sold under either Amitek Infra Pvt. Ltd. (Jaipur or
   Mundra unit) or APP Paints Chemicals Pvt. Ltd. — the "seller" switch.
   Five document types share one line-item model (product, HSN, packing,
   quantity, unit, rate, GST %):
     quotation · proforma · invoice (tax invoice) · export (export PI, USD)
     · tpm (third-party manufacturing quotation)
   Pure functions only; the screens live in components/trade/.
   ============================================================ */
import { uid, todayStr } from './ids';

export const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };

export const DOC_TYPES = {
  quotation: { key: 'quotation', label: 'Quotation', title: 'QUOTATION', code: 'QTN' },
  proforma: { key: 'proforma', label: 'Proforma Invoice', title: 'PROFORMA INVOICE', code: 'PI' },
  invoice: { key: 'invoice', label: 'Tax Invoice', title: 'TAX INVOICE', code: 'INV' },
  export: { key: 'export', label: 'Export Proforma', title: 'EXPORT PROFORMA INVOICE', code: 'EXP' },
  tpm: { key: 'tpm', label: 'Manufacturing Quote', title: 'THIRD-PARTY MANUFACTURING QUOTATION', code: 'TPM' },
  commercial: { key: 'commercial', label: 'Commercial Invoice', title: 'COMMERCIAL INVOICE', code: 'CI' },
  packing: { key: 'packing', label: 'Packing List', title: 'PACKING LIST', code: 'PL' },
};
export const DOC_ORDER = ['quotation', 'proforma', 'invoice', 'tpm', 'export', 'commercial', 'packing'];
/** Export documents: priced in USD, no GST under LUT, export bank, shipping details. */
export const EXPORT_TYPES = ['export', 'commercial', 'packing'];
export const isExportType = (t) => EXPORT_TYPES.includes(t);
/** Documents that ask the buyer for money, so payments can be recorded against them. */
export const BILL_TYPES = ['proforma', 'invoice', 'export', 'commercial'];
/** Documents whose credit days and due date matter. */
export const PAYMENT_MODES = ['NEFT / RTGS', 'UPI', 'Cheque', 'Cash', 'Bank transfer (TT)', 'Letter of Credit', 'Other'];
/** Which documents each one can be turned into (a new, separately numbered document). */
export const CONVERSIONS = {
  quotation: ['proforma', 'invoice'],
  tpm: ['proforma', 'invoice'],
  proforma: ['invoice'],
  invoice: [],
  export: [],
};

export const UNITS = ['Kg', 'MT', 'Ltr', 'Pcs', 'Box', 'Bag', 'Drum', 'Bucket', 'Carton', 'Set', 'Nos'];
export const PACK_TYPES = ['Bag', 'Drum', 'Bucket', 'Box', 'Carton', 'Can', 'Jar', 'Pail', 'IBC', 'Tanker', 'Loose'];
export const INCOTERMS = ['FOB', 'CIF', 'CFR', 'EXW', 'FCA', 'CPT', 'DAP'];

const AIPL_DOMESTIC_BANK = {
  bankName: 'Union Bank of India', accountHolder: 'AMITEK INFRA PRIVATE LIMITED', accountNo: '510605010060596',
  ifsc: 'UBIN0551066', branch: 'SSI Finance Branch, Jaipur - 302017', swift: '', accountType: 'Current Account',
};
const AIPL_EXPORT_BANK = {
  bankName: 'Union Bank of India', accountHolder: 'AMITEK INFRA PRIVATE LIMITED', accountNo: '510601010034650',
  ifsc: 'UBIN0551066', branch: 'MSME Branch, Avas Vikas Sansthan Premises, JLN Marg, Jawahar Circle, Malviya Nagar, Jaipur - 302017',
  swift: 'UBININBBOJP', accountType: 'Current Account',
};

/** Starting seller profiles. Every field is editable in Settings. */
export const DEFAULT_SELLERS = [
  {
    key: 'aipl_jpr', company: 'Amitek Infra', unit: 'Jaipur', legalName: 'AMITEK INFRA PRIVATE LIMITED',
    address: '148, Gautam Marg, Kasturba Nagar, Nirman Nagar, Jaipur - 302019, Rajasthan, India',
    gstin: '08AALCA8782F1Z8', state: 'Rajasthan', stateCode: '08', cin: '', iec: '1314020978',
    phone: '+91 93528 50707', email: 'sales@amitekinfra.com', website: 'www.amitekinfra.com',
    prefix: 'AIPL/JPR', bank: { ...AIPL_DOMESTIC_BANK }, exportBank: { ...AIPL_EXPORT_BANK },
  },
  {
    key: 'aipl_mun', company: 'Amitek Infra', unit: 'Mundra', legalName: 'AMITEK INFRA PRIVATE LIMITED',
    address: 'R S No. 234/1, Plot No. 1, Industrial Land, Mundra, Village Ratadiya, Kutch, Gujarat - 370410, India',
    gstin: '24AALCA8782F1ZE', state: 'Gujarat', stateCode: '24', cin: '', iec: '1314020978',
    phone: '+91 93528 50707', email: 'sales@amitekinfra.com', website: 'www.amitekinfra.com',
    prefix: 'AIPL/MUN', bank: { ...AIPL_DOMESTIC_BANK }, exportBank: { ...AIPL_EXPORT_BANK },
  },
  {
    key: 'app', company: 'APP Paints Chemicals', unit: 'Jaipur', legalName: 'APP PAINTS CHEMICALS PRIVATE LIMITED',
    address: 'AMITEK TOWER, 14/120, Main 100 Feet Shipra Path Road, Mansarovar, Jaipur - 302020, Rajasthan, India',
    gstin: '08AAUCA9834F1Z4', state: 'Rajasthan', stateCode: '08', cin: '', iec: '',
    phone: '+91 93528 50707', email: 'sales@amitekinfra.com', website: 'www.apppaintchemicals.com',
    prefix: 'APP', bank: {
      bankName: 'Union Bank of India', accountHolder: 'APP PAINTS CHEMICALS PRIVATE LIMITED', accountNo: '510605010060598',
      ifsc: 'UBIN0551066', branch: 'SSI Finance Branch, Jaipur', swift: '', accountType: 'Current Account',
    },
    exportBank: { bankName: '', accountHolder: '', accountNo: '', ifsc: '', branch: '', swift: '', accountType: '' },
  },
];

const DOMESTIC_TERMS = [
  { title: 'Terms & Conditions', content: '1. Goods once sold will not be taken back.\n2. Interest @ 18% p.a. will be charged if payment is not made by the due date.\n3. Please check the material on delivery; claims after use will not be accepted.\n4. For industrial use only.\n5. Subject to Jaipur jurisdiction only.' },
];
const EXPORT_DECLARATION = [{ title: 'Declaration', content: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.' }];
const DEFAULT_TEMPLATES = {
  quotation: { validity: '15 days from the date of this quotation', payment: '100% advance against Proforma Invoice', delivery: 'Within 7 days of receiving the advance', terms: [{ title: 'Terms & Conditions', content: '1. Prices are ex-works unless a destination is mentioned.\n2. GST extra as applicable.\n3. Freight, loading and unloading as mentioned; otherwise extra at actuals.\n4. Prices may change with raw material prices after the validity date.\n5. Subject to Jaipur jurisdiction only.' }] },
  proforma: { validity: '', payment: '100% advance against this Proforma Invoice, or 30 days credit against a Bank Guarantee', delivery: 'Prompt, after receipt of payment', terms: DOMESTIC_TERMS },
  invoice: { validity: '', payment: 'As agreed', delivery: '', terms: DOMESTIC_TERMS },
  export: { validity: '', payment: 'To be agreed with the buyer', delivery: 'Dispatch of material: prompt', terms: EXPORT_DECLARATION },
  commercial: { validity: '', payment: 'As per the Proforma Invoice', delivery: '', terms: EXPORT_DECLARATION },
  packing: { validity: '', payment: '', delivery: '', terms: [{ title: 'Declaration', content: 'We declare that the packing details shown above are true and correct.' }] },
  tpm: { validity: '30 days', payment: '50% advance with the purchase order, balance before dispatch', delivery: 'Trial batch in 7–10 days; regular batches in 15–20 days after approval', terms: [
    { title: 'Manufacturing Terms', content: '1. The formulation is developed and made by us to the agreed specification; the client approves a trial batch before regular production.\n2. Packing material, labels and artwork with the client\'s brand are supplied or approved by the client.\n3. Minimum order quantity (MOQ) applies per batch as shown above.\n4. Raw material price changes above 5% will be shared before the next batch.\n5. Both parties keep the formulation and business details confidential.' },
    { title: 'Commercial Terms', content: '1. GST extra as applicable.\n2. Freight extra unless mentioned.\n3. Subject to Jaipur jurisdiction only.' },
  ] },
};

export function defaultTradeSettings() {
  return {
    sellers: DEFAULT_SELLERS.map(s => ({ ...s, bank: { ...s.bank }, exportBank: { ...s.exportBank } })),
    defaultSellerKey: 'aipl_jpr',
    templates: JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)),
    signatory: { name: '', role: 'Authorised Signatory' },
    signatureImageDataUrl: null,
    defaultGstPercent: 18,
    logoVariant: 'red', // 'red' or 'black' AMITEK logo on documents
    minMarginPercent: 10, // margin check warns below this (internal, never printed)
    usdRate: 84,
    footer: 'AMITEK IS A GOVT RECOGNISED MANUFACTURER & STAR EXPORT HOUSE FOR SPECIALITY COATINGS',
  };
}

export function reconcileTradeSettings(saved) {
  const d = defaultTradeSettings();
  if (!saved || typeof saved !== 'object') return d;
  const sellers = Array.isArray(saved.sellers) && saved.sellers.length ? saved.sellers.map(s => {
    const base = d.sellers.find(x => x.key === s.key) || d.sellers[0];
    return { ...base, ...s, bank: { ...base.bank, ...(s.bank || {}) }, exportBank: { ...base.exportBank, ...(s.exportBank || {}) } };
  }) : d.sellers;
  const templates = { ...d.templates };
  Object.keys(saved.templates || {}).forEach(k => { templates[k] = { ...d.templates[k], ...saved.templates[k] }; });
  return { ...d, ...saved, sellers, templates, signatory: { ...d.signatory, ...(saved.signatory || {}) } };
}

export const sellerOf = (settings, key) => {
  const list = (settings && settings.sellers) || DEFAULT_SELLERS;
  return list.find(s => s.key === key) || list[0];
};
/** PAN is characters 3–12 of a GSTIN. */
export const panFromGstin = (g) => (/^\d{2}([A-Z]{5}\d{4}[A-Z])/.exec(String(g || '').toUpperCase()) || [])[1] || '';

/** Indian financial year label for a dd-mm-yyyy date: 13-12-2026 → { start: 2026, label: '26-27' }. */
export function financialYear(dateStr) {
  const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(String(dateStr || ''));
  const d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date();
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { start, label: `${String(start).slice(2)}-${String(start + 1).slice(2)}` };
}
export function tradeRefNo(seller, docType, number, dateStr) {
  const fy = financialYear(dateStr);
  return `${seller.prefix || 'AMK'}/${DOC_TYPES[docType].code}/${fy.label}/${String(number).padStart(3, '0')}`;
}
/** Counter series key: each seller (each GSTIN) and each document type numbers on its own, as GST invoices must. */
export const counterKey = (docType, sellerKey) => `${docType}:${sellerKey}`;

export function blankTradeLine(gstPercent = 18) {
  return { id: uid('tl'), productId: null, name: '', spec: '', hsn: '', packSize: '', packUnit: 'Kg', packType: 'Bag', packCount: '', qty: '', unit: 'Kg', rate: '', discount: '', gstPercent, moq: '', leadTime: '', cost: '', netWeight: '', grossWeight: '' };
}
export function productToLine(p, currency = 'INR', fallbackGst = 18) {
  return {
    ...blankTradeLine(p.gstPercent ?? fallbackGst), productId: p.id, name: p.name || '', spec: p.spec || '', hsn: p.hsn || '',
    packSize: p.packSize ?? '', packUnit: p.unit || 'Kg', packType: p.packType || 'Bag', unit: p.unit || 'Kg',
    rate: currency === 'USD' ? (p.rateUsd ?? '') : (p.rate ?? ''), moq: p.moq || '', cost: p.cost ?? '',
  };
}
export function blankProduct() {
  return { id: uid('prd'), name: '', spec: '', hsn: '', packType: 'Bag', packSize: 25, unit: 'Kg', rate: '', rateUsd: '', cost: '', gstPercent: 18, moq: '', category: '' };
}

const party = () => ({ name: '', contact: '', address: '', phone: '', email: '', state: '', stateCode: '', gstin: '', country: 'India' });

export function blankTradeDoc(docType = 'quotation', settings, sellerKey) {
  const s = settings || defaultTradeSettings();
  const seller = sellerOf(s, sellerKey || (isExportType(docType) ? 'aipl_mun' : s.defaultSellerKey));
  const tpl = s.templates[docType] || {};
  const isExport = isExportType(docType);
  return {
    id: uid('trd'), kind: 'trade', refNo: '', division: 'tr', docType, date: todayStr(),
    sellerKey: seller.key, seller: JSON.parse(JSON.stringify(seller)),
    currency: isExport ? 'USD' : 'INR',
    client: party(), consigneeSame: true, consignee: party(),
    placeOfSupply: '',
    meta: {
      validity: tpl.validity || '', paymentTerms: tpl.payment || '', deliveryTerms: tpl.delivery || '',
      buyerOrderNo: '', buyerOrderDate: '', dispatchThrough: '', vehicleNo: '', ewayBill: '', destination: '', lrNo: '', otherRef: '',
      creditDays: '',
    },
    export: {
      incoterm: 'FOB', portLoading: 'Mundra, India', portDischarge: '', finalDestination: '', countryOrigin: 'India', countryDestination: '',
      preCarriage: '', placeOfReceipt: 'Mundra (India)', vessel: '', lut: true, lutNo: '', exchangeRate: s.usdRate || '',
      shippingBillNo: '', shippingBillDate: '', blNo: '', containerNo: '', sealNo: '', marks: '',
    },
    payments: [], collectionClosed: false,
    lines: [],
    charges: [],
    showDiscount: false,
    terms: (tpl.terms || []).map(t => ({ ...t, id: uid('tt') })),
    signatory: { ...s.signatory },
    signatureImageDataUrl: s.signatureImageDataUrl || null,
    footer: s.footer,
    logoVariant: s.logoVariant || 'red',
    notes: '',
    convertedFromId: null, convertedFromRefNo: null, convertedFromType: null,
    createdAt: Date.now(), updatedAt: Date.now(),
  };
}

/** A new, separately numbered document made from an existing one (Quotation → Proforma → Tax Invoice). */
export function convertTradeDoc(src, toType, settings) {
  const fresh = blankTradeDoc(toType, settings, src.sellerKey);
  return {
    ...fresh,
    sellerKey: src.sellerKey, seller: JSON.parse(JSON.stringify(src.seller)),
    currency: src.currency, client: { ...src.client }, consigneeSame: src.consigneeSame, consignee: { ...src.consignee },
    placeOfSupply: src.placeOfSupply, export: { ...src.export },
    meta: { ...fresh.meta, buyerOrderNo: src.meta?.buyerOrderNo || '', buyerOrderDate: src.meta?.buyerOrderDate || '', destination: src.meta?.destination || '', paymentTerms: src.meta?.paymentTerms || fresh.meta.paymentTerms, deliveryTerms: src.meta?.deliveryTerms || fresh.meta.deliveryTerms, creditDays: src.meta?.creditDays || '' },
    // Money already received against the Proforma moves with it to the bill that replaces it.
    payments: (['invoice', 'commercial'].includes(toType) && BILL_TYPES.includes(src.docType)) ? (src.payments || []).map(p => ({ ...p })) : [],
    lines: (src.lines || []).map(l => ({ ...l, id: uid('tl') })),
    charges: (src.charges || []).map(c => ({ ...c, id: uid('tc') })),
    showDiscount: src.showDiscount,
    convertedFromId: src.id, convertedFromRefNo: src.refNo || null, convertedFromType: src.docType,
  };
}

/** Older saved trade documents gain any field added later. */
export function reconcileTradeDoc(q, settings) {
  const b = blankTradeDoc(q.docType || 'quotation', settings, q.sellerKey);
  return {
    ...b, ...q,
    client: { ...b.client, ...(q.client || {}) }, consignee: { ...b.consignee, ...(q.consignee || {}) },
    meta: { ...b.meta, ...(q.meta || {}) }, export: { ...b.export, ...(q.export || {}) },
    seller: q.seller || b.seller, lines: (q.lines || []).map(l => ({ cost: '', netWeight: '', grossWeight: '', ...l })), charges: q.charges || [], terms: q.terms || b.terms,
    payments: Array.isArray(q.payments) ? q.payments : [],
  };
}

export const lineAmount = (l) => {
  const gross = num(l.qty) * num(l.rate);
  return gross - gross * Math.min(Math.max(num(l.discount), 0), 100) / 100;
};

const r2 = (v) => Math.round(v * 100) / 100;

/** Place of supply = where the goods go: the consignee's state when shipped elsewhere, else the buyer's. */
export function placeOfSupply(q) {
  if ((q.placeOfSupply || '').trim()) return q.placeOfSupply.trim();
  const p = q.consigneeSame === false ? q.consignee : q.client;
  return ((p && p.state) || '').trim();
}

/**
 * Totals for a trade document. GST is worked out per line at that line's
 * rate (different products can carry 5%, 12%, 18%, 28%), CGST+SGST when the
 * place of supply is the seller's own state, IGST otherwise. Taxable extra
 * charges (freight, packing) take the highest GST rate in the document,
 * as GST treats them as part of the supply. Export documents carry no GST
 * when shipped under LUT. INR totals are rounded to the rupee (round-off
 * line), USD to cents.
 * Returns the same keys calc.computeTotals does, so the dashboard, history
 * and client screens work unchanged.
 */
export function computeTradeTotals(q) {
  const isExport = isExportType(q.docType);
  const usd = q.currency === 'USD';
  const lines = (q.lines || []).map(l => ({ ...l, amount: lineAmount(l) }));
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const charges = (q.charges || []).map(c => ({ ...c, amount: num(c.amount) }));
  const taxableCharges = charges.filter(c => c.taxable !== false).reduce((s, c) => s + c.amount, 0);
  const otherCharges = charges.filter(c => c.taxable === false).reduce((s, c) => s + c.amount, 0);
  const noTax = isExport ? (q.export?.lut !== false) : false;
  const sellerState = ((q.seller && q.seller.state) || '').trim().toLowerCase();
  const pos = placeOfSupply(q).toLowerCase();
  const interstate = isExport || (pos.length > 0 && sellerState.length > 0 && pos !== sellerState);

  const byRate = new Map();
  const addTaxable = (rate, value) => { const k = num(rate); byRate.set(k, (byRate.get(k) || 0) + value); };
  lines.forEach(l => addTaxable(noTax ? 0 : l.gstPercent, l.amount));
  const maxRate = noTax ? 0 : lines.reduce((m, l) => Math.max(m, num(l.gstPercent)), 0) || num(q.defaultGst ?? 18);
  if (taxableCharges) addTaxable(maxRate, taxableCharges);

  const taxRows = [...byRate.entries()].filter(([, v]) => Math.abs(v) > 0.004).sort((a, b) => a[0] - b[0]).map(([rate, taxable]) => {
    const tax = r2(taxable * rate / 100);
    return interstate
      ? { rate, taxable: r2(taxable), igst: tax, cgst: 0, sgst: 0, tax }
      : { rate, taxable: r2(taxable), igst: 0, cgst: r2(tax / 2), sgst: r2(tax - r2(tax / 2)), tax };
  });
  const gst = taxRows.reduce((s, r) => s + r.tax, 0);
  const taxableBase = subtotal + taxableCharges;
  const raw = taxableBase + gst + otherCharges;
  const grand = usd ? r2(raw) : Math.round(raw);
  const roundOff = usd ? 0 : r2(grand - raw);

  const qtyByUnit = {};
  lines.forEach(l => { if (num(l.qty)) qtyByUnit[l.unit || ''] = (qtyByUnit[l.unit || ''] || 0) + num(l.qty); });

  return {
    lines, subtotal: r2(subtotal), discountAmount: 0, extraChargesTotal: r2(taxableCharges + otherCharges), taxableCharges: r2(taxableCharges), otherCharges: r2(otherCharges),
    taxableBase: r2(taxableBase), gst: r2(gst), grand, roundOff, currency: usd ? 'USD' : 'INR', noTax, interstate, taxRows, qtyByUnit,
    gstBreakup: interstate
      ? { mode: 'igst', igst: r2(gst), cgst: 0, sgst: 0 }
      : { mode: 'cgst_sgst', cgst: r2(taxRows.reduce((s, r) => s + r.cgst, 0)), sgst: r2(taxRows.reduce((s, r) => s + r.sgst, 0)), igst: 0 },
    advanceTotal: 0, balance: grand,
  };
}

/** HSN-wise rows (HSN + rate) for the tax summary under a Proforma / Tax Invoice. */
export function tradeHsnSummary(q) {
  const t = computeTradeTotals(q);
  if (t.noTax) return { interstate: t.interstate, rows: [], total: null };
  const rows = new Map();
  const add = (hsn, rate, value) => {
    const key = `${hsn}|${rate}`;
    const r = rows.get(key) || { hsn, rate, taxable: 0 };
    r.taxable += value; rows.set(key, r);
  };
  t.lines.forEach(l => add(String(l.hsn || '').trim() || '—', num(l.gstPercent), l.amount));
  const maxRate = t.lines.reduce((m, l) => Math.max(m, num(l.gstPercent)), 0);
  if (t.taxableCharges) add('Other charges', maxRate, t.taxableCharges);
  const list = [...rows.values()].filter(r => Math.abs(r.taxable) > 0.004).map(r => {
    const tax = r2(r.taxable * r.rate / 100);
    return t.interstate
      ? { ...r, taxable: r2(r.taxable), igst: tax, cgst: 0, sgst: 0, tax }
      : { ...r, taxable: r2(r.taxable), igst: 0, cgst: r2(tax / 2), sgst: r2(tax - r2(tax / 2)), tax };
  });
  const total = list.reduce((a, r) => ({ taxable: a.taxable + r.taxable, cgst: a.cgst + r.cgst, sgst: a.sgst + r.sgst, igst: a.igst + r.igst, tax: a.tax + r.tax }), { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 });
  return { interstate: t.interstate, rows: list, total };
}

/* ---------- amounts in words ---------- */
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
const three = (n) => [Math.floor(n / 100) ? ONES[Math.floor(n / 100)] + ' Hundred' : '', n % 100 ? two(n % 100) : ''].filter(Boolean).join(' ');
function indian(n) {
  if (n === 0) return 'Zero';
  const p = [], cr = Math.floor(n / 1e7); n %= 1e7;
  const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (cr) p.push(indian(cr) + ' Crore'); if (lk) p.push(two(lk) + ' Lakh'); if (th) p.push(two(th) + ' Thousand'); if (n) p.push(three(n));
  return p.join(' ');
}
function western(n) {
  if (n === 0) return 'Zero';
  const p = []; const scales = [[1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']];
  scales.forEach(([v, w]) => { const k = Math.floor(n / v); if (k) { p.push(three(k) + ' ' + w); n %= v; } });
  if (n) p.push(three(n));
  return p.join(' ');
}
export function wordsFor(amount, currency = 'INR') {
  const v = Math.round(Math.abs(num(amount)) * 100), whole = Math.floor(v / 100), frac = v % 100;
  if (currency === 'USD') return `US Dollars ${western(whole)}${frac ? ` and ${two(frac)} Cents` : ''} Only`;
  return `Indian Rupees ${indian(whole)}${frac ? ` and ${two(frac)} Paise` : ''} Only`;
}

export function money(v, currency = 'INR') {
  const n = num(v);
  if (currency === 'USD') return '$ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return '₹ ' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export const fmtQty = (v) => num(v).toLocaleString('en-IN', { maximumFractionDigits: 3 });

/* ---------- margin check (internal; never printed) ---------- */
/**
 * Compares each line's selling value with its cost price. Cost is kept per
 * unit in rupees (Products tab), so a dollar document is converted at its
 * ₹-per-USD rate. Margin % is on the selling value: (sell − cost) ÷ sell.
 * level: 'loss' (below cost), 'low' (below the minimum %), 'ok', or
 * 'unknown' (no cost entered, or a dollar document with no exchange rate).
 */
export function marginCheck(q, minPct = 10) {
  const usd = q.currency === 'USD';
  const fx = usd ? num(q.export?.exchangeRate) : 1;
  const lines = (q.lines || []).map(l => {
    const qty = num(l.qty), costUnit = num(l.cost);
    const sell = r2(lineAmount(l) * fx), cost = r2(costUnit * qty);
    if (!(costUnit > 0) || !(qty > 0) || !(fx > 0) || !(sell > 0)) return { id: l.id, name: l.name, sell, cost: costUnit > 0 ? cost : null, margin: null, pct: null, level: 'unknown' };
    const margin = r2(sell - cost), pct = Math.round(margin / sell * 1000) / 10;
    return { id: l.id, name: l.name, sell, cost, margin, pct, level: margin < 0 ? 'loss' : pct < minPct ? 'low' : 'ok' };
  });
  const known = lines.filter(l => l.level !== 'unknown');
  const sell = r2(known.reduce((s, l) => s + l.sell, 0)), cost = r2(known.reduce((s, l) => s + l.cost, 0));
  const margin = r2(sell - cost);
  return {
    lines, sell, cost, margin, pct: sell > 0 ? Math.round(margin / sell * 1000) / 10 : null,
    loss: lines.some(l => l.level === 'loss'), low: lines.some(l => l.level === 'low'),
    missing: lines.filter(l => l.level === 'unknown' && (l.name || '').trim()).length,
    noRate: usd && !(fx > 0),
  };
}

/* ---------- weights and packages (Commercial Invoice, Packing List) ---------- */
const KG_PER_UNIT = { Kg: 1, MT: 1000 };
/** Net weight of a line in kg: typed in, else worked out from the quantity when its unit is Kg or MT. */
export function lineNetKg(l) {
  if (num(l.netWeight) > 0) return num(l.netWeight);
  const f = KG_PER_UNIT[l.unit];
  return f ? num(l.qty) * f : 0;
}
/** Gross weight in kg (with packing): typed in, else the net weight. */
export const lineGrossKg = (l) => num(l.grossWeight) > 0 ? num(l.grossWeight) : lineNetKg(l);
export function shipmentTotals(q) {
  const lines = q.lines || [];
  const byType = {};
  lines.forEach(l => { const n = num(l.packCount); if (n) byType[l.packType || 'Package'] = (byType[l.packType || 'Package'] || 0) + n; });
  return {
    packages: Object.values(byType).reduce((a, b) => a + b, 0), byType,
    net: Math.round(lines.reduce((s, l) => s + lineNetKg(l), 0) * 1000) / 1000,
    gross: Math.round(lines.reduce((s, l) => s + lineGrossKg(l), 0) * 1000) / 1000,
  };
}

/* ---------- payments and money to collect ---------- */
const parseDmy = (s) => { const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(String(s || '').trim()); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
const dmy = (d) => `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** Due date (dd-mm-yyyy) = document date + credit days; the document date itself when there is no credit. */
export function dueDateOf(q) {
  const d = parseDmy(q.date);
  if (!d) return '';
  d.setDate(d.getDate() + Math.max(0, Math.round(num(q.meta?.creditDays))));
  return dmy(d);
}
export function paymentStatus(q, today = new Date()) {
  const t = computeTradeTotals(q);
  const received = r2((q.payments || []).reduce((s, p) => s + num(p.amount), 0));
  const balance = r2(t.grand - received);
  const due = dueDateOf(q);
  const dueD = parseDmy(due);
  const daysLate = dueD ? Math.round((dayStart(today) - dayStart(dueD)) / 86400000) : 0;
  const state = balance <= 0.004 ? 'paid' : received > 0 ? 'part' : 'unpaid';
  return { grand: t.grand, received, balance: Math.max(balance, 0), extra: balance < -0.004 ? r2(-balance) : 0, currency: t.currency, due, state, overdue: state !== 'paid' && daysLate > 0, daysLate: Math.max(daysLate, 0) };
}
/**
 * Bills still waiting for money. A Tax / Commercial Invoice counts; a
 * Proforma counts only until an invoice is made from it (the invoice then
 * carries the balance, so nothing is counted twice). A bill closed from the
 * Payments panel (order cancelled) is left out. Rupee and dollar amounts
 * are totalled separately.
 */
export function receivables(docs, today = new Date()) {
  const billed = new Set((docs || []).filter(d => ['invoice', 'commercial'].includes(d.docType) && d.convertedFromId).map(d => d.convertedFromId));
  const rows = (docs || [])
    .filter(d => d.kind === 'trade' && BILL_TYPES.includes(d.docType) && !billed.has(d.id) && !d.collectionClosed && d.refNo)
    .map(d => ({ doc: d, ...paymentStatus(d, today) }))
    .filter(r => r.state !== 'paid')
    .sort((a, b) => (parseDmy(a.due) || 0) - (parseDmy(b.due) || 0));
  const totals = {};
  rows.forEach(r => {
    const t = totals[r.currency] || (totals[r.currency] = { balance: 0, overdue: 0, count: 0 });
    t.balance = r2(t.balance + r.balance); t.count += 1;
    if (r.overdue) t.overdue = r2(t.overdue + r.balance);
  });
  return { rows, totals };
}

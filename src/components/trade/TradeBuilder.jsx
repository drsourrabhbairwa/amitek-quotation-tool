import React, { useMemo, useRef, useState } from 'react';
import { Printer, Save, Download, Loader2, Search, Plus, FileOutput } from 'lucide-react';
import { Btn, PrintOrientationStyle } from '../ui/atoms';
import { TradeDocument } from './TradeDocument';
import { getNextCounterNumber } from '../../lib/storage';
import { downloadQuotationPdf } from '../../lib/pdf';
import {
  DOC_TYPES, DOC_ORDER, CONVERSIONS, sellerOf, productToLine, counterKey, financialYear, tradeRefNo, blankTradeDoc,
} from '../../lib/trade';

/** Company switch: Amitek Infra (Jaipur / Mundra unit) or APP Paints Chemicals. */
function SellerSwitch({ settings, value, onChange, disabled }) {
  const sellers = settings.sellers || [];
  const companies = [...new Set(sellers.map(s => s.company))];
  const current = sellerOf(settings, value);
  const units = sellers.filter(s => s.company === current.company);
  return (
    <div className="flex items-center gap-2 flex-wrap" title={disabled ? 'The number is already given under this company. Make a new document to bill from another company.' : ''}>
      <span className="text-xs text-slate-500">Company:</span>
      <div className={`inline-flex rounded-md border border-slate-300 bg-white p-0.5 ${disabled ? 'opacity-60' : ''}`}>
        {companies.map(c => (
          <button key={c} disabled={disabled} onClick={() => onChange((sellers.find(s => s.company === c) || {}).key)}
            className={`text-xs px-3 py-1 rounded ${current.company === c ? 'bg-indigo-800 text-white' : 'text-slate-600 hover:text-slate-900'}`}>{c}</button>
        ))}
      </div>
      {units.length > 1 && (
        <select disabled={disabled} value={current.key} onChange={e => onChange(e.target.value)} className="text-xs border border-slate-300 rounded px-1.5 py-1 bg-white">
          {units.map(u => <option key={u.key} value={u.key}>{u.unit} · {u.state}</option>)}
        </select>
      )}
    </div>
  );
}

function ProductPicker({ products, onAdd, currency }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (products || []).filter(p => !t || [p.name, p.hsn, p.category, p.spec].some(v => String(v || '').toLowerCase().includes(t))).slice(0, 30);
  }, [products, q]);
  return (
    <div className="no-print bg-white border border-slate-200 rounded-lg p-3 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <Search size={14} className="text-slate-400" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products to add (name, HSN)…" className="flex-1 text-sm focus:outline-none" />
      </div>
      {(products || []).length === 0 ? (
        <p className="text-xs text-slate-400">No products saved yet. Add them in the Products tab, or type a row straight into the table below.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
          {list.map(p => (
            <button key={p.id} onClick={() => onAdd(p)} className="text-xs px-2.5 py-1 rounded-full border border-slate-200 hover:border-indigo-700 hover:bg-indigo-50 text-slate-700">
              <Plus size={11} className="inline -mt-0.5" /> {p.name}{(currency === 'USD' ? p.rateUsd : p.rate) ? <span className="text-slate-400"> · {currency === 'USD' ? '$' : '₹'}{currency === 'USD' ? p.rateUsd : p.rate}/{p.unit}</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TradeBuilder({ div, products, draft, setDraft, onSaved, saveQuotation, settings, clients, onConvert }) {
  const q = draft;
  const printRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);
  const saved = !!q.refNo;
  const update = (patch) => setDraft({ ...q, ...patch, updatedAt: Date.now() });

  const changeType = (docType) => {
    if (saved || docType === q.docType) return;
    const fresh = blankTradeDoc(docType, settings, docType === 'export' ? 'aipl_mun' : q.sellerKey);
    setDraft({ ...fresh, id: q.id, client: q.client, consigneeSame: q.consigneeSame, consignee: q.consignee, lines: q.lines, charges: q.charges, showDiscount: q.showDiscount });
  };
  const changeSeller = (key) => {
    if (saved || !key) return;
    const s = sellerOf(settings, key);
    update({ sellerKey: s.key, seller: JSON.parse(JSON.stringify(s)) });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      let refNo = q.refNo;
      if (!refNo) {
        try {
          const fy = financialYear(q.date);
          const n = await getNextCounterNumber(div.key, counterKey(q.docType, q.sellerKey), fy.start);
          refNo = tradeRefNo(q.seller, q.docType, n, q.date);
        } catch (e) {
          window.alert("Couldn't give a document number. If this is the first save in this division, the database update (the .sql file) must be run once in Supabase. Nothing was saved.");
          return;
        }
      }
      let finalQ = { ...q, refNo, updatedAt: Date.now() };
      setDraft(finalQ);
      try {
        finalQ = (await saveQuotation(finalQ)) || finalQ;
        setDraft(finalQ);
      } catch (e) {
        window.alert("Couldn't save. Check your connection and try again. The number is kept, so saving again updates this same document.");
        return;
      }
      onSaved && onSaved(finalQ);
    } finally { setSaving(false); }
  };

  const handleDownloadPdf = async () => {
    if (!printRef.current || downloading) return;
    setDownloading(true);
    try {
      const name = `${(q.refNo || `${DOC_TYPES[q.docType].label}-Draft`).replace(/\//g, '-')}${q.revision > 0 ? `-Rev${q.revision}` : ''}.pdf`;
      await downloadQuotationPdf(printRef.current, name, { orientation: 'portrait' });
    } catch (e) { window.alert("Couldn't make the PDF: " + e.message); }
    finally { setDownloading(false); }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-5">
      <PrintOrientationStyle orientation="portrait" />
      <div className="no-print bg-white border border-slate-200 rounded-lg p-3 mb-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Document:</span>
          <div className="inline-flex flex-wrap rounded-md border border-slate-300 bg-white p-0.5" role="tablist">
            {DOC_ORDER.map(k => (
              <button key={k} role="tab" aria-selected={q.docType === k} disabled={saved && q.docType !== k} onClick={() => changeType(k)}
                className={`text-xs px-3 py-1 rounded ${q.docType === k ? 'bg-indigo-800 text-white' : 'text-slate-600 hover:text-slate-900 disabled:opacity-40'}`}>{DOC_TYPES[k].label}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SellerSwitch settings={settings} value={q.sellerKey} onChange={changeSeller} disabled={saved} />
          <div className="flex gap-2 flex-wrap">
            {saved && (CONVERSIONS[q.docType] || []).map(to => (
              <Btn key={to} variant="outline" onClick={() => onConvert(q, to)} title={`Make a new ${DOC_TYPES[to].label} from this ${DOC_TYPES[q.docType].label}`}><FileOutput size={14} /> Make {DOC_TYPES[to].label}</Btn>
            ))}
            <Btn variant="outline" onClick={() => window.print()}><Printer size={14} /> Print</Btn>
            <Btn variant="outline" onClick={handleDownloadPdf} disabled={downloading}>{downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} PDF</Btn>
            <Btn accentClasses={`${div.bg} text-white ${div.bgHover}`} onClick={handleSave} disabled={saving}>{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {saved ? 'Update' : 'Save'} {DOC_TYPES[q.docType].label}</Btn>
          </div>
        </div>
        {q.convertedFromRefNo && <div className="text-xs text-slate-500">Made from {DOC_TYPES[q.convertedFromType]?.label || 'document'} <span className="font-mono">{q.convertedFromRefNo}</span>. It is a separate document; the original stays as it was.</div>}
      </div>

      <ProductPicker products={products} currency={q.currency} onAdd={(p) => update({ lines: [...q.lines, productToLine(p, q.currency, settings.defaultGstPercent)] })} />
      <TradeDocument doc={q} editable onChange={(d) => setDraft({ ...d, updatedAt: Date.now() })} clients={clients} />
      <div ref={printRef} className="no-print" style={{ position: 'fixed', top: 0, left: '-10000px', width: 1000 }}>
        <TradeDocument doc={q} editable={false} onChange={() => {}} />
      </div>
    </div>
  );
}

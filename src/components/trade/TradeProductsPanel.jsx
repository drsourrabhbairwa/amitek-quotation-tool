import React, { useState } from 'react';
import { Plus, Trash2, Save, Search } from 'lucide-react';
import { Btn } from '../ui/atoms';
import { blankProduct, UNITS, PACK_TYPES } from '../../lib/trade';

/** Product list for the Supply & Manufacturing division (stored where
 * the other divisions keep their Systems). Edits are kept on screen and
 * saved together with one button, so half-typed rows are never saved. */
export function TradeProductsPanel({ products, onSave }) {
  const [rows, setRows] = useState(() => (products || []).map(p => ({ ...blankProduct(), ...p })));
  const [q, setQ] = useState('');
  const [dirty, setDirty] = useState(false);
  const upd = (id, patch) => { setRows(r => r.map(x => x.id === id ? { ...x, ...patch } : x)); setDirty(true); };
  const t = q.trim().toLowerCase();
  const shown = rows.filter(p => !t || [p.name, p.hsn, p.category].some(v => String(v || '').toLowerCase().includes(t)));
  const inp = 'w-full border border-slate-200 rounded px-1.5 py-1 text-[13px] focus:outline-none focus:ring-1 focus:ring-indigo-600';
  const th = 'text-left text-[11px] uppercase tracking-wide text-slate-500 font-semibold px-1.5 py-2 border-b border-slate-200';

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Products</h1>
          <p className="text-xs text-slate-500">Raw materials and packed products you sell or make. Rates here are only starting values; each document can change them. Cost is used only for the margin check and is never printed.</p>
        </div>
        <div className="flex gap-2 items-center">
          <label className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-md px-2 py-1.5"><Search size={14} className="text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search" className="text-sm focus:outline-none w-36" /></label>
          <Btn variant="outline" onClick={() => { setRows(r => [blankProduct(), ...r]); setDirty(true); }}><Plus size={14} /> Add product</Btn>
          <Btn accentClasses="bg-indigo-800 text-white hover:bg-indigo-900" disabled={!dirty} onClick={() => { onSave(rows.filter(p => p.name.trim())); setDirty(false); }}><Save size={14} /> Save products</Btn>
        </div>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full" style={{ minWidth: 1150 }}>
          <thead><tr>
            <th className={th}>Product name</th><th className={th}>Grade / spec</th><th className={`${th} w-24`}>HSN</th><th className={`${th} w-24`}>Pack</th><th className={`${th} w-16`}>Size</th><th className={`${th} w-20`}>Unit</th>
            <th className={`${th} w-24`}>Cost ₹/unit</th><th className={`${th} w-24`}>Rate ₹/unit</th><th className={`${th} w-24`}>Rate $/unit</th><th className={`${th} w-16`}>GST %</th><th className={`${th} w-24`}>MOQ</th><th className={`${th} w-28`}>Group</th><th className={`${th} w-8`} />
          </tr></thead>
          <tbody>
            {shown.map(p => (
              <tr key={p.id} className="border-b border-slate-100">
                <td className="px-1.5 py-1"><input className={`${inp} font-medium`} value={p.name} onChange={e => upd(p.id, { name: e.target.value })} placeholder="e.g. Toluene" /></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.spec} onChange={e => upd(p.id, { spec: e.target.value })} /></td>
                <td className="px-1.5 py-1"><input className={`${inp} font-mono`} value={p.hsn} onChange={e => upd(p.id, { hsn: e.target.value })} /></td>
                <td className="px-1.5 py-1"><select className={inp} value={p.packType} onChange={e => upd(p.id, { packType: e.target.value })}>{PACK_TYPES.map(x => <option key={x}>{x}</option>)}</select></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.packSize} onChange={e => upd(p.id, { packSize: e.target.value })} /></td>
                <td className="px-1.5 py-1"><select className={inp} value={p.unit} onChange={e => upd(p.id, { unit: e.target.value })}>{UNITS.map(x => <option key={x}>{x}</option>)}</select></td>
                <td className="px-1.5 py-1"><input className={`${inp} bg-amber-50/40`} value={p.cost} onChange={e => upd(p.id, { cost: e.target.value })} placeholder="Buying cost" title="Your buying or making cost. Used only for the margin check; never printed." /></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.rate} onChange={e => upd(p.id, { rate: e.target.value })} /></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.rateUsd} onChange={e => upd(p.id, { rateUsd: e.target.value })} /></td>
                <td className="px-1.5 py-1"><select className={inp} value={String(p.gstPercent)} onChange={e => upd(p.id, { gstPercent: +e.target.value })}>{[0, 3, 5, 12, 18, 28].map(r => <option key={r} value={r}>{r}</option>)}</select></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.moq} onChange={e => upd(p.id, { moq: e.target.value })} placeholder="for TPM" /></td>
                <td className="px-1.5 py-1"><input className={inp} value={p.category} onChange={e => upd(p.id, { category: e.target.value })} placeholder="Raw material / Road paint…" /></td>
                <td className="px-1.5 py-1"><button onClick={() => { if (window.confirm(`Remove ${p.name || 'this product'}?`)) { setRows(r => r.filter(x => x.id !== p.id)); setDirty(true); } }} className="text-slate-300 hover:text-red-600"><Trash2 size={15} /></button></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan={13} className="text-center text-slate-400 text-sm py-10">{rows.length ? 'No product matches.' : 'No products yet. Press "Add product".'}</td></tr>}
          </tbody>
        </table>
      </div>
      {dirty && <p className="text-xs text-amber-700 mt-2">You have changes that are not saved yet.</p>}
    </div>
  );
}

import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { Btn, Field, TextInput, TextArea } from '../ui/atoms';
import { DOC_TYPES, DOC_ORDER, panFromGstin } from '../../lib/trade';

/** Settings for the Supply & Manufacturing division: the companies it can
 * bill from (the Company switch), each with its own address, GSTIN,
 * numbering prefix and bank accounts, plus the starting terms for each
 * document type. Saved documents keep their own copy, so editing here only
 * changes new documents. */
export function TradeSettingsPanel({ settings, onChange }) {
  const [s, setS] = useState(settings);
  const [tab, setTab] = useState(settings.sellers[0]?.key || 'templates');
  const [dirty, setDirty] = useState(false);
  const patch = (p) => { setS(x => ({ ...x, ...p })); setDirty(true); };
  const setSeller = (key, p) => patch({ sellers: s.sellers.map(x => x.key === key ? { ...x, ...p } : x) });
  const seller = s.sellers.find(x => x.key === tab);
  const A = 'indigo';

  const bankFields = (key, which) => {
    const b = seller[which] || {};
    const set = (k) => (v) => setSeller(key, { [which]: { ...b, [k]: v } });
    return (
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Account holder"><TextInput value={b.accountHolder} onChange={set('accountHolder')} accent={A} /></Field>
        <Field label="Bank name"><TextInput value={b.bankName} onChange={set('bankName')} accent={A} /></Field>
        <Field label="Branch"><TextInput value={b.branch} onChange={set('branch')} accent={A} /></Field>
        <Field label="Account no."><TextInput value={b.accountNo} onChange={set('accountNo')} accent={A} /></Field>
        <Field label="IFSC"><TextInput value={b.ifsc} onChange={set('ifsc')} accent={A} /></Field>
        <Field label="SWIFT (export)"><TextInput value={b.swift} onChange={set('swift')} accent={A} /></Field>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-5">
      <div className="flex items-end justify-between gap-3 mb-3 flex-wrap">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Settings · Supply & Manufacturing</h1>
          <p className="text-xs text-slate-500">Changes apply to new documents. Documents already saved keep the details they were made with.</p>
        </div>
        <Btn accentClasses="bg-indigo-800 text-white hover:bg-indigo-900" disabled={!dirty} onClick={() => { onChange(s); setDirty(false); }}><Save size={14} /> Save settings</Btn>
      </div>
      <div className="flex gap-1 mb-3 flex-wrap">
        {s.sellers.map(x => <button key={x.key} onClick={() => setTab(x.key)} className={`text-xs px-3 py-1.5 rounded-full border ${tab === x.key ? 'bg-indigo-800 text-white border-indigo-800' : 'bg-white border-slate-200 text-slate-600'}`}>{x.company} · {x.unit}</button>)}
        <button onClick={() => setTab('templates')} className={`text-xs px-3 py-1.5 rounded-full border ${tab === 'templates' ? 'bg-indigo-800 text-white border-indigo-800' : 'bg-white border-slate-200 text-slate-600'}`}>Terms for each document</button>
        <button onClick={() => setTab('general')} className={`text-xs px-3 py-1.5 rounded-full border ${tab === 'general' ? 'bg-indigo-800 text-white border-indigo-800' : 'bg-white border-slate-200 text-slate-600'}`}>General</button>
      </div>

      {seller && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Company (switch name)"><TextInput value={seller.company} onChange={v => setSeller(seller.key, { company: v })} accent={A} /></Field>
            <Field label="Unit / branch"><TextInput value={seller.unit} onChange={v => setSeller(seller.key, { unit: v })} accent={A} /></Field>
            <Field label="Number prefix" hint={`e.g. ${seller.prefix}/INV/26-27/001`}><TextInput value={seller.prefix} onChange={v => setSeller(seller.key, { prefix: v })} accent={A} /></Field>
          </div>
          <Field label="Legal name (printed)"><TextInput value={seller.legalName} onChange={v => setSeller(seller.key, { legalName: v })} accent={A} /></Field>
          <Field label="Address"><TextArea value={seller.address} onChange={v => setSeller(seller.key, { address: v })} accent={A} /></Field>
          <div className="grid sm:grid-cols-4 gap-3">
            <Field label="GSTIN" hint={panFromGstin(seller.gstin) ? `PAN: ${panFromGstin(seller.gstin)}` : ''}><TextInput value={seller.gstin} onChange={v => setSeller(seller.key, { gstin: v.toUpperCase() })} accent={A} /></Field>
            <Field label="State" hint="Decides CGST+SGST or IGST"><TextInput value={seller.state} onChange={v => setSeller(seller.key, { state: v })} accent={A} /></Field>
            <Field label="State code"><TextInput value={seller.stateCode} onChange={v => setSeller(seller.key, { stateCode: v })} accent={A} /></Field>
            <Field label="CIN"><TextInput value={seller.cin} onChange={v => setSeller(seller.key, { cin: v })} accent={A} /></Field>
            <Field label="IEC (export)"><TextInput value={seller.iec} onChange={v => setSeller(seller.key, { iec: v })} accent={A} /></Field>
            <Field label="Phone"><TextInput value={seller.phone} onChange={v => setSeller(seller.key, { phone: v })} accent={A} /></Field>
            <Field label="Email"><TextInput value={seller.email} onChange={v => setSeller(seller.key, { email: v })} accent={A} /></Field>
            <Field label="Website"><TextInput value={seller.website} onChange={v => setSeller(seller.key, { website: v })} accent={A} /></Field>
          </div>
          <div><div className="text-sm font-semibold mb-2">Bank account (domestic documents)</div>{bankFields(seller.key, 'bank')}</div>
          <div><div className="text-sm font-semibold mb-2">Bank account (export documents)</div>{bankFields(seller.key, 'exportBank')}</div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-3">
          {DOC_ORDER.map(k => {
            const tp = s.templates[k] || {};
            const setTp = (p) => patch({ templates: { ...s.templates, [k]: { ...tp, ...p } } });
            return (
              <div key={k} className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="font-semibold text-sm mb-2">{DOC_TYPES[k].label}</div>
                <div className="grid sm:grid-cols-3 gap-3 mb-3">
                  <Field label="Validity"><TextInput value={tp.validity} onChange={v => setTp({ validity: v })} accent={A} /></Field>
                  <Field label="Payment terms"><TextInput value={tp.payment} onChange={v => setTp({ payment: v })} accent={A} /></Field>
                  <Field label="Delivery"><TextInput value={tp.delivery} onChange={v => setTp({ delivery: v })} accent={A} /></Field>
                </div>
                {(tp.terms || []).map((b, i) => (
                  <div key={i} className="mb-2">
                    <TextInput value={b.title} onChange={v => setTp({ terms: tp.terms.map((x, j) => j === i ? { ...x, title: v } : x) })} accent={A} className="font-semibold mb-1" />
                    <TextArea value={b.content} onChange={v => setTp({ terms: tp.terms.map((x, j) => j === i ? { ...x, content: v } : x) })} accent={A} rows={4} />
                  </div>
                ))}
                <button onClick={() => setTp({ terms: [...(tp.terms || []), { title: 'Terms', content: '' }] })} className="text-xs text-indigo-700 hover:underline">+ Add terms box</button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'general' && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid sm:grid-cols-2 gap-3">
          <Field label="Signatory name (optional)"><TextInput value={s.signatory.name} onChange={v => patch({ signatory: { ...s.signatory, name: v } })} accent={A} /></Field>
          <Field label="Signatory title"><TextInput value={s.signatory.role} onChange={v => patch({ signatory: { ...s.signatory, role: v } })} accent={A} /></Field>
          <Field label="Default company for new documents">
            <select value={s.defaultSellerKey} onChange={e => patch({ defaultSellerKey: e.target.value })} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm">{s.sellers.map(x => <option key={x.key} value={x.key}>{x.company} · {x.unit}</option>)}</select>
          </Field>
          <Field label="Logo colour on new documents">
            <select value={s.logoVariant || 'red'} onChange={e => patch({ logoVariant: e.target.value })} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm"><option value="red">Red AMITEK logo</option><option value="black">Black AMITEK logo (for black and white printing)</option></select>
          </Field>
          <Field label="Minimum margin % (warning below this)" hint="Shown only to you while making a document"><TextInput value={s.minMarginPercent} onChange={v => patch({ minMarginPercent: v })} accent={A} /></Field>
          <Field label="₹ per USD (starting value on export documents)"><TextInput value={s.usdRate} onChange={v => patch({ usdRate: v })} accent={A} /></Field>
          <Field label="Footer line" className="sm:col-span-2"><TextInput value={s.footer} onChange={v => patch({ footer: v })} accent={A} /></Field>
        </div>
      )}
    </div>
  );
}

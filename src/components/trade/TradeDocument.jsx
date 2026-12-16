import React, { useState } from 'react';
import { Plus, X, ArrowUp, ArrowDown, Copy } from 'lucide-react';
import { AmitekLogo, EF, TextInput } from '../ui/atoms';
import { uid } from '../../lib/ids';
import { suggestClients } from '../../lib/clients';
import {
  DOC_TYPES, UNITS, PACK_TYPES, INCOTERMS, computeTradeTotals, tradeHsnSummary, wordsFor, money, fmtQty,
  panFromGstin, placeOfSupply, blankTradeLine, num, isExportType, shipmentTotals, lineNetKg, lineGrossKg, dueDateOf,
} from '../../lib/trade';

const kg = (v) => `${num(v).toLocaleString('en-IN', { maximumFractionDigits: 3 })} kg`;

/* ============================================================
   TRADE DOCUMENT — Quotation / Proforma / Tax Invoice / Export PI /
   Manufacturing quote, in the boxed layout Indian buyers expect from a
   GST invoice. One component for edit (editable) and print (read-only);
   the read-only view hides every empty field so the printout stays tight.
   ============================================================ */

const A = 'indigo';
const cell = 'border border-slate-300 px-2 py-1 align-top';
const lbl = 'text-[10px] uppercase tracking-wide text-slate-500 font-semibold';

/** One labelled value. Read-only: hidden when empty. */
function Pair({ label, value, onChange, editable, placeholder, multiline, mono, wide }) {
  if (!editable && !String(value || '').trim()) return null;
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <div className={lbl}>{label}</div>
      <EF editable={editable} value={value} onChange={onChange} placeholder={placeholder || label} multiline={multiline} accent={A} className={`text-[12px] text-slate-800 ${mono ? 'font-mono' : ''}`} />
    </div>
  );
}

function PartyBox({ title, party, onChange, editable, clients, showSearch, isExport }) {
  const [open, setOpen] = useState(false);
  const p = party || {};
  const set = (k) => (v) => onChange({ ...p, [k]: k === 'gstin' ? v.toUpperCase() : v });
  const list = open && showSearch ? suggestClients(clients || [], p.name || '') : [];
  return (
    <div className={`${cell} relative`}>
      <div className={`${lbl} mb-1`}>{title}</div>
      {editable ? (
        <div className="space-y-1">
          <div className="relative">
            <TextInput value={p.name} onChange={(v) => { set('name')(v); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder="Company / party name" accent={A} className="font-semibold text-[12px]" autoComplete="off" />
            {list.length > 0 && (
              <ul className="no-print absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-md shadow-lg overflow-hidden">
                {list.map(c => (
                  <li key={c.key}><button type="button" onMouseDown={(e) => { e.preventDefault(); onChange({ ...p, ...c.details }); setOpen(false); }} className="w-full text-left px-3 py-1.5 hover:bg-slate-50">
                    <div className="text-sm font-medium">{c.details.name}</div>
                    <div className="text-[11px] text-slate-400">{[c.details.gstin, c.details.state, c.details.phone].filter(Boolean).join(' · ')}</div>
                  </button></li>
                ))}
              </ul>
            )}
          </div>
          <TextInput value={p.address} onChange={set('address')} placeholder="Address" accent={A} className="text-[12px]" />
          <div className="grid grid-cols-2 gap-1">
            <TextInput value={p.contact} onChange={set('contact')} placeholder="Contact person" accent={A} className="text-[12px]" />
            <TextInput value={p.phone} onChange={set('phone')} placeholder="Mobile / phone" accent={A} className="text-[12px]" />
            {isExport
              ? <TextInput value={p.country} onChange={set('country')} placeholder="Country" accent={A} className="text-[12px]" />
              : <TextInput value={p.state} onChange={set('state')} placeholder="State (e.g. Rajasthan)" accent={A} className="text-[12px]" />}
            {isExport
              ? <TextInput value={p.gstin} onChange={set('gstin')} placeholder="Tax / company reg. no." accent={A} className="text-[12px]" />
              : <TextInput value={p.gstin} onChange={set('gstin')} placeholder="GSTIN" accent={A} className="text-[12px] font-mono" />}
            <TextInput value={p.email} onChange={set('email')} placeholder="Email" accent={A} className="text-[12px] col-span-2" />
          </div>
        </div>
      ) : (
        <div className="text-[12px] leading-snug">
          <div className="font-bold text-slate-900">{p.name || '—'}</div>
          {p.address && <div className="whitespace-pre-wrap">{p.address}</div>}
          {(p.contact || p.phone) && <div>{[p.contact, p.phone].filter(Boolean).join(' · ')}</div>}
          {p.email && <div>{p.email}</div>}
          {p.gstin && <div>{isExport ? 'Reg. No.' : 'GSTIN/UIN'}: <span className="font-mono">{p.gstin}</span></div>}
          {isExport ? (p.country && <div>Country: {p.country}</div>) : (p.state && <div>State: {p.state}</div>)}
        </div>
      )}
    </div>
  );
}

function LinesTable({ doc, editable, onLines, totals }) {
  const cur = doc.currency;
  const isExport = isExportType(doc.docType);
  const isTpm = doc.docType === 'tpm';
  const isPacking = doc.docType === 'packing';
  const priced = !isPacking;
  // Weight columns: always on a Packing List; on a Commercial Invoice only while editing (its print shows totals).
  const showWeights = isPacking || (doc.docType === 'commercial' && editable);
  const showGst = !isExport;
  const showDisc = priced && (doc.showDiscount || doc.lines.some(l => num(l.discount)));
  const lines = doc.lines;
  const upd = (id, patch) => onLines(lines.map(l => {
    if (l.id !== id) return l;
    const n = { ...l, ...patch };
    if (('packSize' in patch || 'packCount' in patch) && num(n.packSize) > 0 && num(n.packCount) > 0) n.qty = String(+(num(n.packSize) * num(n.packCount)).toFixed(3));
    return n;
  }));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= lines.length) return; const n = [...lines]; [n[i], n[j]] = [n[j], n[i]]; onLines(n); };
  const inp = 'w-full border border-slate-200 rounded px-1 py-0.5 text-[12px] focus:outline-none focus:ring-1 focus:ring-indigo-600 bg-white';
  const th = 'border border-slate-300 bg-slate-100 px-1.5 py-1 text-[10.5px] font-semibold text-slate-700';
  const td = 'border border-slate-300 px-1.5 py-1 text-[12px] align-top';
  const ccy = cur === 'USD' ? 'USD' : '₹';

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse" style={{ minWidth: editable ? 900 : 0 }}>
        <thead>
          <tr>
            <th className={`${th} w-8`}>S.No</th>
            <th className={`${th} text-left`}>Description of Goods</th>
            <th className={`${th} w-20`}>HSN/SAC</th>
            <th className={`${th} ${editable ? 'w-40' : 'w-28'}`}>Packing</th>
            {isTpm && <th className={`${th} w-20`}>MOQ</th>}
            <th className={`${th} w-20 text-right`}>Quantity</th>
            {!priced && <th className={`${th} w-12`}>Unit</th>}
            {priced && <th className={`${th} w-24 text-right`}>Rate ({ccy})</th>}
            {priced && <th className={`${th} ${editable ? 'w-16' : 'w-12'}`}>per</th>}
            {showDisc && <th className={`${th} w-14 text-right`}>Disc %</th>}
            {showGst && <th className={`${th} w-14 text-right`}>GST %</th>}
            {showWeights && <th className={`${th} w-24 text-right`}>Net Wt (kg)</th>}
            {showWeights && <th className={`${th} w-24 text-right`}>Gross Wt (kg)</th>}
            {priced && <th className={`${th} w-28 text-right`}>Amount ({ccy})</th>}
            {editable && <th className={`${th} w-16 no-print`} />}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            const amount = totals.lines[i]?.amount || 0;
            return (
              <tr key={l.id}>
                <td className={`${td} text-center`}>{i + 1}</td>
                <td className={td}>
                  {editable ? (
                    <div className="space-y-1">
                      <input className={`${inp} font-semibold`} value={l.name} onChange={e => upd(l.id, { name: e.target.value })} placeholder="Product name" />
                      <textarea className={`${inp} resize-y`} rows={1} value={l.spec} onChange={e => upd(l.id, { spec: e.target.value })} placeholder={isTpm ? 'Specification / formulation / pack details' : 'Grade, specification or note (optional)'} />
                    </div>
                  ) : (
                    <><div className="font-semibold">{l.name}</div>{l.spec && <div className="text-[11px] text-slate-600 whitespace-pre-wrap">{l.spec}</div>}</>
                  )}
                </td>
                <td className={`${td} text-center font-mono`}>{editable ? <input className={inp} value={l.hsn} onChange={e => upd(l.id, { hsn: e.target.value })} /> : l.hsn}</td>
                <td className={td}>
                  {editable ? (
                    <div className="grid grid-cols-[1fr_64px] gap-1 items-center">
                      <input className={inp} value={l.packSize} onChange={e => upd(l.id, { packSize: e.target.value })} placeholder="Pack size" title="Size of one pack, e.g. 25" />
                      <select className={inp} value={l.packUnit} onChange={e => upd(l.id, { packUnit: e.target.value, unit: e.target.value })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select>
                      <input className={inp} value={l.packCount} onChange={e => upd(l.id, { packCount: e.target.value })} placeholder="No. of packs" title="Number of packs" />
                      <select className={inp} value={l.packType} onChange={e => upd(l.id, { packType: e.target.value })}>{PACK_TYPES.map(u => <option key={u}>{u}</option>)}</select>
                    </div>
                  ) : (
                    num(l.packSize) || num(l.packCount)
                      ? <span>{num(l.packSize) ? `${fmtQty(l.packSize)} ${l.packUnit}` : ''}{num(l.packCount) ? ` × ${fmtQty(l.packCount)} ${l.packType}${num(l.packCount) > 1 && !/s$/.test(l.packType) ? 's' : ''}` : ` ${l.packType}`}</span>
                      : null
                  )}
                </td>
                {isTpm && <td className={`${td} text-center`}>{editable ? <input className={inp} value={l.moq} onChange={e => upd(l.id, { moq: e.target.value })} placeholder="e.g. 1 MT" /> : l.moq}</td>}
                <td className={`${td} text-right`}>{editable ? <input className={`${inp} text-right`} value={l.qty} onChange={e => upd(l.id, { qty: e.target.value })} /> : fmtQty(l.qty)}</td>
                {priced && <td className={`${td} text-right`}>{editable ? <input className={`${inp} text-right`} value={l.rate} onChange={e => upd(l.id, { rate: e.target.value })} /> : num(l.rate).toLocaleString(cur === 'USD' ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>}
                <td className={`${td} text-center`}>{editable ? <select className={inp} value={l.unit} onChange={e => upd(l.id, { unit: e.target.value })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select> : l.unit}</td>
                {showDisc && <td className={`${td} text-right`}>{editable ? <input className={`${inp} text-right`} value={l.discount} onChange={e => upd(l.id, { discount: e.target.value })} /> : (num(l.discount) ? `${num(l.discount)}%` : '')}</td>}
                {showGst && <td className={`${td} text-right`}>{editable ? <select className={`${inp} text-right`} value={String(num(l.gstPercent))} onChange={e => upd(l.id, { gstPercent: +e.target.value })}>{[0, 0.1, 3, 5, 12, 18, 28].map(r => <option key={r} value={r}>{r}</option>)}</select> : `${num(l.gstPercent)}%`}</td>}
                {showWeights && <td className={`${td} text-right tabular-nums`}>{editable ? <input className={`${inp} text-right`} value={l.netWeight} onChange={e => upd(l.id, { netWeight: e.target.value })} placeholder={String(lineNetKg({ ...l, netWeight: '' }) || '')} title="Leave empty to use the quantity (Kg / MT)" /> : lineNetKg(l).toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>}
                {showWeights && <td className={`${td} text-right tabular-nums`}>{editable ? <input className={`${inp} text-right`} value={l.grossWeight} onChange={e => upd(l.id, { grossWeight: e.target.value })} placeholder={String(lineNetKg(l) || '')} title="Weight with packing. Leave empty to use the net weight" /> : lineGrossKg(l).toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>}
                {priced && <td className={`${td} text-right font-semibold tabular-nums`}>{amount.toLocaleString(cur === 'USD' ? 'en-US' : 'en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>}
                {editable && (
                  <td className={`${td} no-print`}>
                    <div className="flex gap-0.5 text-slate-400">
                      <button onClick={() => move(i, -1)} title="Move up" className="hover:text-slate-700"><ArrowUp size={13} /></button>
                      <button onClick={() => move(i, 1)} title="Move down" className="hover:text-slate-700"><ArrowDown size={13} /></button>
                      <button onClick={() => { const n = [...lines]; n.splice(i + 1, 0, { ...l, id: uid('tl') }); onLines(n); }} title="Duplicate" className="hover:text-slate-700"><Copy size={13} /></button>
                      <button onClick={() => onLines(lines.filter(x => x.id !== l.id))} title="Remove" className="hover:text-red-600"><X size={13} /></button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {isPacking && lines.length > 0 && (() => {
            const st = shipmentTotals(doc);
            return (
              <tr className="font-semibold bg-slate-50">
                <td className={td} colSpan={3}>Total</td>
                <td className={td}>{Object.entries(st.byType).map(([k, n]) => `${fmtQty(n)} ${k}${n > 1 && !/s$/.test(k) ? 's' : ''}`).join(' + ')}</td>
                {isTpm && <td className={td} />}
                <td className={td} colSpan={2} />
                <td className={`${td} text-right tabular-nums`}>{st.net.toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>
                <td className={`${td} text-right tabular-nums`}>{st.gross.toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td>
                {editable && <td className={`${td} no-print`} />}
              </tr>
            );
          })()}
          {lines.length === 0 && (
            <tr><td className={`${td} text-center text-slate-400 py-6`} colSpan={12}>{editable ? 'Add a product from the list above, or add a blank row.' : 'No items'}</td></tr>
          )}
        </tbody>
      </table>
      {editable && (
        <div className="no-print flex gap-3 mt-2 text-xs">
          <button onClick={() => onLines([...lines, blankTradeLine(lines.at(-1)?.gstPercent ?? 18)])} className="inline-flex items-center gap-1 text-indigo-700 font-medium hover:underline"><Plus size={13} /> Add blank row</button>
        </div>
      )}
    </div>
  );
}

function Charges({ doc, editable, onCharges }) {
  const list = doc.charges || [];
  if (!editable && !list.length) return null;
  const upd = (id, p) => onCharges(list.map(c => c.id === id ? { ...c, ...p } : c));
  const isExport = isExportType(doc.docType);
  return (
    <div className={editable ? 'no-print-empty' : ''}>
      {list.map(c => (
        <div key={c.id} className="flex items-center justify-between gap-2 py-0.5">
          {editable ? (
            <>
              <input value={c.label} onChange={e => upd(c.id, { label: e.target.value })} className="flex-1 border border-slate-200 rounded px-1 py-0.5 text-[12px]" />
              {!isExport && (
                <select value={c.taxable === false ? 'no' : 'yes'} onChange={e => upd(c.id, { taxable: e.target.value === 'yes' })} className="no-print border border-slate-200 rounded px-1 py-0.5 text-[11px]">
                  <option value="yes">+ GST</option><option value="no">No GST</option>
                </select>
              )}
              <input value={c.amount} onChange={e => upd(c.id, { amount: e.target.value })} className="w-24 border border-slate-200 rounded px-1 py-0.5 text-[12px] text-right" />
              <button onClick={() => onCharges(list.filter(x => x.id !== c.id))} className="no-print text-slate-300 hover:text-red-600"><X size={13} /></button>
            </>
          ) : (
            <><span>{c.label}{!isExport && c.taxable === false ? ' (no GST)' : ''}</span><span className="tabular-nums">{money(c.amount, doc.currency)}</span></>
          )}
        </div>
      ))}
      {editable && (
        <div className="no-print flex flex-wrap gap-1.5 mt-1">
          {(isExport ? ['Ocean Freight', 'Insurance', 'Palletisation', 'Fumigation'] : ['Freight', 'Packing & Forwarding', 'Loading', 'Insurance']).map(lab => (
            <button key={lab} onClick={() => onCharges([...list, { id: uid('tc'), label: lab, amount: '', taxable: true }])} className="text-[11px] px-2 py-0.5 rounded-full border border-slate-300 text-slate-500 hover:bg-slate-50">+ {lab}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TradeDocument({ doc, editable, onChange, clients }) {
  const set = (patch) => onChange({ ...doc, ...patch });
  const setMeta = (k) => (v) => set({ meta: { ...doc.meta, [k]: v } });
  const setExp = (k) => (v) => set({ export: { ...doc.export, [k]: v } });
  const s = doc.seller || {};
  const t = computeTradeTotals(doc);
  const isExport = isExportType(doc.docType);
  const isPacking = doc.docType === 'packing';
  const isShipping = doc.docType === 'commercial' || isPacking;
  const priced = !isPacking;
  const hasCredit = ['proforma', 'invoice', 'commercial', 'export'].includes(doc.docType);
  const ship = shipmentTotals(doc);
  const due = num(doc.meta?.creditDays) > 0 ? dueDateOf(doc) : '';
  const isInvoiceLike = doc.docType === 'invoice' || doc.docType === 'proforma';
  const isOffer = doc.docType === 'quotation' || doc.docType === 'tpm';
  const cur = doc.currency;
  const bank = isExport ? (s.exportBank && s.exportBank.accountNo ? s.exportBank : s.bank) : s.bank;
  const hsn = isInvoiceLike && !isExport ? tradeHsnSummary(doc) : null;
  const pos = placeOfSupply(doc);

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6 print-area text-slate-800" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between border-b-2 border-slate-900 pb-3 mb-3 avoid-break">
        <div className="flex gap-3 items-start min-w-0">
          <div className="shrink-0"><AmitekLogo w={170} variant={doc.logoVariant} /></div>
          <div className="min-w-0 text-[11.5px] leading-snug">
            <div className="font-bold text-[14px] text-slate-900">{s.legalName}</div>
            <div className="text-slate-600">{s.address}</div>
            <div className="text-slate-600">GSTIN/UIN: <span className="font-mono">{s.gstin}</span>{s.state ? ` · State: ${s.state}${s.stateCode ? `, Code: ${s.stateCode}` : ''}` : ''}</div>
            <div className="text-slate-600">{[panFromGstin(s.gstin) && `PAN: ${panFromGstin(s.gstin)}`, s.cin && `CIN: ${s.cin}`, isExport && s.iec && `IEC: ${s.iec}`].filter(Boolean).join(' · ')}</div>
            <div className="text-slate-600">{[s.phone, s.email, s.website].filter(Boolean).join(' · ')}</div>
          </div>
        </div>
        <div className="sm:text-right shrink-0">
          <div className="text-[16px] font-extrabold tracking-wide text-slate-900">{DOC_TYPES[doc.docType]?.title}</div>
          <div className="text-[12px] font-mono text-slate-600 mt-0.5">No.: {doc.refNo || 'given on save'}{doc.refNo && doc.revision > 0 ? ` (Rev ${doc.revision})` : ''}</div>
          <div className="text-[12px] text-slate-600 flex sm:justify-end items-center gap-1">Date: {editable ? <input value={doc.date} onChange={e => set({ date: e.target.value })} className="border-b border-slate-300 w-24 text-[12px] focus:outline-none" /> : doc.date}</div>
          {doc.convertedFromRefNo && <div className="text-[11px] text-slate-500">Against: {doc.convertedFromRefNo}</div>}
        </div>
      </div>

      {isExport && !isPacking && (
        <div className="text-center text-[11px] font-semibold border border-slate-300 bg-slate-50 py-1 mb-3">
          {doc.export?.lut !== false
            ? `SUPPLY MEANT FOR EXPORT UNDER BOND / LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX (IGST)${doc.export?.lutNo ? ` · LUT No. ${doc.export.lutNo}` : ''}`
            : 'SUPPLY MEANT FOR EXPORT ON PAYMENT OF INTEGRATED TAX (IGST)'}
        </div>
      )}

      {/* Parties */}
      <div className="grid sm:grid-cols-2 border-collapse mb-3 avoid-break">
        <PartyBox title={isExport ? 'Buyer' : 'Buyer (Bill to)'} party={doc.client} onChange={(c) => set({ client: c })} editable={editable} clients={clients} showSearch isExport={isExport} />
        {doc.consigneeSame !== false ? (
          <div className={cell}>
            <div className={`${lbl} mb-1`}>{isExport ? 'Consignee' : 'Consignee (Ship to)'}</div>
            <div className="text-[12px] text-slate-600">{isExport ? 'To the order of the buyer' : 'Same as buyer'}</div>
            {editable && <button onClick={() => set({ consigneeSame: false })} className="no-print mt-1 text-[11px] text-indigo-700 hover:underline">Ship to a different address</button>}
          </div>
        ) : (
          <div className="relative">
            <PartyBox title={isExport ? 'Consignee' : 'Consignee (Ship to)'} party={doc.consignee} onChange={(c) => set({ consignee: c })} editable={editable} clients={clients} isExport={isExport} />
            {editable && <button onClick={() => set({ consigneeSame: true })} className="no-print absolute top-1 right-2 text-[11px] text-indigo-700 hover:underline">Same as buyer</button>}
          </div>
        )}
      </div>

      {/* Details */}
      <div className={`grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 border border-slate-300 px-2 py-2 mb-3 avoid-break`}>
        {isExport ? (
          <>
            <Pair label="Terms of delivery" value={`${doc.export.incoterm} ${doc.export.incoterm === 'FOB' || doc.export.incoterm === 'FCA' || doc.export.incoterm === 'EXW' ? doc.export.portLoading : doc.export.portDischarge || doc.export.finalDestination}`.trim()} editable={false} />
            {editable && (
              <div><div className={lbl}>Incoterm</div><select value={doc.export.incoterm} onChange={e => setExp('incoterm')(e.target.value)} className="text-[12px] border border-slate-300 rounded px-1 py-0.5">{INCOTERMS.map(x => <option key={x}>{x}</option>)}</select></div>
            )}
            <Pair label="Country of origin" value={doc.export.countryOrigin} onChange={setExp('countryOrigin')} editable={editable} />
            <Pair label="Country of final destination" value={doc.export.countryDestination} onChange={setExp('countryDestination')} editable={editable} />
            <Pair label="Pre-carriage by" value={doc.export.preCarriage} onChange={setExp('preCarriage')} editable={editable} />
            <Pair label="Place of receipt" value={doc.export.placeOfReceipt} onChange={setExp('placeOfReceipt')} editable={editable} />
            <Pair label="Port of loading" value={doc.export.portLoading} onChange={setExp('portLoading')} editable={editable} />
            <Pair label="Port of discharge" value={doc.export.portDischarge} onChange={setExp('portDischarge')} editable={editable} />
            <Pair label="Final destination" value={doc.export.finalDestination} onChange={setExp('finalDestination')} editable={editable} />
            <Pair label="Vessel / voyage" value={doc.export.vessel} onChange={setExp('vessel')} editable={editable} />
            {isShipping && <>
              <Pair label="Buyer's order no." value={doc.meta.buyerOrderNo} onChange={setMeta('buyerOrderNo')} editable={editable} />
              <Pair label="Shipping bill no." value={doc.export.shippingBillNo} onChange={setExp('shippingBillNo')} editable={editable} mono />
              <Pair label="Shipping bill date" value={doc.export.shippingBillDate} onChange={setExp('shippingBillDate')} editable={editable} />
              <Pair label="B/L no." value={doc.export.blNo} onChange={setExp('blNo')} editable={editable} mono />
              <Pair label="Container no." value={doc.export.containerNo} onChange={setExp('containerNo')} editable={editable} mono />
              <Pair label="Seal no." value={doc.export.sealNo} onChange={setExp('sealNo')} editable={editable} mono />
              <Pair label="Marks & numbers" value={doc.export.marks} onChange={setExp('marks')} editable={editable} multiline wide />
            </>}
            {!isPacking && <Pair label="Payment terms" value={doc.meta.paymentTerms} onChange={setMeta('paymentTerms')} editable={editable} wide />}
            {!isPacking && <Pair label="Delivery" value={doc.meta.deliveryTerms} onChange={setMeta('deliveryTerms')} editable={editable} wide />}
            {hasCredit && editable && <Pair label="Credit days (for due date)" value={doc.meta.creditDays} onChange={setMeta('creditDays')} editable placeholder="0" />}
            {hasCredit && due && !editable && <Pair label="Due date" value={`${due} (${num(doc.meta.creditDays)} days)`} editable={false} />}
            {editable && (
              <div className="no-print col-span-2 flex items-center gap-3 text-[12px]">
                <label className="flex items-center gap-1"><input type="checkbox" checked={doc.export.lut !== false} onChange={e => setExp('lut')(e.target.checked)} /> Under LUT (no IGST)</label>
                <input value={doc.export.lutNo} onChange={e => setExp('lutNo')(e.target.value)} placeholder="LUT ARN / No." className="border border-slate-300 rounded px-1 py-0.5 text-[12px]" />
              </div>
            )}
          </>
        ) : (
          <>
            {isOffer && <Pair label="Valid till / validity" value={doc.meta.validity} onChange={setMeta('validity')} editable={editable} />}
            <Pair label="Mode / terms of payment" value={doc.meta.paymentTerms} onChange={setMeta('paymentTerms')} editable={editable} wide />
            {hasCredit && editable && <Pair label="Credit days (for due date)" value={doc.meta.creditDays} onChange={setMeta('creditDays')} editable placeholder="0" />}
            {hasCredit && due && !editable && <Pair label="Due date" value={`${due} (${num(doc.meta.creditDays)} days credit)`} editable={false} />}
            <Pair label={doc.docType === 'tpm' ? 'Lead time / delivery' : 'Delivery'} value={doc.meta.deliveryTerms} onChange={setMeta('deliveryTerms')} editable={editable} />
            <Pair label="Buyer's order no." value={doc.meta.buyerOrderNo} onChange={setMeta('buyerOrderNo')} editable={editable} />
            <Pair label="Order date" value={doc.meta.buyerOrderDate} onChange={setMeta('buyerOrderDate')} editable={editable} />
            <Pair label="Destination" value={doc.meta.destination} onChange={setMeta('destination')} editable={editable} placeholder="e.g. FOR Vadodara / Door delivery" />
            {!isOffer && <Pair label="Dispatched through" value={doc.meta.dispatchThrough} onChange={setMeta('dispatchThrough')} editable={editable} />}
            {doc.docType === 'invoice' && <Pair label="Vehicle no." value={doc.meta.vehicleNo} onChange={setMeta('vehicleNo')} editable={editable} />}
            {doc.docType === 'invoice' && <Pair label="e-Way bill no." value={doc.meta.ewayBill} onChange={setMeta('ewayBill')} editable={editable} mono />}
            {doc.docType === 'invoice' && <Pair label="LR / docket no." value={doc.meta.lrNo} onChange={setMeta('lrNo')} editable={editable} />}
            <Pair label="Other reference" value={doc.meta.otherRef} onChange={setMeta('otherRef')} editable={editable} />
            {(pos || editable) && (
              <div>
                <div className={lbl}>Place of supply</div>
                {editable
                  ? <input value={doc.placeOfSupply} onChange={e => set({ placeOfSupply: e.target.value })} placeholder={pos || 'State'} className="w-full border border-slate-300 rounded px-1 py-0.5 text-[12px]" />
                  : <div className="text-[12px]">{pos}{t.interstate ? ' (IGST)' : ''}</div>}
              </div>
            )}
          </>
        )}
      </div>

      {editable && priced && (
        <div className="no-print flex justify-end mb-1">
          <label className="flex items-center gap-1 text-[11px] text-slate-500"><input type="checkbox" checked={!!doc.showDiscount} onChange={e => set({ showDiscount: e.target.checked })} /> Discount column</label>
        </div>
      )}
      <LinesTable doc={doc} editable={editable} onLines={(lines) => set({ lines })} totals={t} />

      {/* Totals */}
      {isPacking ? (
        <div className="grid sm:grid-cols-3 gap-3 mt-3 avoid-break text-[12px]">
          <div className="border border-slate-300 px-2 py-1.5"><div className={lbl}>Total packages</div><div className="font-semibold">{fmtQty(ship.packages)} ({Object.entries(ship.byType).map(([k, n]) => `${fmtQty(n)} ${k}`).join(', ') || '—'})</div></div>
          <div className="border border-slate-300 px-2 py-1.5"><div className={lbl}>Total net weight</div><div className="font-semibold">{kg(ship.net)}</div></div>
          <div className="border border-slate-300 px-2 py-1.5"><div className={lbl}>Total gross weight</div><div className="font-semibold">{kg(ship.gross)}</div></div>
        </div>
      ) : (
      <div className="grid sm:grid-cols-5 gap-4 mt-3 avoid-break">
        <div className="sm:col-span-3 text-[12px] space-y-2 order-2 sm:order-1">
          {Object.keys(t.qtyByUnit).length > 0 && (
            <div><span className={lbl}>Total quantity</span><div>{Object.entries(t.qtyByUnit).map(([u, q]) => `${fmtQty(q)} ${u}`).join(' + ')}</div></div>
          )}
          {doc.docType === 'commercial' && (ship.net > 0 || ship.packages > 0) && (
            <div><span className={lbl}>Packages · net · gross weight</span><div>{fmtQty(ship.packages)} packages · {kg(ship.net)} net · {kg(ship.gross)} gross</div></div>
          )}
          <div><span className={lbl}>Amount chargeable (in words)</span><div className="font-semibold">{wordsFor(t.grand, cur)}</div></div>
          {!t.noTax && t.gst > 0 && <div><span className={lbl}>Tax amount (in words)</span><div>{wordsFor(t.gst, cur)}</div></div>}
          {editable ? (
            <div className="no-print"><div className={lbl}>Note on document (optional)</div><textarea value={doc.notes} onChange={e => set({ notes: e.target.value })} rows={2} className="w-full border border-slate-300 rounded px-1.5 py-1 text-[12px]" /></div>
          ) : doc.notes ? <div className="whitespace-pre-wrap">{doc.notes}</div> : null}
        </div>
        <div className="sm:col-span-2 text-[12px] order-1 sm:order-2">
          <div className="flex justify-between py-0.5"><span>{isExport ? `Total ${doc.export.incoterm} value` : 'Sub total'}</span><span className="tabular-nums">{money(t.subtotal, cur)}</span></div>
          <Charges doc={doc} editable={editable} onCharges={(charges) => set({ charges })} />
          {!t.noTax && t.taxRows.map(r => t.interstate
            ? <div key={r.rate} className="flex justify-between py-0.5"><span>IGST @ {r.rate}%</span><span className="tabular-nums">{money(r.igst, cur)}</span></div>
            : <React.Fragment key={r.rate}>
                <div className="flex justify-between py-0.5"><span>CGST @ {r.rate / 2}%</span><span className="tabular-nums">{money(r.cgst, cur)}</span></div>
                <div className="flex justify-between py-0.5"><span>SGST @ {r.rate / 2}%</span><span className="tabular-nums">{money(r.sgst, cur)}</span></div>
              </React.Fragment>)}
          {t.roundOff !== 0 && <div className="flex justify-between py-0.5 text-slate-500"><span>Round off</span><span className="tabular-nums">{t.roundOff > 0 ? '+' : ''}{t.roundOff.toFixed(2)}</span></div>}
          <div className="flex justify-between py-1.5 mt-1 border-t-2 border-slate-900 font-bold text-[13.5px]"><span>{isExport ? `Total ${doc.export.incoterm} ${doc.export.incoterm === 'FOB' ? doc.export.portLoading : (doc.export.finalDestination || doc.export.portDischarge)}`.trim() : 'Grand total'}</span><span className="tabular-nums">{money(t.grand, cur)}</span></div>
          {isExport && num(doc.export.exchangeRate) > 0 && <div className="text-[10.5px] text-slate-500 text-right">≈ {money(t.grand * num(doc.export.exchangeRate), 'INR')} at ₹{num(doc.export.exchangeRate)}/USD</div>}
          {isExport && editable && <div className="no-print text-[11px] text-slate-500 flex items-center justify-end gap-1 mt-1">₹ per USD: <input value={doc.export.exchangeRate} onChange={e => setExp('exchangeRate')(e.target.value)} className="w-16 border border-slate-300 rounded px-1 py-0.5 text-right" /></div>}
        </div>
      </div>

      )}

      {/* HSN summary */}
      {hsn && hsn.rows.length > 0 && (
        <div className="mt-3 avoid-break">
          <table className="w-full border-collapse text-[11px]">
            <thead><tr>
              {['HSN/SAC', 'Taxable value', ...(hsn.interstate ? ['IGST rate', 'IGST amount'] : ['CGST rate', 'CGST amount', 'SGST rate', 'SGST amount']), 'Total tax'].map(h => <th key={h} className="border border-slate-300 bg-slate-100 px-1.5 py-1 font-semibold text-right first:text-left">{h}</th>)}
            </tr></thead>
            <tbody>
              {hsn.rows.map(r => (
                <tr key={`${r.hsn}${r.rate}`}>
                  <td className="border border-slate-300 px-1.5 py-0.5 font-mono">{r.hsn}</td>
                  <td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(r.taxable).slice(2)}</td>
                  {hsn.interstate
                    ? <><td className="border border-slate-300 px-1.5 py-0.5 text-right">{r.rate}%</td><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(r.igst).slice(2)}</td></>
                    : <><td className="border border-slate-300 px-1.5 py-0.5 text-right">{r.rate / 2}%</td><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(r.cgst).slice(2)}</td><td className="border border-slate-300 px-1.5 py-0.5 text-right">{r.rate / 2}%</td><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(r.sgst).slice(2)}</td></>}
                  <td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(r.tax).slice(2)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="border border-slate-300 px-1.5 py-0.5">Total</td>
                <td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(hsn.total.taxable).slice(2)}</td>
                {hsn.interstate
                  ? <><td className="border border-slate-300" /><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(hsn.total.igst).slice(2)}</td></>
                  : <><td className="border border-slate-300" /><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(hsn.total.cgst).slice(2)}</td><td className="border border-slate-300" /><td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(hsn.total.sgst).slice(2)}</td></>}
                <td className="border border-slate-300 px-1.5 py-0.5 text-right tabular-nums">{money(hsn.total.tax).slice(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Terms */}
      {(doc.terms.length > 0 || editable) && (
        <div className="mt-3 grid sm:grid-cols-2 gap-3">
          {doc.terms.map((b, i) => (
            <div key={b.id} className="border border-slate-300 px-2 py-1.5 avoid-break relative">
              {editable ? (
                <>
                  <input value={b.title} onChange={e => set({ terms: doc.terms.map(x => x.id === b.id ? { ...x, title: e.target.value } : x) })} className="w-full font-semibold text-[12px] border-b border-slate-200 focus:outline-none mb-1" />
                  <textarea value={b.content} rows={5} onChange={e => set({ terms: doc.terms.map(x => x.id === b.id ? { ...x, content: e.target.value } : x) })} className="w-full text-[11.5px] border border-slate-200 rounded p-1 resize-y" />
                  <button onClick={() => set({ terms: doc.terms.filter(x => x.id !== b.id) })} className="no-print absolute top-1 right-1 text-slate-300 hover:text-red-600"><X size={13} /></button>
                </>
              ) : (
                <><div className={`${lbl} mb-0.5`}>{b.title}</div><div className="text-[11.5px] whitespace-pre-wrap leading-snug">{b.content}</div></>
              )}
            </div>
          ))}
          {editable && <button onClick={() => set({ terms: [...doc.terms, { id: uid('tt'), title: 'Terms', content: '' }] })} className="no-print border border-dashed border-slate-300 rounded text-[12px] text-slate-500 py-3 hover:bg-slate-50">+ Add terms box</button>}
        </div>
      )}

      {/* Bank + signature */}
      <div className={`mt-3 grid ${isPacking ? 'sm:grid-cols-2' : 'sm:grid-cols-2'} border border-slate-300 avoid-break`}>
        {isPacking ? (
          <div className="px-2 py-1.5 text-[11.5px] leading-snug border-b sm:border-b-0 sm:border-r border-slate-300">
            {s.iec && <div>IEC No.: <span className="font-mono">{s.iec}</span></div>}
          </div>
        ) : (
        <div className="px-2 py-1.5 text-[11.5px] leading-snug border-b sm:border-b-0 sm:border-r border-slate-300">
          <div className={`${lbl} mb-0.5`}>Bank details</div>
          {bank && bank.accountNo ? (
            <>
              <div>A/c holder: <b>{bank.accountHolder}</b></div>
              <div>Bank: {bank.bankName}{bank.branch ? `, ${bank.branch}` : ''}</div>
              <div>A/c no.: <span className="font-mono">{bank.accountNo}</span> · IFSC: <span className="font-mono">{bank.ifsc}</span>{bank.swift ? <> · SWIFT: <span className="font-mono">{bank.swift}</span></> : null}</div>
            </>
          ) : <div className="text-slate-400">Add bank details in Settings</div>}
          {isExport && s.iec && <div className="mt-1">IEC No.: <span className="font-mono">{s.iec}</span></div>}
        </div>
        )}
        <div className="px-2 py-1.5 text-right flex flex-col justify-between min-h-[96px]">
          <div className="text-[12px] font-semibold">for {s.legalName}</div>
          <div className="flex justify-end">{doc.signatureImageDataUrl && <img src={doc.signatureImageDataUrl} alt="" className="max-h-12 object-contain" />}</div>
          <div className="text-[11.5px]">
            {editable
              ? <input value={doc.signatory?.name || ''} onChange={e => set({ signatory: { ...doc.signatory, name: e.target.value } })} placeholder="Signatory name (optional)" className="text-right border-b border-slate-200 text-[11.5px] focus:outline-none" />
              : doc.signatory?.name && <div className="font-semibold">{doc.signatory.name}</div>}
            <div>{doc.signatory?.role || 'Authorised Signatory'}</div>
          </div>
        </div>
      </div>
      <div className="mt-2 text-center text-[10px] text-slate-500">
        {doc.docType === 'invoice' || doc.docType === 'proforma' ? 'This is a computer generated document. ' : ''}
        {!isExport && 'Subject to Jaipur jurisdiction. '}
        <div className="tracking-wide font-semibold text-slate-600 mt-0.5">{doc.footer}</div>
      </div>
    </div>
  );
}

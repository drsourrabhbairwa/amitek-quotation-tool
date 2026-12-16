import React, { useState } from 'react';
import { Wallet, Plus, X, Loader2 } from 'lucide-react';
import { uid } from '../../lib/ids';
import { paymentStatus, money, PAYMENT_MODES, num } from '../../lib/trade';

const STATE = {
  paid: { label: 'Fully paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  part: { label: 'Part paid', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  unpaid: { label: 'Not paid', cls: 'bg-slate-50 text-slate-600 border-slate-200' },
};
const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const showDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : (iso || ''); };

/** Small status chip used in lists. */
export function PaymentChip({ doc }) {
  const p = paymentStatus(doc);
  if (doc.collectionClosed) return <span className="text-[10px] px-1.5 py-0.5 rounded-full border bg-slate-50 text-slate-500 border-slate-200">Closed</span>;
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${p.overdue ? 'bg-rose-50 text-rose-700 border-rose-200' : STATE[p.state].cls}`}>
      {p.state === 'paid' ? 'Paid' : `${p.overdue ? `Overdue ${p.daysLate}d · ` : ''}Balance ${money(p.balance, p.currency)}`}
    </span>
  );
}

/**
 * Money received against a Proforma / Invoice. Saved straight to the
 * server copy (like the sales status), so recording a payment does not
 * create a new revision of the document. Never printed.
 */
export function PaymentsPanel({ doc, onTrack }) {
  const p = paymentStatus(doc);
  const list = doc.payments || [];
  const [form, setForm] = useState({ date: isoToday(), amount: '', mode: PAYMENT_MODES[0], ref: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (patch) => {
    setBusy(true); setErr('');
    try { await onTrack(doc.id, patch); return true; }
    catch (e) { setErr(e.message || "Couldn't save. Check your connection and try again."); return false; }
    finally { setBusy(false); }
  };
  const add = async () => {
    const amount = Math.round(num(form.amount) * 100) / 100;
    if (!(amount > 0)) { setErr('Type the amount received.'); return; }
    if (amount > p.balance + 0.004 && p.balance > 0 && !window.confirm(`This is more than the balance of ${money(p.balance, p.currency)}. Save it anyway?`)) return;
    const ok = await save({ payments: [...list, { id: uid('pay'), date: form.date, amount, mode: form.mode, ref: form.ref.trim() }] });
    if (ok) setForm(f => ({ ...f, amount: '', ref: '' }));
  };
  const remove = (id) => { if (window.confirm('Remove this payment entry?')) save({ payments: list.filter(x => x.id !== id) }); };

  return (
    <div className="no-print bg-white border border-slate-200 rounded-lg p-3.5 mb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Wallet size={15} className="text-indigo-700" /> Payments
          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${p.overdue ? 'bg-rose-50 text-rose-700 border-rose-200' : STATE[p.state].cls}`}>
            {p.overdue ? `Overdue by ${p.daysLate} day${p.daysLate === 1 ? '' : 's'}` : STATE[p.state].label}
          </span>
          {busy && <Loader2 size={13} className="animate-spin text-slate-400" />}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>Bill total <b className="text-slate-900">{money(p.grand, p.currency)}</b></span>
          <span>Received <b className="text-emerald-700">{money(p.received, p.currency)}</b></span>
          <span>Balance <b className={p.balance > 0 ? 'text-rose-700' : 'text-slate-900'}>{money(p.balance, p.currency)}</b></span>
          <span>Due {p.due || '—'}</span>
        </div>
      </div>
      {p.extra > 0 && <p className="text-xs text-amber-800 mt-1.5">Received {money(p.extra, p.currency)} more than the bill total.</p>}

      {list.length > 0 && (
        <table className="w-full text-xs mt-3">
          <thead><tr className="text-left text-slate-500"><th className="py-1 font-medium">Date</th><th className="py-1 font-medium">Mode</th><th className="py-1 font-medium">Reference</th><th className="py-1 pr-4 font-medium text-right">Amount</th><th className="py-1 font-medium">Recorded by</th><th className="w-6" /></tr></thead>
          <tbody>
            {list.map(x => (
              <tr key={x.id} className="border-t border-slate-100">
                <td className="py-1">{showDate(x.date)}</td><td className="py-1">{x.mode}</td><td className="py-1 font-mono">{x.ref}</td>
                <td className="py-1 pr-4 text-right tabular-nums font-medium">{money(x.amount, p.currency)}</td>
                <td className="py-1 text-slate-400">{x.by ? String(x.by).split('@')[0] : ''}</td>
                <td className="py-1 text-right"><button onClick={() => remove(x.id)} disabled={busy} className="text-slate-300 hover:text-rose-600" title="Remove"><X size={13} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {p.state !== 'paid' && !doc.collectionClosed && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-[11px] text-slate-500">Date<input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="block border border-slate-300 rounded px-1.5 py-1 text-xs" /></label>
          <label className="text-[11px] text-slate-500">Amount ({p.currency === 'USD' ? '$' : '₹'})<input value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder={String(p.balance)} inputMode="decimal" className="block w-28 border border-slate-300 rounded px-1.5 py-1 text-xs" /></label>
          <label className="text-[11px] text-slate-500">Mode<select value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value })} className="block border border-slate-300 rounded px-1.5 py-1 text-xs">{PAYMENT_MODES.map(m => <option key={m}>{m}</option>)}</select></label>
          <label className="text-[11px] text-slate-500">UTR / cheque no.<input value={form.ref} onChange={e => setForm({ ...form, ref: e.target.value })} className="block w-36 border border-slate-300 rounded px-1.5 py-1 text-xs" /></label>
          <button onClick={add} disabled={busy} className="inline-flex items-center gap-1 text-xs font-medium bg-indigo-800 text-white rounded px-3 py-1.5 hover:bg-indigo-900 disabled:opacity-50"><Plus size={13} /> Add payment</button>
        </div>
      )}
      {err && <p className="text-xs text-rose-700 mt-2">{err}</p>}
      <div className="mt-2 text-[11px] text-slate-500">
        {doc.collectionClosed
          ? <>This bill is closed and not counted in "Money to collect". <button onClick={() => save({ collectionClosed: false })} className="text-indigo-700 hover:underline">Open it again</button></>
          : p.state !== 'paid' && <button onClick={() => { if (window.confirm('Close this bill? Use this when the order is cancelled. It will no longer show in Money to collect.')) save({ collectionClosed: true }); }} className="text-slate-500 hover:text-slate-800 hover:underline">Order cancelled? Close this bill</button>}
      </div>
    </div>
  );
}

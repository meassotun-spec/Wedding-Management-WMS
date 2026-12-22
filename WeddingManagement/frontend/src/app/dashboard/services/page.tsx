'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, inputCls } from '@/components/ui';

const CATEGORIES = ['decoration', 'venue', 'catering', 'photography', 'makeup', 'music', 'mc', 'attire', 'transport', 'other'];

export default function ServicesPage() {
  const { activeWeddingId, activeWedding } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ category: 'decoration', name: '', vendorName: '', vendorPhone: '', quantity: '1', unitCost: '0', status: 'planned' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    setItems(await apiFetch(`/weddings/${activeWeddingId}/services`));
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const totalCost = items.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + Number(i.total_cost || 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Scope #2"
        title="Services & Decoration"
        description={`Total active service cost: ${fmtCurrency(totalCost, activeWedding?.currency)}`}
      />
      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}

      <form
        className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch(`/weddings/${activeWeddingId}/services`, {
            method: 'POST',
            body: JSON.stringify({
              ...form,
              quantity: Number(form.quantity) || 1,
              unitCost: Number(form.unitCost) || 0,
            }),
          });
          setForm({ category: 'decoration', name: '', vendorName: '', vendorPhone: '', quantity: '1', unitCost: '0', status: 'planned' });
          load();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className={inputCls} required placeholder="Service / Decor name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={inputCls} placeholder="Vendor name" value={form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} />
          <input className={inputCls} placeholder="Vendor phone" value={form.vendorPhone} onChange={(e) => setForm({ ...form, vendorPhone: e.target.value })} />
          <input className={inputCls} type="number" min="1" placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          <input className={inputCls} type="number" min="0" step="0.01" placeholder="Unit cost" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
          <select className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {['planned', 'booked', 'deposit_paid', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="submit" className={btnPrimary}>Add Service</button>
        </div>
      </form>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
            <tr>
              <th className="p-3.5">Service</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Vendor</th>
              <th className="p-3.5">Qty × Unit</th>
              <th className="p-3.5">Total</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0ebe2]">
            {items.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-[#667067]">No services added yet.</td></tr>}
            {items.map((item) => (
              <tr key={item.id}>
                <td className="p-3.5 font-medium text-[#22382c]">{item.name}</td>
                <td className="p-3.5"><Badge tone="gold">{item.category}</Badge></td>
                <td className="p-3.5">{item.vendor_name || '—'} <div className="text-xs text-[#667067]">{item.vendor_phone}</div></td>
                <td className="p-3.5">{item.quantity} × {fmtCurrency(item.unit_cost, activeWedding?.currency)}</td>
                <td className="p-3.5 font-medium">{fmtCurrency(item.total_cost, activeWedding?.currency)}</td>
                <td className="p-3.5">
                  <select
                    className="rounded-lg border border-[#d8d2c7] bg-white px-2 py-1 text-xs"
                    value={item.status}
                    onChange={async (e) => {
                      await apiFetch(`/weddings/${activeWeddingId}/services/${item.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      load();
                    }}
                  >
                    {['planned', 'booked', 'deposit_paid', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="p-3.5">
                  <button
                    className={btnDanger}
                    onClick={async () => {
                      await apiFetch(`/weddings/${activeWeddingId}/services/${item.id}`, { method: 'DELETE' });
                      load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

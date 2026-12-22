'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, ArrowUpDown } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, inputCls } from '@/components/ui';

export default function StockPage() {
  const { activeWeddingId } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', category: 'Drinks', unit: 'case', requiredQty: '20', availableQty: '0' });
  const [move, setMove] = useState({ itemId: '', movementType: 'in', quantity: '1', note: '' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    const [i, m] = await Promise.all([
      apiFetch<any[]>(`/weddings/${activeWeddingId}/stock`),
      apiFetch<any[]>(`/weddings/${activeWeddingId}/stock/movements`),
    ]);
    setItems(i);
    setMovements(m);
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Scope #5"
        title="Stock Preparation & Movement Ledger"
        description="Track required vs available inventory with transactional in/out/damaged/return logs."
      />
      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        <form
          className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            await apiFetch(`/weddings/${activeWeddingId}/stock`, {
              method: 'POST',
              body: JSON.stringify({
                ...form,
                requiredQty: Number(form.requiredQty) || 0,
                availableQty: Number(form.availableQty) || 0,
              }),
            });
            setForm({ name: '', category: 'Drinks', unit: 'case', requiredQty: '20', availableQty: '0' });
            load();
          }}
        >
          <h2 className="font-serif-display text-xl text-[#22382c]">Add Stock Item</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input className={inputCls} required placeholder="Item name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={inputCls} placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <input className={inputCls} placeholder="Unit (pcs, case)" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <input className={inputCls} type="number" min="0" placeholder="Required qty" value={form.requiredQty} onChange={(e) => setForm({ ...form, requiredQty: e.target.value })} />
            <input className={inputCls} type="number" min="0" placeholder="Available qty" value={form.availableQty} onChange={(e) => setForm({ ...form, availableQty: e.target.value })} />
            <button type="submit" className={btnPrimary}>Add Item</button>
          </div>
        </form>

        <form
          className="rounded-2xl border border-[#d6e0d0] bg-[#e6ece2] p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            try {
              await apiFetch(`/weddings/${activeWeddingId}/stock/${move.itemId}/movements`, {
                method: 'POST',
                body: JSON.stringify({
                  movementType: move.movementType,
                  quantity: Number(move.quantity) || 1,
                  note: move.note || undefined,
                }),
              });
              setMove({ itemId: '', movementType: 'in', quantity: '1', note: '' });
              load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <h2 className="flex items-center gap-2 font-serif-display text-xl text-[#22382c]">
            <ArrowUpDown className="h-5 w-5" /> Record Stock Movement
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <select className={inputCls} required value={move.itemId} onChange={(e) => setMove({ ...move, itemId: e.target.value })}>
              <option value="">Select stock item</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.available_qty} {i.unit})</option>)}
            </select>
            <select className={inputCls} value={move.movementType} onChange={(e) => setMove({ ...move, movementType: e.target.value })}>
              <option value="in">Stock IN (+)</option>
              <option value="returned">Returned (+)</option>
              <option value="out">Stock OUT (-)</option>
              <option value="damaged">Damaged (-)</option>
            </select>
            <input className={inputCls} type="number" min="1" placeholder="Quantity" value={move.quantity} onChange={(e) => setMove({ ...move, quantity: e.target.value })} />
            <input className={inputCls} placeholder="Note" value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} />
            <button type="submit" className={`${btnPrimary} sm:col-span-2`}>Record Movement</button>
          </div>
        </form>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white lg:col-span-7">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
              <tr>
                <th className="p-3.5">Item</th>
                <th className="p-3.5">Required</th>
                <th className="p-3.5">Available</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe2]">
              {items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-[#667067]">No stock items yet.</td></tr>}
              {items.map((i) => (
                <tr key={i.id}>
                  <td className="p-3.5">
                    <p className="font-medium text-[#22382c]">{i.name}</p>
                    <p className="text-xs text-[#667067]">{i.category} · {i.unit}</p>
                  </td>
                  <td className="p-3.5">{i.required_qty}</td>
                  <td className="p-3.5 font-semibold">{i.available_qty}</td>
                  <td className="p-3.5">
                    <Badge tone={i.status === 'ready' ? 'success' : i.status === 'shortage' ? 'danger' : 'warning'}>
                      {i.status}
                    </Badge>
                  </td>
                  <td className="p-3.5">
                    <button className={btnDanger} onClick={async () => { await apiFetch(`/weddings/${activeWeddingId}/stock/${i.id}`, { method: 'DELETE' }); load(); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-5">
          <h3 className="font-serif-display text-xl text-[#22382c]">Recent Ledger Movements</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {movements.length === 0 && <p className="text-xs text-[#667067]">No movements recorded yet.</p>}
            {movements.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-xl bg-[#f7f4ef] px-3 py-2">
                <div>
                  <p className="font-medium text-[#22382c]">{m.item_name}</p>
                  <p className="text-xs text-[#667067]">{m.note || m.actor_name || 'Logged'}</p>
                </div>
                <Badge tone={m.movement_type === 'in' || m.movement_type === 'returned' ? 'success' : 'danger'}>
                  {m.movement_type === 'in' || m.movement_type === 'returned' ? '+' : '-'}{m.quantity} {m.movement_type}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

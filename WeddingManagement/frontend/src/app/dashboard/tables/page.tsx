'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, inputCls } from '@/components/ui';

export default function TablesPage() {
  const { activeWeddingId } = useAuth();
  const [tables, setTables] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', zone: 'Main Hall', mealType: 'Khmer Set', capacity: '10', status: 'available' });

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    setTables(await apiFetch(`/weddings/${activeWeddingId}/tables`));
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Seating Plan"
        title="Tables & Meal Management"
        description="Organize reception tables, meal types, capacity, and assigned guest counts."
      />

      <form
        className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch(`/weddings/${activeWeddingId}/tables`, {
            method: 'POST',
            body: JSON.stringify({ ...form, capacity: Number(form.capacity) || 10 }),
          });
          setForm({ name: '', zone: 'Main Hall', mealType: 'Khmer Set', capacity: '10', status: 'available' });
          load();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-5">
          <input className={inputCls} required placeholder="Table name (e.g. VIP-01)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={inputCls} placeholder="Zone" value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          <input className={inputCls} placeholder="Meal type" value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })} />
          <input className={inputCls} type="number" min="1" placeholder="Capacity" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          <button type="submit" className={btnPrimary}>Add Table</button>
        </div>
      </form>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tables.length === 0 && <p className="text-sm text-[#667067]">No tables added yet.</p>}
        {tables.map((t) => {
          const pct = t.capacity > 0 ? Math.min(100, Math.round((Number(t.seated_count) / t.capacity) * 100)) : 0;
          return (
            <div key={t.id} className="rounded-2xl border border-[#e5dfd5] bg-white p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-serif-display text-2xl text-[#22382c]">{t.name}</h3>
                  <p className="text-xs text-[#667067]">{t.zone || 'Main Hall'} · {t.meal_type || 'Standard'}</p>
                </div>
                <Badge tone={pct >= 100 ? 'danger' : pct > 0 ? 'success' : 'neutral'}>{t.status}</Badge>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-[#5d685f]">
                  <span>Seated Guests</span>
                  <span>{t.seated_count} / {t.capacity}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#efeae0]">
                  <div className="h-full bg-[#45634f]" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  className={btnDanger}
                  onClick={async () => {
                    await apiFetch(`/weddings/${activeWeddingId}/tables/${t.id}`, { method: 'DELETE' });
                    load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Armchair, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize } from '@/lib/api';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Meter, Notice, PageHeader,
  btnDanger, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK = { name: '', zone: 'Main Hall', mealType: 'Khmer Set', capacity: '10', status: 'available' };

export default function TablesPage() {
  const { activeWeddingId, can } = useAuth();
  const canEdit = can('tables', 'manage');
  const path = activeWeddingId ? `/weddings/${activeWeddingId}/tables` : null;
  const { data: tables, error: loadError, loading, reload } = useApi<any[]>(path);
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();
  const [form, setForm] = useState(BLANK);
  const [open, setOpen] = useState(false);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const seated = (tables ?? []).reduce((sum, t) => sum + Number(t.seated_count || 0), 0);
  const capacity = (tables ?? []).reduce((sum, t) => sum + Number(t.capacity || 0), 0);

  const addTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await apiFetch(path!, {
        method: 'POST',
        body: JSON.stringify({ ...form, capacity: Number(form.capacity) || 10 }),
      });
      return `${form.name} added.`;
    });
    if (!ok) return;
    setForm(BLANK);
    setOpen(false);
    reload();
  };

  const removeTable = async (t: any) => {
    if (!(await confirm({
      title: `Remove ${t.name}?`,
      body: Number(t.seated_count) > 0 ? `${t.seated_count} guests are seated here and will need a new table.` : 'This cannot be undone.',
      confirmLabel: 'Remove table',
    }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${t.id}`, { method: 'DELETE' });
      return `${t.name} removed.`;
    })) reload();
  };

  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { clear(); setOpen(true); }}>
      <Plus className="h-4 w-4" /> Add table
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Seating plan"
        title="Tables & Meals"
        description={tables?.length
          ? `${seated} of ${capacity} seats filled across ${tables.length} ${tables.length === 1 ? 'table' : 'tables'}.`
          : 'Reception tables, meal types and how full each one is.'}
        actions={addButton}
      />
      {error && !open && <Notice tone="danger">{error}</Notice>}
      {loadError && <Notice tone="danger">Could not load tables: {loadError} <button type="button" className="underline" onClick={reload}>Retry</button></Notice>}
      {message && <Notice tone="success">{message}</Notice>}

      {loading ? (
        <LoadingState label="Loading tables..." />
      ) : tables?.length === 0 ? (
        <Card>
          <EmptyState icon={Armchair} title="No tables yet" action={addButton}>Add tables here, then seat guests from the Guests page.</EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables?.map((t) => {
            const pct = t.capacity > 0 ? Math.round((Number(t.seated_count) / t.capacity) * 100) : 0;
            return (
              <Card key={t.id} id={`table-${t.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{t.name}</h2>
                    <p className="text-sm text-muted">{t.zone || 'Main Hall'} · {t.meal_type || 'Standard'}</p>
                  </div>
                  <Badge tone={pct >= 100 ? 'warning' : pct > 0 ? 'success' : 'neutral'}>{pct >= 100 ? 'Full' : humanize(t.status)}</Badge>
                </div>
                <div className="mt-5 flex items-baseline justify-between text-sm">
                  <span className="text-muted">Seated</span>
                  <span className="font-medium tabular-nums">{t.seated_count} / {t.capacity}</span>
                </div>
                <div className="mt-2"><Meter value={pct} label={`${t.name} seats filled`} danger={pct > 100} /></div>
                {canEdit && (
                  <div className="-mb-2 -mr-2 mt-3 flex justify-end">
                    <button type="button" className={btnDanger} disabled={busy} onClick={() => void removeTable(t)}>
                      <Trash2 className="h-4 w-4" /> Remove
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Drawer open={open} onClose={() => { setOpen(false); clear(); }} title="Add table" error={error}>
        <form onSubmit={addTable} className="grid gap-4 sm:grid-cols-2">
          <Field label="Table name *" className="sm:col-span-2">
            <input className={inputCls} required placeholder="VIP-01" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Zone">
            <input className={inputCls} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          </Field>
          <Field label="Seats">
            <input className={inputCls} type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </Field>
          <Field label="Meal type" className="sm:col-span-2">
            <input className={inputCls} value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Add table'}</button>
            <button type="button" className={btnSecondary} onClick={() => { setOpen(false); clear(); }}>Cancel</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}

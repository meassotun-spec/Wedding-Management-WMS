'use client';

import { useState } from 'react';
import { Armchair, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Meter, Notice, PageHeader,
  btnDanger, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK = { name: '', zone: 'Main Hall', mealType: 'Khmer Set', capacity: '10', status: 'available' };

export default function TablesPage() {
  const { t } = useI18n();
  const { activeWeddingId, can } = useAuth();
  const canEdit = can('tables', 'manage');
  const path = activeWeddingId ? `/weddings/${activeWeddingId}/tables` : null;
  const { data: tables, error: loadError, loading, reload } = useApi<any[]>(path);
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();
  const [form, setForm] = useState(BLANK);
  const [open, setOpen] = useState(false);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const seated = (tables ?? []).reduce((sum, table) => sum + Number(table.seated_count || 0), 0);
  const capacity = (tables ?? []).reduce((sum, table) => sum + Number(table.capacity || 0), 0);

  const addTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await apiFetch(path!, {
        method: 'POST',
        body: JSON.stringify({ ...form, capacity: Number(form.capacity) || 10 }),
      });
      return t('{name} added.', { name: form.name });
    });
    if (!ok) return;
    setForm(BLANK);
    setOpen(false);
    reload();
  };

  const removeTable = async (table: any) => {
    if (!(await confirm({
      title: t('Remove {name}?', { name: table.name }),
      body: Number(table.seated_count) > 0 ? t('{seatedCount} guests are seated here and will need a new table.', { seatedCount: table.seated_count }) : t('This cannot be undone.'),
      confirmLabel: t('Remove table'),
    }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${table.id}`, { method: 'DELETE' });
      return t('{name} removed.', { name: table.name });
    })) reload();
  };

  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { clear(); setOpen(true); }}>
      <Plus className="h-4 w-4" /> {t('Add table')}
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow={t('Seating plan')}
        title={t('Tables & Meals')}
        description={tables?.length
          ? t('{seated} of {capacity} seats filled. Tables: {count}.', { seated, capacity, count: tables.length })
          : t('Reception tables, meal types and how full each one is.')}
        actions={addButton}
      />
      {error && !open && <Notice tone="danger">{t(error)}</Notice>}
      {loadError && <Notice tone="danger">{t('Could not load tables:')} {t(loadError)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>}
      {message && <Notice tone="success">{t(message)}</Notice>}

      {loading ? (<LoadingState label={t('Loading tables...')} />) : tables?.length === 0 ? (<Card>
          <EmptyState icon={Armchair} title={t('No tables yet')} action={addButton}>{t('Add tables here, then seat guests from the Guests page.')}</EmptyState>
        </Card>) : (<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables?.map((table) => {
            const pct = table.capacity > 0 ? Math.round((Number(table.seated_count) / table.capacity) * 100) : 0;
            return (
              <Card key={table.id} id={`table-${table.id}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{table.name}</h2>
                    <p className="text-sm text-muted">{table.zone || t('Main Hall')} · {table.meal_type || t('Standard')}</p>
                  </div>
                  <Badge tone={pct >= 100 ? 'warning' : pct > 0 ? 'success' : 'neutral'}>{pct >= 100 ? t('Full') : t(humanize(table.status))}</Badge>
                </div>
                <div className="mt-5 flex items-baseline justify-between text-sm">
                  <span className="text-muted">{t('Seated')}</span>
                  <span className="font-medium tabular-nums">{table.seated_count} / {table.capacity}</span>
                </div>
                <div className="mt-2"><Meter value={pct} label={t('{name} seats filled', { name: table.name })} danger={pct > 100} /></div>
                {canEdit && (<div className="-mb-2 -mr-2 mt-3 flex justify-end">
                    <button type="button" className={btnDanger} disabled={busy} onClick={() => void removeTable(table)}>
                      <Trash2 className="h-4 w-4" /> {t('Remove')}
                    </button>
                  </div>)}
              </Card>
            );
          })}
        </div>)}

      <Drawer open={open} onClose={() => { setOpen(false); clear(); }} title={t('Add table')} error={error}>
        <form onSubmit={addTable} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Table name *')} className="sm:col-span-2">
            <input className={inputCls} required placeholder="VIP-01" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label={t('Zone')}>
            <input className={inputCls} value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          </Field>
          <Field label={t('Seats')}>
            <input className={inputCls} type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </Field>
          <Field label={t('Meal type')} className="sm:col-span-2">
            <input className={inputCls} value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Add table')}</button>
            <button type="button" className={btnSecondary} onClick={() => { setOpen(false); clear(); }}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}

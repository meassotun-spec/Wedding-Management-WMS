'use client';

import { useState } from 'react';
import { Bell, Plus, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize } from '@/lib/api';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnDanger, btnGhost, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK = { title: '', eventDate: '', eventTime: '09:00', channel: 'both', remindDaysBefore: '3', notes: '' };

const CHANNELS: Record<string, string> = { both: 'In app and Telegram', in_app: 'In app' };

function dateParts(value?: string | null) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { day: '—', month: '' };
  return { day: String(date.getDate()), month: date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) };
}

export default function RemindersPage() {
  const { activeWeddingId, can } = useAuth();
  const canEdit = can('reminders', 'manage');
  const path = activeWeddingId ? `/weddings/${activeWeddingId}/reminders` : null;
  const { data: items, error: loadError, loading, reload } = useApi<any[]>(path);
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();
  const [form, setForm] = useState(BLANK);
  const [open, setOpen] = useState(false);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      const days = Number(form.remindDaysBefore);
      await apiFetch(path!, {
        method: 'POST',
        // 0 is valid: notify on the day itself.
        body: JSON.stringify({ ...form, remindDaysBefore: form.remindDaysBefore.trim() && Number.isFinite(days) ? days : 3 }),
      });
      return 'Reminder added.';
    });
    if (!ok) return;
    setForm(BLANK);
    setOpen(false);
    reload();
  };

  const runDueCheck = async () => {
    if (await run(async () => {
      const res = await apiFetch<any>(`${path}/dispatch-due`, { method: 'POST' });
      return `Check completed. Processed ${res.processed} due ${res.processed === 1 ? 'reminder' : 'reminders'}.`;
    })) reload();
  };

  const sendNow = async (r: any) => {
    if (await run(async () => {
      const res = await apiFetch<any>(`${path}/${r.id}/notify`, { method: 'POST' });
      return `Notification triggered. Telegram status: ${res.telegram?.status}.`;
    })) reload();
  };

  const removeReminder = async (r: any) => {
    if (!(await confirm({ title: `Delete "${r.title}"?`, body: 'No notification will be sent. This cannot be undone.', confirmLabel: 'Delete reminder' }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${r.id}`, { method: 'DELETE' });
      return 'Reminder deleted.';
    })) reload();
  };

  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { clear(); setOpen(true); }}>
      <Plus className="h-4 w-4" /> Add reminder
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Scope #6"
        title="Schedule & Automatic Reminders"
        description="Due reminders are checked every day and sent by Telegram, three days ahead unless you choose otherwise."
        actions={canEdit && (
          <>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void runDueCheck()}><Bell className="h-4 w-4" /> Check due now</button>
            {addButton}
          </>
        )}
      />
      {error && !open && <Notice tone="danger">{error}</Notice>}
      {loadError && <Notice tone="danger">Could not load reminders: {loadError} <button type="button" className="underline" onClick={reload}>Retry</button></Notice>}
      {message && <Notice tone="success">{message}</Notice>}

      {loading ? <LoadingState label="Loading reminders..." /> : items && (
        <Card flush>
          {items.length === 0 ? (
            <EmptyState icon={Bell} title="No reminders yet" action={addButton}>Add fittings, payments and rehearsals so nobody forgets them.</EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((r) => {
                const { day, month } = dateParts(r.event_date);
                return (
                  <li key={r.id} id={`reminder-${r.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="w-16 shrink-0 rounded-xl bg-brand-soft py-2 text-center text-brand-strong">
                      <p className="text-xl font-semibold leading-6 tabular-nums">{day}</p>
                      <p className="text-[13px]">{month}</p>
                    </div>
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-medium [overflow-wrap:anywhere]">{r.title}</p>
                      <p className="text-sm text-muted">
                        {r.event_time ? `${r.event_time} · ` : ''}
                        {Number(r.remind_days_before) === 0 ? 'Notify on the day' : `Notify ${r.remind_days_before} ${Number(r.remind_days_before) === 1 ? 'day' : 'days'} before`}
                        {r.channel ? ` · ${CHANNELS[r.channel] ?? humanize(r.channel)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge tone={r.status === 'sent' ? 'success' : 'warning'}>{humanize(r.status)}</Badge>
                      {canEdit && (
                        <>
                          <button type="button" className={`${btnGhost} ml-2`} disabled={busy} onClick={() => void sendNow(r)}><Send className="h-4 w-4" /> Send now</button>
                          <button type="button" className={btnDanger} disabled={busy} onClick={() => void removeReminder(r)} aria-label={`Delete ${r.title}`} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      <Drawer open={open} onClose={() => { setOpen(false); clear(); }} title="Add reminder" error={error}>
        <form onSubmit={addReminder} className="grid gap-4 sm:grid-cols-2">
          <Field label="Title *" className="sm:col-span-2">
            <input className={inputCls} required placeholder="Final dress fitting" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Date *">
            <input className={inputCls} type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
          </Field>
          <Field label="Time">
            <input className={inputCls} type="time" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} />
          </Field>
          <Field label="Notify how many days before" hint="Use 0 to be notified on the day." className="sm:col-span-2">
            <input className={inputCls} type="number" min="0" value={form.remindDaysBefore} onChange={(e) => setForm({ ...form, remindDaysBefore: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Add reminder'}</button>
            <button type="button" className={btnSecondary} onClick={() => { setOpen(false); clear(); }}>Cancel</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}

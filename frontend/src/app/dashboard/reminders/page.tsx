'use client';

import { useState } from 'react';
import { Bell, Plus, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, humanize, KM_MONTHS } from '@/lib/api';
import { useI18n, type Lang } from '@/lib/i18n';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnDanger, btnGhost, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK = { title: '', eventDate: '', eventTime: '09:00', channel: 'both', remindDaysBefore: '3', notes: '' };

const CHANNELS: Record<string, string> = { both: 'In app and Telegram', in_app: 'In app' };

function dateParts(value: string | null | undefined, lang: Lang) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { day: '—', month: '' };
  const month = lang === 'km' ? `${KM_MONTHS[date.getMonth()]} ${date.getFullYear()}` : date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  return { day: String(date.getDate()), month };
}

export default function RemindersPage() {
  const { t, lang } = useI18n();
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
      return t('Reminder added.');
    });
    if (!ok) return;
    setForm(BLANK);
    setOpen(false);
    reload();
  };

  const runDueCheck = async () => {
    if (await run(async () => {
      const res = await apiFetch<any>(`${path}/dispatch-due`, { method: 'POST' });
      return t('Check completed. Reminders processed: {processed}.', { processed: res.processed });
    })) reload();
  };

  const sendNow = async (r: any) => {
    if (await run(async () => {
      const res = await apiFetch<any>(`${path}/${r.id}/notify`, { method: 'POST' });
      return t('Notification triggered. Telegram status: {status}.', { status: t(res.telegram?.status ?? '') });
    })) reload();
  };

  const removeReminder = async (r: any) => {
    if (!(await confirm({ title: t('Delete "{name}"?', { name: r.title }), body: t('No notification will be sent. This cannot be undone.'), confirmLabel: t('Delete reminder') }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${r.id}`, { method: 'DELETE' });
      return t('Reminder deleted.');
    })) reload();
  };

  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { clear(); setOpen(true); }}>
      <Plus className="h-4 w-4" /> {t('Add reminder')}
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Scope #6"
        title={t('Schedule & Automatic Reminders')}
        description={t('Due reminders are checked every day and sent by Telegram, three days ahead unless you choose otherwise.')}
        actions={canEdit && (
          <>
            <button type="button" className={btnSecondary} disabled={busy} onClick={() => void runDueCheck()}><Bell className="h-4 w-4" /> {t('Check due now')}</button>
            {addButton}
          </>
        )}
      />
      {error && !open && <Notice tone="danger">{t(error)}</Notice>}
      {loadError && <Notice tone="danger">{t('Could not load reminders:')} {t(loadError)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>}
      {message && <Notice tone="success">{t(message)}</Notice>}

      {loading ? <LoadingState label={t('Loading reminders...')} /> : items && (<Card flush>
          {items.length === 0 ? (<EmptyState icon={Bell} title={t('No reminders yet')} action={addButton}>{t('Add fittings, payments and rehearsals so nobody forgets them.')}</EmptyState>) : (<ul className="divide-y divide-line">
              {items.map((r) => {
                const { day, month } = dateParts(r.event_date, lang);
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
                        {Number(r.remind_days_before) === 0 ? t('Notify on the day') : Number(r.remind_days_before) === 1 ? t('Notify 1 day before') : t('Notify {remindDaysBefore} days before', { remindDaysBefore: r.remind_days_before })}
                        {r.channel ? ` · ${t(CHANNELS[r.channel] ?? humanize(r.channel))}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge tone={r.status === 'sent' ? 'success' : 'warning'}>{t(humanize(r.status))}</Badge>
                      {canEdit && (<>
                          <button type="button" className={`${btnGhost} ml-2`} disabled={busy} onClick={() => void sendNow(r)}><Send className="h-4 w-4" /> {t('Send now')}</button>
                          <button type="button" className={btnDanger} disabled={busy} onClick={() => void removeReminder(r)} aria-label={t('Delete {name}', { name: r.title })} title={t('Delete')}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>)}
                    </div>
                  </li>
                );
              })}
            </ul>)}
        </Card>)}

      <Drawer open={open} onClose={() => { setOpen(false); clear(); }} title={t('Add reminder')} error={error}>
        <form onSubmit={addReminder} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Title *')} className="sm:col-span-2">
            <input className={inputCls} required placeholder={t('Final dress fitting')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label={t('Date *')}>
            <input className={inputCls} type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
          </Field>
          <Field label={t('Time')}>
            <input className={inputCls} type="time" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} />
          </Field>
          <Field label={t('Notify how many days before')} hint={t('Use 0 to be notified on the day.')} className="sm:col-span-2">
            <input className={inputCls} type="number" min="0" value={form.remindDaysBefore} onChange={(e) => setForm({ ...form, remindDaysBefore: e.target.value })} />
          </Field>
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Add reminder')}</button>
            <button type="button" className={btnSecondary} onClick={() => { setOpen(false); clear(); }}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}

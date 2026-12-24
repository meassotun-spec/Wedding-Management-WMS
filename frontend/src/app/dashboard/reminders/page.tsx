'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function RemindersPage() {
  const { activeWeddingId } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', eventDate: '', eventTime: '09:00', channel: 'both', remindDaysBefore: '3', notes: '' });
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    setItems(await apiFetch(`/weddings/${activeWeddingId}/reminders`));
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Scope #6"
        title="Schedule & Automatic Reminders"
        description="NestJS daily cron job automatically checks due reminders (default 3 days before) and dispatches via Telegram."
        actions={
          <button
            className={btnSecondary}
            onClick={async () => {
              const res = await apiFetch<any>(`/weddings/${activeWeddingId}/reminders/dispatch-due`, { method: 'POST' });
              setMsg(`Cron check completed. Processed ${res.processed} due reminder(s).`);
              load();
            }}
          >
            <Bell className="h-4 w-4" /> Run Due Check Now
          </button>
        }
      />

      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <form
        className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          await apiFetch(`/weddings/${activeWeddingId}/reminders`, {
            method: 'POST',
            body: JSON.stringify({
              ...form,
              remindDaysBefore: Number(form.remindDaysBefore) || 3,
            }),
          });
          setForm({ title: '', eventDate: '', eventTime: '09:00', channel: 'both', remindDaysBefore: '3', notes: '' });
          load();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-6">
          <input className={`${inputCls} sm:col-span-2`} required placeholder="Reminder title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={inputCls} type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
          <input className={inputCls} type="time" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} />
          <input className={inputCls} type="number" min="0" placeholder="Days before" value={form.remindDaysBefore} onChange={(e) => setForm({ ...form, remindDaysBefore: e.target.value })} />
          <button type="submit" className={btnPrimary}>Add Reminder</button>
        </div>
      </form>

      <div className="mt-5 space-y-3">
        {items.length === 0 && <p className="text-sm text-[#667067]">No reminders scheduled yet.</p>}
        {items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e5dfd5] bg-white p-5">
            <div>
              <p className="font-serif-display text-xl text-[#22382c]">{r.title}</p>
              <p className="text-xs text-[#5d685f]">
                {r.event_date} {r.event_time ? `· ${r.event_time}` : ''} · Notify {r.remind_days_before} day(s) before via {r.channel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={r.status === 'sent' ? 'success' : 'warning'}>{r.status}</Badge>
              <button
                className={btnSecondary}
                onClick={async () => {
                  const res = await apiFetch<any>(`/weddings/${activeWeddingId}/reminders/${r.id}/notify`, { method: 'POST' });
                  setMsg(`Notification triggered (${res.telegram?.status}).`);
                  load();
                }}
              >
                <Send className="h-3.5 w-3.5" /> Send Now
              </button>
              <button className={btnDanger} onClick={async () => { await apiFetch(`/weddings/${activeWeddingId}/reminders/${r.id}`, { method: 'DELETE' }); load(); }}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

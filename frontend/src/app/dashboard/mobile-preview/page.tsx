'use client';

import { Lock } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useApi } from '@/components/use-api';
import { daysUntil, fmtCurrency, fmtGiftTotals } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Badge, EmptyWeddingState, LoadingState, Notice, PageHeader } from '@/components/ui';

export default function MobilePreviewPage() {
  const { t, date } = useI18n();
  const { activeWeddingId, can } = useAuth();
  const { data: overview, error, loading, reload } = useApi<any>(
    activeWeddingId ? `/mobile/weddings/${activeWeddingId}/overview` : null,
  );

  if (!activeWeddingId) return <EmptyWeddingState />;

  const w = overview?.wedding;
  const c = overview?.counts;
  const days = daysUntil(w?.event_date);

  return (
    <div>
      <PageHeader
        eyebrow="Scope #15"
        title={t('Mobile App Preview (View Only)')}
        description={t('What the companion app shows, using the read-only endpoint GET /api/mobile/weddings/:id/overview.')}
      />
      {error && <Notice tone="danger">{t('Could not load the preview:')} {t(error)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>}

      {loading ? <LoadingState label={t('Loading preview...')} /> : overview && (<div className="mx-auto max-w-[380px] rounded-[48px] bg-ink p-3 shadow-float">
          <div className="overflow-hidden rounded-[38px] bg-canvas">
            <div className="bg-brand-deep px-5 pb-16 pt-4 text-white">
              <div className="mx-auto h-6 w-24 rounded-full bg-ink" />
              <div className="mt-5 flex items-center justify-between">
                <span className="font-semibold">Ever After</span>
                <Badge tone="gold"><Lock className="mr-1 h-3 w-3" /> {t('View only')}</Badge>
              </div>
              <h2 className="mt-6 text-2xl font-semibold tracking-tight">{w?.title}</h2>
              <p className="mt-1 text-sm text-white/80">{date(w?.event_date)}</p>
              <p className="text-sm text-white/80">{w?.venue_name || w?.location || t('Venue to be decided')}</p>
            </div>

            <div className="-mt-10 space-y-3 px-4 pb-8">
              <div className="flex items-baseline justify-between rounded-2xl bg-surface p-4 shadow-card">
                <span className="text-sm text-muted">{days !== null && days < 0 ? t('Days since the wedding') : t('Days to go')}</span>
                <span className="text-3xl font-semibold tabular-nums">{days === null ? '—' : Math.abs(days)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Guests', c?.guests],
                  ['RSVP yes', c?.rsvp_yes],
                  ['Expenses', c?.expenses == null ? null : fmtCurrency(c.expenses, w?.currency)],
                  ['Gifts', c?.giftsByCurrency ? fmtGiftTotals(c.giftsByCurrency, w?.currency) : null],
                ].filter(([, v]) => v != null).map(([k, v]) => (
                  <div key={String(k)} className="min-w-0 rounded-2xl bg-surface p-4 shadow-card">
                    <p className="text-[13px] text-muted">{t(String(k))}</p>
                    <p className="text-lg font-semibold [overflow-wrap:anywhere]">{v}</p>
                  </div>
                ))}
              </div>
              {can('reminders', 'view') && (<PhoneList
                  title={t('Upcoming reminders')}
                  empty={t('No upcoming reminders.')}
                  rows={(overview.nextReminders ?? []).map((r: any) => ({ id: r.id, left: r.title, right: date(r.event_date) }))}
                />)}
              {c?.giftsByCurrency && (<PhoneList
                  title={t('Recent gifts')}
                  empty={t('No gifts recorded yet.')}
                  rows={(overview.recentGifts ?? []).map((g: any) => ({ id: g.id, left: g.giver_name, right: fmtCurrency(g.amount, g.currency) }))}
                />)}
            </div>
          </div>
        </div>)}
    </div>
  );
}

function PhoneList({ title, empty, rows }: { title: string; empty: string; rows: { id: number; left: string; right: string }[] }) {
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-card">
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-2 space-y-2 text-[13px]">
        {rows.length === 0 && <li className="text-muted">{empty}</li>}
        {rows.map((r) => (
          <li key={r.id} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">{r.left}</span>
            <span className="shrink-0 text-muted">{r.right}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

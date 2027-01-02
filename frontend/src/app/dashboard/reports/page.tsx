'use client';

import { Download, Gift, Printer, Receipt, Send, Users } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, fmtCurrency, fmtGiftTotals, fmtNetAfterGifts, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Card, EmptyWeddingState, LoadingState, Notice, PageHeader, StatCard, btnPrimary, btnSecondary } from '@/components/ui';

type Row = { label: string; value: number };

/** One measure per chart, so one colour; every bar carries its own value. */
function BarList({ rows, currency, empty }: { rows: Row[]; currency: string; empty: string }) {
  const { t } = useI18n();
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((r) => r.value), 0);
  const total = sorted.reduce((sum, r) => sum + r.value, 0);
  return (
    <ul className="space-y-4 text-sm">
      {sorted.map((r) => (
        <li key={r.label} title={total > 0 ? t('{label}: {value}% of the total', { label: r.label, value: Math.round((r.value / total) * 100) }) : undefined}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">{r.label}</span>
            <span className="font-medium tabular-nums">{fmtCurrency(r.value, currency)}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-r bg-brand" style={{ width: max > 0 ? `max(2px, ${(r.value / max) * 100}%)` : '2px' }} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}

export default function ReportsPage() {
  const { t } = useI18n();
  const { activeWeddingId, activeWedding, can } = useAuth();
  const { data: summary, error: loadError, loading, reload } = useApi<any>(
    activeWeddingId ? `/weddings/${activeWeddingId}/reports/summary` : null,
  );
  const { busy, error, run } = useAction();

  if (!activeWeddingId) return <EmptyWeddingState />;

  const cur = activeWedding?.currency || 'USD';
  const guests = summary?.guests;
  const budget = summary?.budget;
  const breakdowns = summary?.breakdowns;
  const giftRows: any[] = breakdowns?.giftsByMethod ?? [];
  // Wedding currency first, then the other one if any gift uses it.
  const used = [cur, cur === 'USD' ? 'KHR' : 'USD'].filter((currency) => giftRows.some((r) => r.currency === currency));
  const giftCurrencies = used.length ? used : [cur];

  const exportCsv = () => run(async () => {
    const csv = await apiFetch<string>(`/weddings/${activeWeddingId}/reports/guests.csv`);
    // The byte-order mark makes Excel read Khmer names as UTF-8.
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wedding-${activeWeddingId}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  return (
    <div>
      <PageHeader
        eyebrow="Scope #14"
        title={t('Reports & Analytics')}
        description={activeWedding ? t('Guests, spending and gifts for {name}.', { name: activeWedding.title }) : undefined}
        actions={summary && (
          <>
            {can('guests', 'view') && <button type="button" onClick={() => void exportCsv()} disabled={busy} className={btnSecondary}><Download className="h-4 w-4" /> {t('Export guests CSV')}</button>}
            <button type="button" onClick={() => window.print()} className={btnPrimary}><Printer className="h-4 w-4" /> {t('Print report')}</button>
          </>
        )}
      />
      {error && <Notice tone="danger">{t(error)}</Notice>}
      {loadError && <Notice tone="danger">{t('Could not load the report:')} {t(loadError)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>}

      {loading ? <LoadingState label={t('Loading report...')} /> : summary && (<>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Send} label={t('Invitations')} value={guests?.total_invites ?? 0} hint={t('{rsvpYes} yes · {rsvpNo} no · {rsvpPending} waiting', { rsvpYes: guests?.rsvp_yes ?? 0, rsvpNo: guests?.rsvp_no ?? 0, rsvpPending: guests?.rsvp_pending ?? 0 })} />
            <StatCard icon={Users} label={t('Confirmed guests')} value={guests?.confirmed_pax ?? 0} hint={t('{checkedInCount} checked in', { checkedInCount: guests?.checked_in_count ?? 0 })} />
            <StatCard icon={Receipt} label={t('Total expenses')} value={fmtCurrency(budget?.totalExpenses, cur)} hint={t('Budget: {amount}', { amount: fmtCurrency(budget?.plannedBudget, cur) })} tone={budget?.overBudget ? 'alert' : 'default'} />
            <StatCard icon={Gift} label={t('Total gifts')} value={fmtGiftTotals(budget?.giftsByCurrency, cur)} hint={fmtNetAfterGifts(budget?.netAfterGifts, budget?.giftsByCurrency, cur, t)} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card title={t('Expenses by category')}>
              <BarList currency={cur} empty={t('No expenses yet.')} rows={(breakdowns?.expenseByCategory ?? []).map((r: any) => ({ label: t(humanize(r.category)), value: Number(r.total_amount) || 0 }))} />
            </Card>
            <Card title={t('Services by category')}>
              <BarList currency={cur} empty={t('No services yet.')} rows={(breakdowns?.servicesByCategory ?? []).map((r: any) => ({ label: `${t(humanize(r.category))} (${r.count})`, value: Number(r.total_cost) || 0 }))} />
            </Card>
            <Card title={t('Gifts by method')}>
              {/* One chart per currency: dollar and riel bars cannot share a scale. */}
              <div className="space-y-6">
                {giftCurrencies.map((currency) => (
                  <div key={currency}>
                    {giftCurrencies.length > 1 && <h3 className="mb-3 text-sm text-muted">{currency}</h3>}
                    <BarList currency={currency} empty={t('No gifts yet.')} rows={giftRows.filter((r) => r.currency === currency).map((r) => ({ label: `${t(humanize(r.method))} (${r.count})`, value: Number(r.total_amount) || 0 }))} />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>)}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { EmptyWeddingState, PageHeader, StatCard, btnPrimary, btnSecondary } from '@/components/ui';

export default function ReportsPage() {
  const { activeWeddingId, activeWedding } = useAuth();
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    if (!activeWeddingId) return;
    apiFetch(`/weddings/${activeWeddingId}/reports/summary`).then(setSummary).catch(() => {});
  }, [activeWeddingId]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const cur = activeWedding?.currency || 'USD';

  const exportCsv = async () => {
    const csv = await apiFetch<string>(`/weddings/${activeWeddingId}/reports/guests.csv`);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wedding-${activeWeddingId}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #14"
        title="Reports & Analytics"
        description="Live SQL aggregations across guests, expenses, services, stock, and gifts."
        actions={
          <div className="no-print flex gap-2">
            <button onClick={exportCsv} className={btnSecondary}>
              <Download className="h-4 w-4" /> Export Guests CSV
            </button>
            <button onClick={() => window.print()} className={btnPrimary}>
              <Printer className="h-4 w-4" /> Print Report
            </button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Invitations" value={summary?.guests?.total_invites ?? 0} hint={`Yes: ${summary?.guests?.rsvp_yes ?? 0} · No: ${summary?.guests?.rsvp_no ?? 0} · Pending: ${summary?.guests?.rsvp_pending ?? 0}`} />
        <StatCard label="Confirmed Pax" value={summary?.guests?.confirmed_pax ?? 0} hint={`Checked in: ${summary?.guests?.checked_in_count ?? 0}`} tone="sage" />
        <StatCard label="Total Expenses" value={fmtCurrency(summary?.budget?.totalExpenses, cur)} hint={`Budget: ${fmtCurrency(summary?.budget?.plannedBudget, cur)}`} />
        <StatCard label="Total Gifts" value={fmtCurrency(summary?.budget?.totalGifts, cur)} hint={`Net: ${fmtCurrency(summary?.budget?.netAfterGifts, cur)}`} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
          <h3 className="font-serif-display text-xl text-[#22382c]">Expenses by Category</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {!summary?.breakdowns?.expenseByCategory?.length && <li className="text-[#667067]">No expense data yet.</li>}
            {summary?.breakdowns?.expenseByCategory?.map((row: any) => (
              <li key={row.category} className="flex justify-between rounded-lg bg-[#f7f4ef] px-3 py-2">
                <span>{row.category}</span>
                <strong>{fmtCurrency(row.total_amount, cur)}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
          <h3 className="font-serif-display text-xl text-[#22382c]">Gifts by Method</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {!summary?.breakdowns?.giftsByMethod?.length && <li className="text-[#667067]">No gift data yet.</li>}
            {summary?.breakdowns?.giftsByMethod?.map((row: any) => (
              <li key={row.method} className="flex justify-between rounded-lg bg-[#f7f4ef] px-3 py-2">
                <span className="uppercase">{row.method} ({row.count})</span>
                <strong>{fmtCurrency(row.total_amount, cur)}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
          <h3 className="font-serif-display text-xl text-[#22382c]">Services by Category</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {!summary?.breakdowns?.servicesByCategory?.length && <li className="text-[#667067]">No service data yet.</li>}
            {summary?.breakdowns?.servicesByCategory?.map((row: any) => (
              <li key={row.category} className="flex justify-between rounded-lg bg-[#f7f4ef] px-3 py-2">
                <span className="capitalize">{row.category} ({row.count})</span>
                <strong>{fmtCurrency(row.total_cost, cur)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, daysUntil, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, StatCard, btnPrimary } from '@/components/ui';

export default function DashboardOverviewPage() {
  const { activeWedding, activeWeddingId } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeWeddingId) return;
    setError('');
    apiFetch(`/weddings/${activeWeddingId}/reports/summary`)
      .then(setSummary)
      .catch((e) => setError(e.message));
  }, [activeWeddingId]);

  if (!activeWedding) {
    return (
      <div>
        <PageHeader eyebrow="Welcome" title="Wedding Overview" />
        <EmptyWeddingState />
        <div className="mt-4">
          <Link href="/dashboard/weddings" className={btnPrimary}>
            Create Wedding Profile <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const remainingDays = daysUntil(activeWedding.event_date);
  const budget = summary?.budget;
  const budgetPct =
    budget?.plannedBudget > 0
      ? Math.min(100, Math.round((budget.totalExpenses / budget.plannedBudget) * 100))
      : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Dashboard Overview"
        title={activeWedding.title}
        description="Real-time overview pulled directly from your normalized MySQL database."
      />

      {error && (
        <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">
          {error}
        </div>
      )}

      {/* Hero Countdown Card */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-[#d6e0d0] bg-[#e6ece2] p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#45634f]">
            Save the Date
          </p>
          <h2 className="font-serif-display mt-1 text-3xl text-[#22382c]">
            {activeWedding.event_date}
            {activeWedding.event_time ? ` · ${activeWedding.event_time}` : ''}
          </h2>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#4a574d]">
            <MapPin className="h-4 w-4" />
            {activeWedding.venue_name || activeWedding.location || 'Location not set yet'}
          </p>
        </div>
        <div className="rounded-2xl bg-[#22382c] px-7 py-4 text-center text-[#f4efe4]">
          <p className="font-serif-display text-4xl">
            {remainingDays !== null ? (remainingDays >= 0 ? remainingDays : 0) : '—'}
          </p>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#c4ad82]">
            {remainingDays !== null && remainingDays < 0 ? 'Days Passed' : 'Days Remaining'}
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Guests / RSVP Yes"
          value={`${summary?.guests?.rsvp_yes ?? 0} / ${summary?.guests?.total_invites ?? 0}`}
          hint={`${summary?.guests?.checked_in_count ?? 0} checked in · ${summary?.guests?.confirmed_pax ?? 0} pax`}
        />
        <StatCard
          label="Planned Budget"
          value={fmtCurrency(budget?.plannedBudget ?? activeWedding.budget, activeWedding.currency)}
          hint={`${budgetPct}% used`}
          tone="sage"
        />
        <StatCard
          label="Total Expenses"
          value={fmtCurrency(budget?.totalExpenses ?? 0, activeWedding.currency)}
          hint={`Paid: ${fmtCurrency(budget?.totalPaid ?? 0, activeWedding.currency)}`}
          tone={budget?.overBudget ? 'alert' : 'default'}
        />
        <StatCard
          label="Confirmed Gifts"
          value={fmtCurrency(budget?.totalGifts ?? 0, activeWedding.currency)}
          hint={`Net: ${fmtCurrency(budget?.netAfterGifts ?? 0, activeWedding.currency)}`}
        />
      </div>

      {/* Alerts */}
      {(budget?.overBudget || Number(summary?.stock?.shortage_items) > 0) && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {budget?.overBudget && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-4 text-sm text-[#8e2920]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>Budget exceeded! Expenses are higher than your planned wedding budget.</span>
            </div>
          )}
          {Number(summary?.stock?.shortage_items) > 0 && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#ebd7a4] bg-[#fbf5e4] p-4 text-sm text-[#7f590e]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{summary.stock.shortage_items} stock item(s) have a shortage.</span>
            </div>
          )}
        </div>
      )}

      {/* Lower Cards */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-display text-xl text-[#22382c]">Budget Progress</h3>
            <span className="text-xs font-medium text-[#5d685f]">{budgetPct}%</span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#efeae0]">
            <div
              className={`h-full rounded-full transition-all ${
                budget?.overBudget ? 'bg-[#a8382e]' : 'bg-[#45634f]'
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center text-sm">
            <div className="rounded-xl bg-[#f7f4ef] p-3">
              <p className="text-xs text-[#667067]">Services</p>
              <p className="mt-1 font-semibold text-[#22382c]">{summary?.services?.total_services ?? 0}</p>
            </div>
            <div className="rounded-xl bg-[#f7f4ef] p-3">
              <p className="text-xs text-[#667067]">Tables</p>
              <p className="mt-1 font-semibold text-[#22382c]">{summary?.tables?.total_tables ?? 0}</p>
            </div>
            <div className="rounded-xl bg-[#f7f4ef] p-3">
              <p className="text-xs text-[#667067]">Photos</p>
              <p className="mt-1 font-semibold text-[#22382c]">{summary?.gallery?.total_photos ?? 0}</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-serif-display text-xl text-[#22382c]">Upcoming Reminders</h3>
            <Link href="/dashboard/reminders" className="text-xs font-medium text-[#45634f] hover:underline">
              Manage →
            </Link>
          </div>
          {!summary?.upcomingReminders?.length ? (
            <p className="text-sm text-[#667067]">No upcoming reminders scheduled.</p>
          ) : (
            <ul className="space-y-2.5">
              {summary.upcomingReminders.map((r: any) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl bg-[#f7f4ef] px-4 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-[#22382c]">{r.title}</p>
                    <p className="text-xs text-[#667067]">
                      {r.event_date} {r.event_time ? `· ${r.event_time}` : ''}
                    </p>
                  </div>
                  <Badge tone={r.status === 'sent' ? 'success' : 'warning'}>{r.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

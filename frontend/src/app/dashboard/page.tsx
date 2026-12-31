'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, daysUntil, fmtCurrency } from '@/lib/api';
import {
  Badge, EmptyWeddingState, PageHeader, StatCard, btnPrimary,
} from '@/components/ui';

type AuthContext = ReturnType<typeof useAuth>;
type Wedding = NonNullable<AuthContext['activeWedding']>;
type WeddingId = NonNullable<AuthContext['activeWeddingId']>;
type AccountId = NonNullable<AuthContext['user']>['id'];

type DashboardProps = {
  wedding: Wedding;
  weddingId: WeddingId;
};

type AssignedService = {
  id: number | string;
  wedding_id: number | string;
  vendor_user_id: number | string | null;
  name: string;
  category: string;
  quantity: number | string;
  total_cost: number | string;
  status: string;
  };

function ErrorNotice({ message }: { message: string }) {
  return (
    <div role="alert" className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">
      {message}
    </div>
  );
}

function LoadingNotice() {
  return <p role="status" className="rounded-2xl border border-[#e5dfd5] bg-white p-5 text-sm text-[#667067]">Loading dashboard...</p>;
}

function WeddingCountdown({ wedding }: { wedding: Wedding }) {
  const remainingDays = daysUntil(wedding.event_date);

   return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-[#d6e0d0] bg-[#e6ece2] p-7">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#45634f]">
          Save the Date
        </p>
        <h2 className="font-serif-display mt-1 text-3xl text-[#22382c]">
          {wedding.event_date}
          {wedding.event_time ? ` · ${wedding.event_time}` : ''}
        </h2>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#4a574d]">
          <MapPin className="h-4 w-4" />
          {wedding.venue_name || wedding.location || 'Location not set yet'}
        </p>
      </div>
      <div className="rounded-2xl bg-[#22382c] px-7 py-4 text-center text-[#f4efe4]">
        <p className="font-serif-display text-4xl">
          {remainingDays !== null ? Math.abs(remainingDays) : '—'}
        </p>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#c4ad82]">
          {remainingDays !== null && remainingDays < 0 ? 'Days Passed' : 'Days Remaining'}
        </p>
      </div>
    </div>
  );
}

function getDashboardMode(role: unknown, accessRole: unknown): 'manager' | 'vendor' | null {
  if (role === 'admin' ||
      ((role === 'agency' || role === 'couple') && accessRole === 'owner')) return 'manager';
  if (role === 'vendor' && accessRole === 'vendor') return 'vendor';
  return null;
}

export default function DashboardOverviewPage() {
  const { user, weddings, activeWedding, activeWeddingId } = useAuth();

  // Match the existing Services & Decoration access rules.
  if (!user) return <LoadingNotice />;

  if (!activeWedding || !activeWeddingId) {
    return (
      <div>
        <PageHeader eyebrow="Welcome" title="Wedding Overview" />
        {user.role === 'vendor' ? (
          <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6 text-sm text-[#667067]">
            No wedding assigned yet. Please contact the wedding owner or agency.
          </div>
        ) : (
          <EmptyWeddingState />
        )}
        {['admin', 'agency', 'couple'].includes(user.role) && (
          <div className="mt-4">
            <Link href="/dashboard/weddings" className={btnPrimary}>
              Create Wedding Profile <ArrowRight className="h-4 w-4" />
            </Link>
            </div>
        )}
      </div>
    );
  }

  const wedding = weddings?.find((item) => String(item.id) === String(activeWeddingId));
  const accessRole = wedding?.access_role;
  const mode = getDashboardMode(user.role, accessRole);

  // Separate component instances prevent stale data crossing weddings/accounts.
  const dashboardKey = `${user.id}:${String(activeWeddingId)}:${user.role}:${accessRole || ''}`;

  if (mode === 'vendor') {
    return (
      <VendorDashboard
        key={dashboardKey}
        wedding={activeWedding}
        weddingId={activeWeddingId}
        userId={user.id}
      />
    );
  }

  if (mode === 'manager') {
    return (
      <ManagerDashboard
        key={dashboardKey}
        wedding={activeWedding}
        weddingId={activeWeddingId}
      />
    );
  }

  return (
    <div>
      <PageHeader eyebrow="Dashboard Overview" title="Wedding Overview" />
      <div role="alert" className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]">
        <AlertTriangle className="mx-auto mb-3 h-7 w-7" />
        <h2 className="text-xl font-semibold">Access Denied</h2>
        <p className="mt-2 text-sm">
          Only the wedding owner, admin or assigned vendors can access this overview.
        </p>
      </div>
    </div>
  );
}

function isOwnService(item: AssignedService, weddingId: WeddingId, userId: AccountId) {
  return item != null &&
    item.vendor_user_id != null &&
    String(item.wedding_id) === String(weddingId) &&
    String(item.vendor_user_id) === String(userId);
}

function serviceStats(items: AssignedService[]) {
  return {
    assigned: items.length,
    activeCost: items.filter((item) => item.status !== 'cancelled')
      .reduce((sum, item) => {
        const cost = Number(item.total_cost);
        return sum + (Number.isFinite(cost) ? cost : 0);
      }, 0),
    pending: items.filter((item) => ['planned', 'booked', 'deposit_paid'].includes(item.status)).length,
    completed: items.filter((item) => item.status === 'completed').length,
  };
}

function statusLabel(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function VendorDashboard({ wedding, weddingId, userId }: DashboardProps & { userId: AccountId }) {
  const [services, setServices] = useState<AssignedService[] | null>(null);
  const [error, setError] = useState('');

   useEffect(() => {
    let cancelled = false;
    setServices(null);
    setError('');

    // Never request reports/summary from the vendor dashboard.
    // The backend Services endpoint already enforces vendor assignment.
    apiFetch(`/weddings/${weddingId}/services`)
      .then((data: unknown) => {
        if (!Array.isArray(data)) throw new Error('Unable to load assigned services.');
        if (!cancelled) {
          // Defense in depth: independently check wedding and vendor IDs.
          setServices((data as AssignedService[]).filter((item) => isOwnService(item, weddingId, userId)));
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Unable to load assigned services.');
        }
      });

    return () => { cancelled = true; };
  }, [weddingId, userId]);

  const stats = serviceStats(services ?? []);

  return (
    <div>
      <PageHeader
        eyebrow="Vendor Dashboard"
        title={wedding.title}
        description="View your assigned wedding services and their progress."
      />
      <WeddingCountdown wedding={wedding} />

      {error ? (
        <ErrorNotice message={error} />
      ) : services === null ? (
        <LoadingNotice />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Assigned Services" value={String(stats.assigned)} hint="Services assigned to you" />
            <StatCard
              label="Assigned Service Cost"
              value={fmtCurrency(stats.activeCost, wedding.currency)}
              hint="Excludes cancelled services"
              tone="sage"
            />
            <StatCard label="Pending Services" value={String(stats.pending)} hint="Planned, booked or deposit paid" />
            <StatCard label="Completed Services" value={String(stats.completed)} hint="Finished services" />
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-[#e5dfd5] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <h3 className="font-serif-display text-xl text-[#22382c]">My Assigned Services</h3>
              <Link href="/dashboard/services" className={btnPrimary}>
                View Services <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
                  <tr>
                    <th className="p-3.5">Service</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Quantity</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ebe2]">
                  {services.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-[#667067]">
                        No services assigned to you yet.
                      </td>
                    </tr>
                  ) : services.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3.5 font-medium text-[#22382c]">{item.name}</td>
                      <td className="p-3.5"><Badge tone="gold">{statusLabel(item.category)}</Badge></td>
                      <td className="p-3.5">{item.quantity}</td>
                      <td className="p-3.5 font-medium">{fmtCurrency(Number(item.total_cost), wedding.currency)}</td>
                      <td className="p-3.5">
                        <Badge tone={item.status === 'completed' ? 'success' : 'warning'}>{statusLabel(item.status)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ManagerDashboard({ wedding, weddingId }: DashboardProps) {
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    setError('');

    apiFetch(`/weddings/${weddingId}/reports/summary`)
      .then((data) => {
        if (!data || typeof data !== 'object') throw new Error('Unable to load wedding summary.');
        if (!cancelled) setSummary(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Unable to load wedding summary.');
        }
      });

    return () => { cancelled = true; };
  }, [weddingId]);

  const budget = summary?.budget;
  const budgetPct =
    budget?.plannedBudget > 0
      ? Math.min(100, Math.max(0, Math.round((budget.totalExpenses / budget.plannedBudget) * 100)))
      : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Dashboard Overview"
        title={wedding.title}
        description="Real-time overview pulled directly from your normalized MySQL database."
      />
      <WeddingCountdown wedding={wedding} />

      {error ? (
        <ErrorNotice message={error} />
      ) : summary === null ? (
        <LoadingNotice />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
            label="Guests / RSVP Yes"
              value={`${summary?.guests?.rsvp_yes ?? 0} / ${summary?.guests?.total_invites ?? 0}`}
              hint={`${summary?.guests?.checked_in_count ?? 0} checked in · ${summary?.guests?.confirmed_pax ?? 0} pax`}
            />
            <StatCard
              label="Planned Budget"
              value={fmtCurrency(budget?.plannedBudget ?? wedding.budget, wedding.currency)}
              hint={`${budgetPct}% used`}
              tone="sage"
            />
            <StatCard
              label="Total Expenses"
              value={fmtCurrency(budget?.totalExpenses ?? 0, wedding.currency)}
              hint={`Paid: ${fmtCurrency(budget?.totalPaid ?? 0, wedding.currency)}`}
              tone={budget?.overBudget ? 'alert' : 'default'}
            />
            <StatCard
              label="Confirmed Gifts"
              value={fmtCurrency(budget?.totalGifts ?? 0, wedding.currency)}
              hint={`Net: ${fmtCurrency(budget?.netAfterGifts ?? 0, wedding.currency)}`}
            />
          </div>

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

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <div className="flex items-center justify-between">
                <h3 className="font-serif-display text-xl text-[#22382c]">Budget Progress</h3>
                <span className="text-xs font-medium text-[#5d685f]">{budgetPct}%</span>
              </div>
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#efeae0]">
                <div
                  className={`h-full rounded-full transition-all ${budget?.overBudget ? 'bg-[#a8382e]' : 'bg-[#45634f]'}`}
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
          </>
      )}
    </div>
  );
}
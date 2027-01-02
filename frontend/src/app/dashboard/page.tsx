'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, CalendarDays, CheckCircle2, Clock, Gift, MapPin, Receipt, Sparkles, Users, Wallet,
} from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { LotusBand, Rosette, titleCls } from '@/components/khmer';
import { apiFetch, daysUntil, fmtCurrency, fmtGiftTotals, fmtNetAfterGifts, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  AccessDenied, Badge, Card, EmptyState, EmptyWeddingState, LoadingState, Meter, Notice, PageHeader, StatCard,
  btnGhost, btnPrimary, btnSecondary,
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

function WeddingCountdown({ wedding }: { wedding: Wedding }) {
  const { t, date } = useI18n();
  const remainingDays = daysUntil(wedding.event_date);
  const cover = wedding.cover_image_url?.startsWith('http') ? wedding.cover_image_url : null;
  const couple = [wedding.bride_name, wedding.groom_name].filter(Boolean).join(' & ');

  return (
    <section className="relative isolate mb-6 overflow-hidden rounded-3xl bg-brand-deep text-white">
      {cover ? (<>
          <img src={cover} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-deep via-brand-deep/85 to-brand-deep/40" />
        </>) : (<Rosette className="absolute -bottom-40 right-40 -z-10 hidden h-[26rem] w-[26rem] text-gold/45 lg:block" />)}
      <div className="flex flex-wrap items-end justify-between gap-6 p-6 sm:p-8">
        <div className="min-w-0">
          <p className={`text-sm text-gold-leaf ${titleCls(couple)}`}>{couple || t('Wedding day')}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{date(wedding.event_date)}</h2>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/90">
            {wedding.event_time && (<span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" /> {wedding.event_time}</span>)}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              {wedding.venue_name || wedding.location || t('Location not set yet')}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border-2 border-gold bg-white px-6 py-4 text-ink">
          <p className="text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">
            {remainingDays !== null ? Math.abs(remainingDays) : '—'}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {remainingDays !== null && remainingDays < 0 ? t('days since the wedding') : t('days to go')}
          </p>
        </div>
      </div>
      <LotusBand className="text-gold" />
    </section>
  );
}

function getDashboardMode(role: unknown, accessRole: unknown): 'manager' | 'vendor' | null {
  if (role === 'admin' ||
      ((role === 'agency' || role === 'couple') && accessRole === 'owner')) return 'manager';
  if (role === 'vendor' && accessRole === 'vendor') return 'vendor';
  return null;
}

export default function DashboardOverviewPage() {
  const { t } = useI18n();
  const { user, weddings, activeWedding, activeWeddingId } = useAuth();

  // Match the existing Services & Decoration access rules.
  if (!user) return <LoadingState label={t('Loading dashboard...')} />;

  if (!activeWedding || !activeWeddingId) {
    return (
      <div>
        <PageHeader title={t('Wedding overview')} />
        {user.role === 'vendor' ? (<Card>
            <EmptyState icon={CalendarDays} title={t('No wedding assigned yet')}>
              {t('Please contact the wedding owner or agency to be added to their team.')}
            </EmptyState>
          </Card>) : (<EmptyWeddingState />)}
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
      <PageHeader title={t('Wedding overview')} />
      <AccessDenied>{t('Only the wedding owner, admin or assigned vendors can access this overview.')}</AccessDenied>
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

function VendorDashboard({ wedding, weddingId, userId }: DashboardProps & { userId: AccountId }) {
  const { t } = useI18n();
  const { can } = useAuth();
  const canSeeServices = can('services', 'view');
  const [services, setServices] = useState<AssignedService[] | null>(null);
  const [error, setError] = useState('');

   useEffect(() => {
    let cancelled = false;
    setServices(null);
    setError('');
    if (!canSeeServices) return;

    // Never request reports/summary from the vendor dashboard.
    // The backend Services endpoint already enforces vendor assignment.
    apiFetch(`/weddings/${weddingId}/services`)
      .then((data: unknown) => {
        if (!Array.isArray(data)) throw new Error(t('Unable to load assigned services.'));
        if (!cancelled) {
          // Defense in depth: independently check wedding and vendor IDs.
          setServices((data as AssignedService[]).filter((item) => isOwnService(item, weddingId, userId)));
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : t('Unable to load assigned services.'));
        }
      });

    return () => { cancelled = true; };
  }, [weddingId, userId, canSeeServices]);

  const stats = serviceStats(services ?? []);

  return (
    <div>
      <PageHeader title={wedding.title} description={t('Your assigned services for this wedding, and how far along they are.')} />
      <WeddingCountdown wedding={wedding} />

      {!canSeeServices ? (<Notice tone="info">{t('An admin has turned off services for your role. Use the menu to open the pages you can access.')}</Notice>) : error ? (<Notice tone="danger">{t(error)}</Notice>) : services === null ? (<LoadingState label={t('Loading dashboard...')} />) : (<>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Sparkles} label={t('Assigned services')} value={stats.assigned} hint={t('Services assigned to you')} />
            <StatCard icon={Wallet} label={t('Assigned service cost')} value={fmtCurrency(stats.activeCost, wedding.currency)} hint={t('Excludes cancelled services')} />
            <StatCard icon={Clock} label={t('Pending')} value={stats.pending} hint={t('Planned, booked or deposit paid')} />
            <StatCard icon={CheckCircle2} label={t('Completed')} value={stats.completed} hint={t('Finished services')} />
          </div>
          <Card
            flush
            className="mt-6"
            title={t('My assigned services')}
            actions={
              <Link href="/dashboard/services" className={btnSecondary}>
                {can('services', 'manage') ? t('Update status') : t('View services')} <ArrowRight className="h-4 w-4" />
              </Link>
            }
          >
            {services.length === 0 ? (<EmptyState icon={Sparkles} title={t('No services assigned to you yet')}>
                {t('The wedding owner assigns services to you from their Services page.')}
              </EmptyState>) : (<table className="data-table">
                <thead>
                  <tr><th>{t('Service')}</th><th>{t('Category')}</th><th className="num">{t('Quantity')}</th><th className="num">{t('Total')}</th><th>{t('Status')}</th></tr>
                </thead>
                <tbody>
                  {services.map((item) => (
                    <tr key={item.id}>
                      <td className="font-medium">{item.name}</td>
                      <td data-label={t('Category')}>{t(humanize(item.category))}</td>
                      <td data-label={t('Quantity')} className="num">{item.quantity}</td>
                      <td data-label={t('Total')} className="num font-medium">{fmtCurrency(Number(item.total_cost), wedding.currency)}</td>
                      <td data-label={t('Status')}>
                        <span><Badge tone={item.status === 'completed' ? 'success' : item.status === 'cancelled' ? 'neutral' : 'warning'}>{t(humanize(item.status))}</Badge></span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>)}
          </Card>
        </>)}
    </div>
  );
}

function ManagerDashboard({ wedding, weddingId }: DashboardProps) {
  const { t, date } = useI18n();
  const { can } = useAuth();
  const canSeeTotals = can('reports', 'view');
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    setError('');
    if (!canSeeTotals) return;

    apiFetch(`/weddings/${weddingId}/reports/summary`)
      .then((data) => {
        if (!data || typeof data !== 'object') throw new Error(t('Unable to load wedding summary.'));
        if (!cancelled) setSummary(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : t('Unable to load wedding summary.'));
        }
      });

    return () => { cancelled = true; };
  }, [weddingId, canSeeTotals]);

  const budget = summary?.budget;
  const planned = Number(budget?.plannedBudget ?? 0);
  const spent = Number(budget?.totalExpenses ?? 0);
  const budgetPct = planned > 0 ? Math.max(0, Math.round((spent / planned) * 100)) : 0;
  const shortages = Number(summary?.stock?.shortage_items ?? 0);
  const guests = summary?.guests;

  return (
    <div>
      <PageHeader
        title={wedding.title}
        description={t('Guests, money and deadlines for this wedding at a glance.')}
        actions={can('guests', 'view') && <Link href="/dashboard/guests" className={btnPrimary}><Users className="h-4 w-4" /> {t('Manage guests')}</Link>}
      />
      <WeddingCountdown wedding={wedding} />

      {!canSeeTotals ? (<Notice tone="info">{t('An admin has turned off overview totals for your role. Use the menu to open the pages you can access.')}</Notice>) : error ? (<Notice tone="danger">{t(error)}</Notice>) : summary === null ? (<LoadingState label={t('Loading dashboard...')} />) : (<>
          {budget?.overBudget && (<Notice tone="danger">
              {t('Expenses are {amount} over your planned budget.', { amount: fmtCurrency(spent - planned, wedding.currency) })}{' '}
              <Link href="/dashboard/budget" className="underline">{t('Review budget')}</Link>
            </Notice>)}
          {shortages > 0 && (<Notice tone="warning">
              {shortages === 1 ? t('1 stock item has a shortage.') : t('{shortages} stock items have a shortage.', { shortages })}{' '}
              <Link href="/dashboard/stock" className="underline">{t('Open stock')}</Link>
            </Notice>)}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={Users}
              label={t('Confirmed guests')}
              value={Number(guests?.confirmed_pax ?? 0).toLocaleString('en-US')}
              hint={t('{rsvpYes} of {totalInvites} invitations · {checkedInCount} checked in', { rsvpYes: guests?.rsvp_yes ?? 0, totalInvites: guests?.total_invites ?? 0, checkedInCount: guests?.checked_in_count ?? 0 })}
            />
            <StatCard
              icon={Wallet}
              label={t('Planned budget')}
              value={fmtCurrency(budget?.plannedBudget ?? wedding.budget, wedding.currency)}
              hint={t('{budgetPct}% used', { budgetPct })}
            />
            <StatCard
              icon={Receipt}
              label={t('Total expenses')}
              value={fmtCurrency(spent, wedding.currency)}
              hint={t('{amount} paid so far', { amount: fmtCurrency(budget?.totalPaid ?? 0, wedding.currency) })}
              tone={budget?.overBudget ? 'alert' : 'default'}
            />
            <StatCard
              icon={Gift}
              label={t('Confirmed gifts')}
              value={fmtGiftTotals(budget?.giftsByCurrency, wedding.currency)}
              hint={fmtNetAfterGifts(budget?.netAfterGifts ?? 0, budget?.giftsByCurrency, wedding.currency, t)}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card title={t('Invitation replies')} description={t('{totalInvites} invitations in total', { totalInvites: guests?.total_invites ?? 0 })}>
              <RsvpBar
                yes={Number(guests?.rsvp_yes ?? 0)}
                pending={Number(guests?.rsvp_pending ?? 0)}
                no={Number(guests?.rsvp_no ?? 0)}
              />
            </Card>

            <Card
              title={t('Budget used')}
              description={t('{amount} of {amount2}', { amount: fmtCurrency(spent, wedding.currency), amount2: fmtCurrency(planned, wedding.currency) })}
              actions={<span className="text-2xl font-semibold tabular-nums">{budgetPct}%</span>}
            >
              <Meter value={budgetPct} label={t('Budget used')} danger={budget?.overBudget} />
              <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
                {[
                  ['Services', summary?.services?.total_services],
                  ['Tables', summary?.tables?.total_tables],
                  ['Photos', summary?.gallery?.total_photos],
                ].map(([label, count]) => (
                  <div key={label}>
                    <dt className="text-muted">{t(String(label))}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{count ?? 0}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>

          <Card
            flush
            className="mt-6"
            title={t('Upcoming reminders')}
            actions={<Link href="/dashboard/reminders" className={btnGhost}>{t('Manage')} <ArrowRight className="h-4 w-4" /></Link>}
          >
            {!summary?.upcomingReminders?.length ? (<EmptyState icon={CalendarDays} title={t('Nothing scheduled')}>
                {t('Add fittings, payments and rehearsals as reminders so nobody forgets them.')}
              </EmptyState>) : (<ul className="divide-y divide-line border-t border-line">
                {summary.upcomingReminders.map((r: any) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{r.title}</p>
                      <p className="text-muted">{date(r.event_date)}{r.event_time ? ` · ${r.event_time}` : ''}</p>
                    </div>
                    <Badge tone={r.status === 'sent' ? 'success' : 'warning'}>{t(humanize(r.status))}</Badge>
                  </li>
                ))}
              </ul>)}
          </Card>
        </>)}
    </div>
  );
}

function RsvpBar({ yes, pending, no }: { yes: number; pending: number; no: number }) {
  const { t } = useI18n();
  const total = yes + pending + no;
  const rows = [
    { label: t('Attending'), count: yes, color: 'bg-mark-yes' },
    { label: t('Waiting'), count: pending, color: 'bg-mark-pending' },
    { label: t('Declined'), count: no, color: 'bg-mark-no' },
  ];
  return (
    <div>
      <div className="flex h-4 gap-0.5" aria-hidden="true">
        {total === 0
          ? <div className="flex-1 rounded bg-sunken" />
          : rows.filter((r) => r.count > 0).map((r) => (
            <div key={r.label} title={`${r.label}: ${r.count}`} className={`min-w-1 rounded ${r.color}`} style={{ flexGrow: r.count, flexBasis: 0 }} />
          ))}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="flex items-center gap-1.5 text-muted">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${r.color}`} aria-hidden="true" /> {r.label}
            </dt>
            <dd className="text-lg font-semibold tabular-nums">
              {r.count} {total > 0 && <span className="text-sm font-normal text-muted">{Math.round((r.count / total) * 100)}%</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

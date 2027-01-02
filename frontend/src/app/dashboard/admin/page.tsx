'use client';

import { useCallback, useEffect, useState } from 'react';
import { Copy, Inbox, KeyRound, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction } from '@/components/use-api';
import { apiFetch, errorMessage, fmtCurrency, humanize } from '@/lib/api';
import {
  AccessDenied, Badge, Card, EmptyState, Field, LoadingState, Modal, Notice, PageHeader,
  btnDanger, btnGhost, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';
import { REVEAL_EVENT } from '@/lib/reveal';
import { PermissionsTab } from './permissions-tab';

const TABS = [
  ['users', 'Users'],
  ['permissions', 'Role permissions'],
  ['orders', 'Orders'],
  ['packages', 'Packages'],
  ['cms', 'Website copy'],
] as const;

export default function AdminCmsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [heroForm, setHeroForm] = useState({ title: '', subtitle: '', body: '' });
  const [resetLink, setResetLink] = useState<{ name: string; url: string; validHours: number } | null>(null);
  const [copied, setCopied] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();

  // A user picked in the global search is only on the first tab.
  useEffect(() => {
    const onReveal = (e: Event) => { if ((e as CustomEvent<string>).detail.startsWith('user-')) setTab('users'); };
    window.addEventListener(REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(REVEAL_EVENT, onReveal);
  }, []);

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    const [u, o, p, cms] = await Promise.all([
      apiFetch<any[]>('/users'),
      apiFetch<any[]>('/admin/orders'),
      apiFetch<any[]>('/admin/packages'),
      apiFetch<any[]>('/public/cms'),
    ]);
    setUsers(u);
    setOrders(o);
    setPackages(p);
    const hero = cms.find((c) => c.page_key === 'hero');
    if (hero) setHeroForm({ title: hero.title || '', subtitle: hero.subtitle || '', body: hero.body || '' });
    setLoaded(true);
    setLoadError('');
  }, [user?.role]);

  const reload = useCallback(() => {
    load().catch((e: unknown) => setLoadError(errorMessage(e)));
  }, [load]);

  useEffect(() => { reload(); }, [reload]);

  if (user?.role !== 'admin') {
    return <AccessDenied>Only admins can manage users, orders, packages and website copy.</AccessDenied>;
  }

  // Reload after failures too, so a rejected change does not stay on screen.
  const patch = async (path: string, body: object, done: string) => {
    await run(async () => {
      await apiFetch(path, { method: 'PATCH', body: JSON.stringify(body) });
      return done;
    });
    reload();
  };

  const createResetLink = (u: any) => run(async () => {
    const link = await apiFetch<{ url: string; validHours: number }>(`/users/${u.id}/reset-link`, { method: 'POST' });
    setCopied('');
    setResetLink({ name: u.full_name, ...link });
    reload();
  });

  const copyResetLink = async () => {
    try {
      await navigator.clipboard.writeText(resetLink!.url);
      setCopied('Link copied.');
    } catch {
      setCopied('Could not copy. Select the link above and copy it.');
    }
  };

  const remove = async (path: string, title: string, body: string, confirmLabel: string) => {
    if (!(await confirm({ title, body, confirmLabel }))) return;
    if (await run(async () => {
      await apiFetch(path, { method: 'DELETE' });
      return 'Deleted.';
    })) reload();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #11 & #13"
        title="Admin, Users & CMS"
        description="Accounts, role permissions, booking inquiries, packages and the sales website headline."
      />
      {error && <Notice tone="danger">{error}</Notice>}
      {loadError && <Notice tone="danger">Could not load admin data: {loadError} <button type="button" className="underline" onClick={reload}>Retry</button></Notice>}
      {message && <Notice tone="success">{message}</Notice>}

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([value, text]) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => { clear(); setTab(value); }}
            className={`-mb-px min-h-11 shrink-0 border-b-2 px-4 text-sm font-medium -outline-offset-2 ${tab === value ? 'border-brand text-brand-strong' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {text}
            {loaded && value === 'users' && ` (${users.length})`}
            {loaded && value === 'orders' && ` (${orders.length})`}
          </button>
        ))}
      </div>

      {!loaded ? (!loadError && <LoadingState label="Loading admin data..." />) : (
        <>
          {tab === 'users' && (
            <Card flush>
              <table className="data-table">
                <thead><tr><th>User</th><th>Role</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} id={`user-${u.id}`}>
                      <td>
                        <p className="font-medium">{u.full_name}{u.id === user.id && <span className="font-normal text-muted"> (you)</span>}</p>
                        <p className="text-[13px] text-muted [overflow-wrap:anywhere]">{u.email}</p>
                        {Boolean(u.reset_requested) && <span className="mt-1 inline-block"><Badge tone="warning">Needs a reset link</Badge></span>}
                      </td>
                      <td data-label="Role">
                        <span>
                          <select aria-label={`Role for ${u.full_name}`} className="select-sm" disabled={busy || u.id === user.id} value={u.role}
                            onChange={(e) => void patch(`/users/${u.id}`, { role: e.target.value }, `${u.full_name} is now ${e.target.value}.`)}>
                            {['admin', 'couple', 'agency', 'vendor', 'guest'].map((r) => <option key={r} value={r}>{humanize(r)}</option>)}
                          </select>
                        </span>
                      </td>
                      <td data-label="Status">
                        <span>
                          <select aria-label={`Status for ${u.full_name}`} className="select-sm" disabled={busy || u.id === user.id} value={u.status}
                            onChange={(e) => void patch(`/users/${u.id}`, { status: e.target.value }, `${u.full_name} is now ${e.target.value}.`)}>
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </span>
                      </td>
                      <td>
                        {u.id !== user.id && (
                          <div className="flex gap-1 sm:justify-end">
                            <button type="button" className={btnGhost} disabled={busy} aria-label={`Create reset link for ${u.full_name}`} onClick={() => void createResetLink(u)}>
                              <KeyRound className="h-4 w-4" /> Reset link
                            </button>
                            <button type="button" className={btnDanger} disabled={busy} aria-label={`Delete ${u.full_name}`} title="Delete"
                              onClick={() => void remove(`/users/${u.id}`, `Delete ${u.full_name}?`, 'This also permanently deletes every wedding they own, with its guests, budget and gifts. To only block sign-in, suspend them instead.', 'Delete user')}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {tab === 'permissions' && <PermissionsTab />}

          {tab === 'orders' && (
            <Card flush>
              {orders.length === 0 ? (
                <EmptyState icon={Inbox} title="No booking inquiries yet">Requests from the sales website will arrive here.</EmptyState>
              ) : (
                <table className="data-table">
                  <thead><tr><th>Customer</th><th>Package</th><th className="num">Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <p className="font-medium">{o.customer_name}</p>
                          <p className="text-[13px] text-muted [overflow-wrap:anywhere]">{[o.email, o.phone].filter(Boolean).join(' · ')}</p>
                        </td>
                        <td data-label="Package">{o.package_name || 'General'}</td>
                        <td data-label="Amount" className="num">{fmtCurrency(o.amount)}</td>
                        <td data-label="Status">
                          <span>
                            <select aria-label={`Status of ${o.customer_name}'s inquiry`} className="select-sm" disabled={busy} value={o.status}
                              onChange={(e) => void patch(`/admin/orders/${o.id}`, { status: e.target.value }, 'Order status updated.')}>
                              {['new', 'contacted', 'paid', 'closed', 'cancelled'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                            </select>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          )}

          {tab === 'packages' && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {packages.map((p) => (
                <Card key={p.id}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold">{p.name}</h2>
                    <Badge tone={p.is_featured ? 'gold' : 'neutral'}>{p.is_featured ? 'Popular' : p.audience}</Badge>
                  </div>
                  <p className="mt-1 text-2xl font-semibold tracking-tight">{fmtCurrency(p.price, p.currency)}</p>
                  <p className="mt-2 text-sm text-muted">{p.tagline}</p>
                  <div className="-mb-2 -ml-2.5 mt-3">
                    <button type="button" className={btnDanger} disabled={busy}
                      onClick={() => void remove(`/admin/packages/${p.id}`, `Delete the ${p.name} package?`, 'It will disappear from the sales website. This cannot be undone.', 'Delete package')}>
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {tab === 'cms' && (
            <Card title="Sales website headline" description="The first thing visitors read." className="max-w-2xl">
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  // No reload here: a failed save must not wipe what was typed.
                  void run(async () => {
                    await apiFetch('/admin/cms/hero', { method: 'PATCH', body: JSON.stringify(heroForm) });
                    return 'Sales website updated.';
                  });
                }}
              >
                <Field label="Headline *"><input className={inputCls} required value={heroForm.title} onChange={(e) => setHeroForm({ ...heroForm, title: e.target.value })} /></Field>
                <Field label="Subtitle"><input className={inputCls} value={heroForm.subtitle} onChange={(e) => setHeroForm({ ...heroForm, subtitle: e.target.value })} /></Field>
                <Field label="Body text"><textarea className={inputCls} rows={4} value={heroForm.body} onChange={(e) => setHeroForm({ ...heroForm, body: e.target.value })} /></Field>
                <button type="submit" disabled={busy} className={btnPrimary}>{busy ? 'Saving...' : 'Save changes'}</button>
              </form>
            </Card>
          )}
        </>
      )}

      <Modal open={resetLink !== null} onClose={() => setResetLink(null)} label="Password reset link">
        {resetLink && (
          <>
            <h2 className="text-xl font-semibold">Reset link for {resetLink.name}</h2>
            <p className="mt-2 text-sm text-muted">
              Send this only to {resetLink.name}. Anyone who opens it can set a new password. It works once, for {resetLink.validHours} hours, and replaces any earlier link.
            </p>
            <p className="mt-4 select-all break-all rounded-lg bg-sunken px-3 py-2 text-[13px]">{resetLink.url}</p>
            {copied && <p role="status" className="mt-3 text-sm font-medium">{copied}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className={btnPrimary} onClick={() => void copyResetLink()}><Copy className="h-4 w-4" /> Copy link</button>
              <button type="button" className={btnSecondary} onClick={() => setResetLink(null)}>Close</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

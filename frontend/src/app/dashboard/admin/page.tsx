'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, PageHeader, btnDanger, btnPrimary, inputCls } from '@/components/ui';

export default function AdminCmsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'users' | 'orders' | 'packages' | 'cms'>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [heroForm, setHeroForm] = useState({ title: '', subtitle: '', body: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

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
  }, [user?.role]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  if (user?.role !== 'admin') {
    return (
      <div className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]">
        Admin access required for User Management &amp; CMS.
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Scope #11 & #13"
        title="Admin, User Management & CMS"
        description="Control user roles, review Sales Website bookings, manage packages, and edit landing page copy."
      />
      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="mb-5 flex flex-wrap gap-2">
        {(['users', 'orders', 'packages', 'cms'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-sm font-medium capitalize cursor-pointer ${
              tab === t ? 'bg-[#22382c] text-white' : 'border border-[#d8d2c7] bg-white text-[#2c352f]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
              <tr><th className="p-3.5">User</th><th className="p-3.5">Role</th><th className="p-3.5">Status</th><th className="p-3.5" /></tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe2]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <p className="font-medium text-[#22382c]">{u.full_name}</p>
                    <p className="text-xs text-[#667067]">{u.email}</p>
                  </td>
                  <td className="p-3.5">
                    <select
                      className="rounded-lg border border-[#d8d2c7] bg-white px-2 py-1 text-xs"
                      value={u.role}
                      onChange={async (e) => {
                        await apiFetch(`/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ role: e.target.value }) });
                        load();
                      }}
                    >
                      {['admin', 'couple', 'agency', 'vendor', 'guest'].map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="p-3.5">
                    <select
                      className="rounded-lg border border-[#d8d2c7] bg-white px-2 py-1 text-xs"
                      value={u.status}
                      onChange={async (e) => {
                        await apiFetch(`/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                        load();
                      }}
                    >
                      <option value="active">active</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                  <td className="p-3.5">
                    {u.id !== user.id && (
                      <button className={btnDanger} onClick={async () => { await apiFetch(`/users/${u.id}`, { method: 'DELETE' }); load(); }}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
              <tr><th className="p-3.5">Customer</th><th className="p-3.5">Package</th><th className="p-3.5">Amount</th><th className="p-3.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe2]">
              {orders.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-[#667067]">No sales inquiries yet.</td></tr>}
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3.5">
                    <p className="font-medium text-[#22382c]">{o.customer_name}</p>
                    <p className="text-xs text-[#667067]">{o.email} · {o.phone}</p>
                  </td>
                  <td className="p-3.5">{o.package_name || 'General'}</td>
                  <td className="p-3.5">{fmtCurrency(o.amount)}</td>
                  <td className="p-3.5">
                    <select
                      className="rounded-lg border border-[#d8d2c7] bg-white px-2 py-1 text-xs"
                      value={o.status}
                      onChange={async (e) => {
                        await apiFetch(`/admin/orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                        load();
                      }}
                    >
                      {['new', 'contacted', 'paid', 'closed', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'packages' && (
        <div className="grid gap-4 md:grid-cols-3">
          {packages.map((p) => (
            <div key={p.id} className="rounded-2xl border border-[#e5dfd5] bg-white p-5">
              <div className="flex justify-between">
                <h3 className="font-serif-display text-2xl text-[#22382c]">{p.name}</h3>
                <Badge tone={p.is_featured ? 'gold' : 'neutral'}>{p.audience}</Badge>
              </div>
              <p className="mt-1 text-lg font-semibold text-[#45634f]">{fmtCurrency(p.price, p.currency)}</p>
              <p className="mt-2 text-xs text-[#5d685f]">{p.tagline}</p>
              <button
                className={`${btnDanger} mt-4`}
                onClick={async () => {
                  await apiFetch(`/admin/packages/${p.id}`, { method: 'DELETE' });
                  load();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'cms' && (
        <form
          className="max-w-2xl rounded-2xl border border-[#e5dfd5] bg-white p-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/admin/cms/hero', { method: 'PATCH', body: JSON.stringify(heroForm) });
            setMsg('Sales Website Hero content updated!');
          }}
        >
          <h3 className="font-serif-display text-2xl text-[#22382c]">Sales Website Hero Content</h3>
          <input className={inputCls} required placeholder="Headline" value={heroForm.title} onChange={(e) => setHeroForm({ ...heroForm, title: e.target.value })} />
          <input className={inputCls} placeholder="Subtitle" value={heroForm.subtitle} onChange={(e) => setHeroForm({ ...heroForm, subtitle: e.target.value })} />
          <textarea className={inputCls} rows={4} placeholder="Body text" value={heroForm.body} onChange={(e) => setHeroForm({ ...heroForm, body: e.target.value })} />
          <button type="submit" className={btnPrimary}>Save CMS Content</button>
        </form>
      )}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { MapPin, UserPlus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

const BLANK = {
  title: '',
  brideName: '',
  groomName: '',
  eventDate: '',
  eventTime: '17:00',
  venueName: '',
  location: '',
  mapUrl: '',
  budget: '15000',
  currency: 'USD',
  telegramChatId: '',
  coverImageUrl: '',
  notes: '',
};

export default function WeddingsPage() {
  const { user, weddings, activeWedding, activeWeddingId, setActiveWeddingId, refreshWeddings } = useAuth();
  const [form, setForm] = useState<any>(BLANK);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('vendor');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Match the wedding-management policy enforced by the backend.
  const canCreateWedding =
    user?.role === 'admin' ||
    user?.role === 'couple' ||
    user?.role === 'agency';

    const canManageWedding = (w: any) =>
    Boolean(w && canCreateWedding && (user?.role === 'admin' || w.access_role === 'owner'));

    const canManageActiveWedding = canManageWedding(
    weddings.find((w) => w.id === activeWeddingId),
  );
  const canShowForm = canCreateWedding && (
    editingId === null || canManageWedding(weddings.find((w) => w.id === editingId))
  );

  useEffect(() => {
    let cancelled = false;
    setMembers([]);
    if (activeWeddingId) {
      apiFetch<any[]>(`/weddings/${activeWeddingId}/members`)
        .then((data) => { if (!cancelled) setMembers(data); })
        .catch(() => { if (!cancelled) setMembers([]); });
    }
    return () => { cancelled = true; };
  }, [activeWeddingId, user?.id]);

  const startEdit = (w: any) => {
    if (!canManageWedding(w)) return;
    setEditingId(w.id);
    setForm({
      title: w.title || '',
      brideName: w.bride_name || '',
      groomName: w.groom_name || '',
      eventDate: w.event_date || '',
      eventTime: w.event_time || '',
      venueName: w.venue_name || '',
      location: w.location || '',
      mapUrl: w.map_url || '',
      budget: String(w.budget ?? 0),
      currency: w.currency || 'USD',
      telegramChatId: w.telegram_chat_id || '',
      coverImageUrl: w.cover_image_url || '',
      notes: w.notes || '',
    });
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    if (!canShowForm) {
      setError('You do not have permission to manage weddings.');
      return;
    }
    try {
      const payload = { ...form, budget: Number(form.budget) || 0 };
      const saved = editingId
        ? await apiFetch(`/weddings/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await apiFetch('/weddings', { method: 'POST', body: JSON.stringify(payload) });
      await refreshWeddings(saved.id);
      setEditingId(null);
      setForm(BLANK);
      setMsg('Wedding profile saved.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWeddingId || !canManageActiveWedding) return;
    setError('');
    setMsg('');
    try {
      const updated = await apiFetch<any[]>(`/weddings/${activeWeddingId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: memberEmail, memberRole }),
      });
      setMembers(updated);
      setMemberEmail('');
      setMsg('Team member assigned.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const removeMember = async (memberId: number) => {
    if (!activeWeddingId || !canManageActiveWedding) return;
    setError('');
    setMsg('');
    try {
      await apiFetch(`/weddings/${activeWeddingId}/members/${memberId}`, { method: 'DELETE' });
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setMsg('Team member removed.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #4 & #12"
        title="Weddings, Location & Team"
        description={canCreateWedding
          ? 'Manage your wedding profiles, venue map links, Telegram chat IDs, and team access.'
          : 'View your assigned wedding profiles, venue map links, and team members.'}
      />

      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Only authorized owners and admins may edit; managers may create. */}
        {canShowForm && (
          <form onSubmit={onSave} className="rounded-2xl border border-[#e5dfd5] bg-white p-6 lg:col-span-7">
            <h2 className="font-serif-display text-2xl text-[#22382c]">
              {editingId ? 'Edit Wedding Profile' : 'Create New Wedding'}
            </h2>
             <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#556157]">Wedding Title *</label>
                <input className={inputCls} required placeholder="Dara & Sokha Wedding" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Bride Name</label>
                <input className={inputCls} value={form.brideName} onChange={(e) => setForm({ ...form, brideName: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Groom Name</label>
                <input className={inputCls} value={form.groomName} onChange={(e) => setForm({ ...form, groomName: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Event Date *</label>
                <input className={inputCls} type="date" required value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Event Time</label>
                <input className={inputCls} placeholder="17:00" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Venue Name</label>
                <input className={inputCls} placeholder="Grand Ballroom" value={form.venueName} onChange={(e) => setForm({ ...form, venueName: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">City / Address</label>
                <input className={inputCls} placeholder="Phnom Penh, Cambodia" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#556157]">Google Maps URL</label>
                <input className={inputCls} placeholder="https://maps.google.com/?q=..." value={form.mapUrl} onChange={(e) => setForm({ ...form, mapUrl: e.target.value })} />
              </div>
              <div>
                 <label className="mb-1 block text-xs font-medium text-[#556157]">Budget</label>
                <input className={inputCls} type="number" min="0" step="0.01" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Currency</label>
                <select className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Telegram Chat ID (Optional)</label>
                <input className={inputCls} placeholder="-100123456789" value={form.telegramChatId} onChange={(e) => setForm({ ...form, telegramChatId: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Cover Image URL</label>
                <input className={inputCls} placeholder="https://..." value={form.coverImageUrl} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} />
              </div>
            </div>
              <div className="mt-5 flex gap-2">
              <button type="submit" className={btnPrimary}>
                {editingId ? 'Update Wedding' : 'Create Wedding'}
              </button>
              {editingId && (
                <button type="button" className={btnSecondary} onClick={() => { setEditingId(null); setForm(BLANK); }}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        {/* Wedding List + Members */}
        <div className={`space-y-5 ${canShowForm ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
          <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
            <h2 className="font-serif-display text-2xl text-[#22382c]">Your Weddings</h2>
            <div className="mt-4 space-y-3">
              {weddings.length === 0 && <p className="text-sm text-[#667067]">No weddings created yet.</p>}
              {weddings.map((w) => (
                <div
                  key={w.id}
                  className={`rounded-xl border p-4 ${w.id === activeWeddingId ? 'border-[#45634f] bg-[#f1f5ef]' : 'border-[#ebe5dc]'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#22382c]">{w.title}</p>
                      <p className="text-xs text-[#5d685f]">{w.event_date} · {fmtCurrency(w.budget, w.currency)}</p>
                      {w.map_url?.startsWith('http') && (
                        <a href={w.map_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-[#45634f] hover:underline">
                          <MapPin className="h-3 w-3" /> Map Link
                        </a>
                      )}
                    </div>
                    <Badge tone="gold">{w.access_role || (user?.role === 'admin' ? 'admin' : 'member')}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => setActiveWeddingId(w.id)} className={btnSecondary}>Select</button>
                    {canManageWedding(w) && (
                      <button onClick={() => startEdit(w)} className={btnSecondary}>Edit</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {activeWedding && (
            <div className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <h3 className="font-serif-display text-xl text-[#22382c]">Assigned Team (Agency / Vendor)</h3>
              {canManageActiveWedding && (
                <form onSubmit={addMember} className="mt-3 flex flex-wrap gap-2">
                  <input className={`${inputCls} flex-1`} type="email" required placeholder="user@email.com" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} />
                  <select className="rounded-xl border border-[#d8d2c7] bg-white px-2.5 text-sm" value={memberRole} onChange={(e) => setMemberRole(e.target.value)}>
                    <option value="agency">Agency</option>
                    <option value="vendor">Vendor</option>
                    <option value="couple">Couple</option>
                    <option value="viewer">Viewer</option>
                  </select>
                  <button type="submit" className={btnPrimary} aria-label="Add team member"><UserPlus className="h-4 w-4" /></button>
                </form>
              )}
              <ul className="mt-4 space-y-2">
                {members.length === 0 && <p className="text-xs text-[#667067]">No extra team members assigned yet.</p>}
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between rounded-xl bg-[#f7f4ef] px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium text-[#22382c]">{m.full_name}</p>
                      <p className="text-xs text-[#667067]">{m.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{m.member_role}</Badge>
                      {canManageActiveWedding && (
                        <button
                          className={btnDanger}
                          aria-label={`Remove ${m.full_name || 'team member'}`}
                          onClick={() => removeMember(m.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


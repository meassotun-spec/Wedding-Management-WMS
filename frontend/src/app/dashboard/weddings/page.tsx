'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Heart, MapPin, Pencil, Plus, Trash2, UserPlus, Wallet } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  Badge, Card, Drawer, EmptyState, Field, Notice, PageHeader,
  btnDanger, btnPrimary, btnSecondary, btnSmallOutline, inputCls, useConfirm,
} from '@/components/ui';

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
  const { t, date } = useI18n();
  const { user, weddings, activeWedding, activeWeddingId, setActiveWeddingId, refreshWeddings, can } = useAuth();
  const [form, setForm] = useState<any>(BLANK);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirm = useConfirm();
  const [members, setMembers] = useState<any[]>([]);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('vendor');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Match the wedding-management policy enforced by the backend.
  const canCreateWedding = can('weddings', 'manage');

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
    setError('');
    setMsg('');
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
    setFormOpen(true);
  };

  const closeForm = () => {
    setError('');
    setFormOpen(false);
    // Keep a half-typed new wedding; an abandoned edit is discarded.
    if (editingId !== null) {
      setEditingId(null);
      setForm(BLANK);
    }
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setMsg('');
    if (!canShowForm) {
      setError(t('You do not have permission to manage weddings.'));
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, budget: Number(form.budget) || 0 };
      const saved = editingId
        ? await apiFetch(`/weddings/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : await apiFetch('/weddings', { method: 'POST', body: JSON.stringify(payload) });
      await refreshWeddings(saved.id);
      setEditingId(null);
      setForm(BLANK);
      setFormOpen(false);
      setMsg(t('Wedding profile saved.'));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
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
      setMsg(t('Team member assigned.'));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const removeMember = async (member: any) => {
    if (!activeWeddingId || !canManageActiveWedding) return;
    const memberId: number = member.id;
    if (!(await confirm({
      title: t('Remove {name} from the team?', { name: member.full_name || t('this member') }),
      body: t('They lose access to this wedding. You can add them again later.'),
      confirmLabel: t('Remove'),
    }))) return;
    setError('');
    setMsg('');
    try {
      await apiFetch(`/weddings/${activeWeddingId}/members/${memberId}`, { method: 'DELETE' });
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setMsg(t('Team member removed.'));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const set = (key: keyof typeof BLANK) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });

  const addButton = canCreateWedding && (
    <button
      type="button"
      className={btnPrimary}
      onClick={() => { setError(''); setMsg(''); setFormOpen(true); }}
    >
      <Plus className="h-4 w-4" /> {t('New wedding')}
    </button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Scope #4 & #12"
        title={t('Weddings, Location & Team')}
        description={canCreateWedding
          ? t('Wedding profiles, venue map links, Telegram alerts and who can help.')
          : t('Your assigned weddings, venue map links and team members.')}
        actions={addButton}
      />

      {error && !formOpen && <Notice tone="danger">{t(error)}</Notice>}
      {msg && <Notice tone="success">{t(msg)}</Notice>}

      {weddings.length === 0 ? (<Card>
          <EmptyState icon={Heart} title={t('No weddings yet')} action={addButton}>
            {canCreateWedding ? t('Create a profile with the date and venue. Guests, budget and services all build on it.') : t('A wedding owner needs to add you to their team.')}
          </EmptyState>
        </Card>) : (<div className="grid items-start gap-6 xl:grid-cols-12">
          <ul className="grid gap-4 md:grid-cols-2 xl:col-span-7 xl:grid-cols-1">
            {weddings.map((w) => {
              const active = w.id === activeWeddingId;
              return (
                <li key={w.id} id={`wedding-${w.id}`} className={`rounded-2xl border bg-surface p-5 shadow-card ${active ? 'border-brand ring-1 ring-brand' : 'border-line'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{w.title}</h2>
                    <Badge tone="gold">{t(humanize(w.access_role || (user?.role === 'admin' ? 'admin' : 'member')))}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" aria-hidden="true" /> {date(w.event_date)}</span>
                    <span className="inline-flex items-center gap-1.5"><Wallet className="h-4 w-4" aria-hidden="true" /> {fmtCurrency(w.budget, w.currency)}</span>
                    {(w.venue_name || w.location) && (<span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> {w.venue_name || w.location}</span>)}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {active ? (<Badge tone="success">{t('Active wedding')}</Badge>) : (<button type="button" onClick={() => setActiveWeddingId(w.id)} className={btnSmallOutline}>{t('Make active')}</button>)}
                    {canManageWedding(w) && (<button type="button" onClick={() => startEdit(w)} className={btnSmallOutline}><Pencil className="h-4 w-4" /> {t('Edit')}</button>)}
                    {w.map_url?.startsWith('http') && (<a href={w.map_url} target="_blank" rel="noreferrer" className={btnSmallOutline}><MapPin className="h-4 w-4" /> {t('Open map')}</a>)}
                  </div>
                </li>
              );
            })}
          </ul>

          {activeWedding && (<Card title={t('Team')} description={t('People who can work on {name}.', { name: activeWedding.title })} className="xl:col-span-5">
              {canManageActiveWedding && (<form onSubmit={addMember} className="mb-5 flex flex-wrap items-end gap-3">
                  <Field label={t('Account email')} className="flex-1 basis-48">
                    <input className={inputCls} type="email" required value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} />
                  </Field>
                  <Field label={t('Role')} className="basis-32">
                    <select className={inputCls} value={memberRole} onChange={(e) => setMemberRole(e.target.value)}>
                      <option value="agency">{t('Agency')}</option>
                      <option value="vendor">{t('Vendor')}</option>
                      <option value="couple">{t('Couple')}</option>
                      <option value="viewer">{t('Viewer')}</option>
                    </select>
                  </Field>
                  <button type="submit" className={btnPrimary}><UserPlus className="h-4 w-4" /> {t('Add')}</button>
                </form>)}
              {members.length === 0 ? (<p className="text-sm text-muted">{t('No extra team members yet.')}</p>) : (<ul className="divide-y divide-line">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.full_name}</p>
                        <p className="truncate text-[13px] text-muted">{m.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Badge>{t(humanize(m.member_role))}</Badge>
                        {canManageActiveWedding && (<button type="button" className={btnDanger} aria-label={t('Remove {name}', { name: m.full_name || t('team member') })} title={t('Remove')} onClick={() => void removeMember(m)}>
                            <Trash2 className="h-4 w-4" />
                          </button>)}
                      </div>
                    </li>
                  ))}
                </ul>)}
            </Card>)}
        </div>)}

      {canShowForm && (<Drawer open={formOpen} onClose={closeForm} title={editingId ? t('Edit wedding') : t('New wedding')} error={error}>
          <form onSubmit={onSave} className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Wedding title *')} className="sm:col-span-2">
              <input className={inputCls} required placeholder={t('Dara & Sokha Wedding')} value={form.title} onChange={set('title')} />
            </Field>
            <Field label={t('Bride\'s name')}><input className={inputCls} value={form.brideName} onChange={set('brideName')} /></Field>
            <Field label={t('Groom\'s name')}><input className={inputCls} value={form.groomName} onChange={set('groomName')} /></Field>
            <Field label={t('Date *')}><input className={inputCls} type="date" required value={form.eventDate} onChange={set('eventDate')} /></Field>
            <Field label={t('Time')}><input className={inputCls} placeholder="17:00" value={form.eventTime} onChange={set('eventTime')} /></Field>
            <Field label={t('Venue')}><input className={inputCls} placeholder={t('Grand Ballroom')} value={form.venueName} onChange={set('venueName')} /></Field>
            <Field label={t('City or address')}><input className={inputCls} placeholder={t('Phnom Penh, Cambodia')} value={form.location} onChange={set('location')} /></Field>
            <Field label={t('Google Maps link')} hint={t('Shown on every invitation.')} className="sm:col-span-2">
              <input className={inputCls} placeholder="https://maps.google.com/?q=..." value={form.mapUrl} onChange={set('mapUrl')} />
            </Field>
            <Field label={t('Budget')}><input className={inputCls} type="number" min="0" step="0.01" value={form.budget} onChange={set('budget')} /></Field>
            <Field label={t('Currency')}>
              <select className={inputCls} value={form.currency} onChange={set('currency')}>
                <option value="USD">USD ($)</option>
                <option value="KHR">KHR (៛)</option>
              </select>
            </Field>
            <Field label={t('Cover image URL')} className="sm:col-span-2"><input className={inputCls} placeholder="https://..." value={form.coverImageUrl} onChange={set('coverImageUrl')} /></Field>
            <Field label={t('Telegram chat ID')} hint={t('Optional. Needed for gift and reminder alerts.')} className="sm:col-span-2">
              <input className={inputCls} placeholder="-100123456789" value={form.telegramChatId} onChange={set('telegramChatId')} />
            </Field>
            <div className="mt-2 flex gap-2 sm:col-span-2">
              <button type="submit" disabled={saving} className={btnPrimary}>{saving ? t('Saving...') : editingId ? t('Save changes') : t('Create wedding')}</button>
              <button type="button" className={btnSecondary} onClick={closeForm}>{t('Cancel')}</button>
            </div>
          </form>
        </Drawer>)}
    </div>
  );
}

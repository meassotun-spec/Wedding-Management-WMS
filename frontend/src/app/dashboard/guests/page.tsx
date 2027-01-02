'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Pencil, Plus, QrCode, ScanLine, Search, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, errorMessage } from '@/lib/api';
import {
  AccessDenied, Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Modal, Notice, PageHeader,
  btnDanger, btnGhost, btnPrimary, btnSecondary, btnSmallOutline, inputCls, useConfirm,
} from '@/components/ui';

type Guest = {
  id: number | string;
  full_name: string;
  phone?: string | null;
  side: string;
  party_size: number | string;
  table_id?: number | string | null;
  table_name?: string | null;
  rsvp_status: string;
  checked_in: number | string | boolean;
};

type WeddingTable = { id: number | string; name: string };
type GuestInvitation = { guestName: string; token: string; url: string; image: string };
type CheckInResult = { alreadyCheckedIn: boolean; guest: Guest };

const EMPTY_FORM = { fullName: '', phone: '', side: 'mutual', partySize: '1', tableId: '' };

function canManageGuests(role: unknown, accessRole: unknown): boolean {
  return role === 'admin' ||
    ((role === 'agency' || role === 'couple') && accessRole === 'owner');
}

export default function GuestsPage() {
  const { user, weddings, activeWeddingId } = useAuth();

  if (!activeWeddingId) return <EmptyWeddingState />;

  if (!user) {
    return <LoadingState label="Loading your account..." />;
  }

  const activeWedding = weddings?.find((w) => String(w.id) === String(activeWeddingId));
  if (!canManageGuests(user.role, activeWedding?.access_role)) {
    return (
      <div>
        <PageHeader
          eyebrow="Scope #1"
          title="Guests, QR Invitations & RSVP"
          description="Manage wedding guests and invitations."
        />
        <AccessDenied>Only the wedding owner or admin can manage wedding guests.</AccessDenied>
      </div>
    );
  }

  return (
    <GuestsWorkspace
      key={`${user.id}:${activeWeddingId}`}
      weddingId={String(activeWeddingId)}
    />
  );
}

function GuestsWorkspace({ weddingId }: { weddingId: string }) {
  const { can } = useAuth();
  const canEdit = can('guests', 'manage');
  const canSeeTables = can('tables', 'view');
  const [guests, setGuests] = useState<Guest[]>([]);
  const [tables, setTables] = useState<WeddingTable[]>([]);
  const [q, setQ] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<Guest['id'] | null>(null);
  const [scanToken, setScanToken] = useState('');
  const [qrModal, setQrModal] = useState<GuestInvitation | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [tablesError, setTablesError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);
  const confirm = useConfirm();
  const [revision, setRevision] = useState(0);

  const guestsPath = `/weddings/${weddingId}/guests`;
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setGuests([]);

    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (rsvpFilter) params.set('rsvp', rsvpFilter);

    apiFetch<Guest[]>(`${guestsPath}?${params.toString()}`)
      .then((items) => {
        if (!cancelled) setGuests(items);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [guestsPath, q, rsvpFilter, revision]);

  useEffect(() => {
    let cancelled = false;
    setTablesError('');
    if (!canSeeTables) {
      setTablesLoading(false);
      return;
    }
    setTablesLoading(true);

    apiFetch<WeddingTable[]>(`/weddings/${weddingId}/tables`)
      .then((items) => {
        if (!cancelled) setTables(items);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setTables([]);
          setTablesError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setTablesLoading(false);
      });

    return () => { cancelled = true; };
  }, [weddingId, revision, canSeeTables]);

  const runAction = async (action: () => Promise<void>) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await action();
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(false);
  };

  const closeForm = () => {
    if (actionLock.current) return;
    setError('');
    // Keep a half-typed new guest; an abandoned edit is discarded.
    if (editingId !== null) resetForm();
    else setFormOpen(false);
  };

  const startEdit = (guest: Guest) => {
    if (actionLock.current || loading) return;
    setMsg('');
    setError('');
    setEditingId(guest.id);
    setForm({
      fullName: guest.full_name,
      phone: guest.phone ?? '',
      side: guest.side || 'mutual',
      partySize: String(guest.party_size ?? 1),
      tableId: guest.table_id == null ? '' : String(guest.table_id),
    });
    setFormOpen(true);
  };

  const saveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      const fullName = form.fullName.trim();
      const partySize = Number(form.partySize);
      if (!fullName) throw new Error('Guest name is required.');
      if (!Number.isSafeInteger(partySize) || partySize < 1) {
        throw new Error('Party size must be a whole number of at least 1.');
      }

      const updating = editingId !== null;
      await apiFetch(updating ? `${guestsPath}/${editingId}` : guestsPath, {
        method: updating ? 'PATCH' : 'POST',
        body: JSON.stringify({
          fullName,
          phone: form.phone.trim(),
          side: form.side,
          partySize,
          tableId: form.tableId ? Number(form.tableId) : null,
        }),
      });
      resetForm();
      setMsg(updating ? 'Guest updated.' : 'Guest added with unique QR invitation.');
      refresh();
    });
  };

  const checkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      const token = scanToken.trim();
      if (!token) throw new Error('Enter an invite token or URL.');
      const res = await apiFetch<CheckInResult>(`${guestsPath}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
       setMsg(res.alreadyCheckedIn
        ? `${res.guest.full_name} was already checked in.`
        : `Checked in ${res.guest.full_name}!`);
      setScanToken('');
      refresh();
    });
  };

  const markIn = async (guest: Guest) => {
    await runAction(async () => {
      await apiFetch(`${guestsPath}/${guest.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ checkedIn: true }),
      });
      setMsg(`Checked in ${guest.full_name}!`);
      refresh();
    });
  };

  const showQr = async (guest: Guest) => {
    await runAction(async () => {
      const data = await apiFetch<GuestInvitation>(`${guestsPath}/${guest.id}/qr`);
      setQrModal(data);
    });
  };

  const removeGuest = async (guest: Guest) => {
    if (actionLock.current) return;
    if (!(await confirm({
      title: `Delete ${guest.full_name}?`,
      body: 'Their QR invitation link will stop working. This cannot be undone.',
      confirmLabel: 'Delete guest',
    }))) return;
    await runAction(async () => {
      await apiFetch(`${guestsPath}/${guest.id}`, { method: 'DELETE' });
      if (editingId !== null && String(editingId) === String(guest.id)) resetForm();
      setMsg('Guest deleted.');
      refresh();
    });
  };

  const copyLink = async () => {
    if (!qrModal) return;
    setError('');
    setMsg('');
    try {
      if (!navigator.clipboard) throw new Error('Clipboard is unavailable.');
      await navigator.clipboard.writeText(qrModal.url);
      setMsg('Invitation link copied!');
    } catch {
      setError('Could not copy the link. Select the invitation URL and copy it manually.');
    }
  };

  const filtered = Boolean(q.trim() || rsvpFilter);

  return (
    <div>
      <PageHeader
        eyebrow="Scope #1"
        title="Guests, QR Invitations & RSVP"
        description="Every guest gets a personal QR invitation with an RSVP page. Check them in here on the day."
        actions={canEdit && (
          <button type="button" className={btnPrimary} onClick={() => { setError(''); setMsg(''); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> Add guest
          </button>
        )}
      />

      {error && !formOpen && !qrModal && <Notice tone="danger">{error}</Notice>}
      {tablesError && (
        <Notice tone="danger">
          Could not load tables: {tablesError} <button type="button" className="underline" onClick={refresh}>Retry</button>
        </Notice>
      )}
      {msg && !qrModal && <Notice tone="success">{msg}</Notice>}

      {canEdit && (
        <form onSubmit={checkIn} className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl bg-brand-deep p-5 text-white">
          <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
            <ScanLine className="h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-semibold">Quick check-in</h2>
              <p className="text-sm text-white/80">Scan or paste an invitation link or token.</p>
            </div>
          </div>
          <div className="flex flex-1 basis-72 gap-2">
            <input aria-label="Invitation token or link" className={inputCls} disabled={busy} required placeholder="Invitation token or link" value={scanToken} onChange={(e) => setScanToken(e.target.value)} />
            <button type="submit" disabled={busy} className={`${btnSecondary} shrink-0 border-transparent`}>Check in</button>
          </div>
        </form>
      )}

      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-0 flex-1 basis-56 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input type="search" aria-label="Search guests" className={`${inputCls} !pl-9`} placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select aria-label="Filter by RSVP" className={`${inputCls} !w-44`} value={rsvpFilter} onChange={(e) => setRsvpFilter(e.target.value)}>
            <option value="">All replies</option>
            <option value="yes">Attending</option>
            <option value="pending">Waiting</option>
            <option value="no">Declined</option>
          </select>
          {!loading && !loadError && (
            <p className="text-sm text-muted sm:ml-auto">{guests.length} {guests.length === 1 ? 'invitation' : 'invitations'}</p>
          )}
        </div>

        {loading ? (
          <p role="status" className="px-5 py-12 text-center text-sm text-muted">Loading guests...</p>
        ) : loadError ? (
          <div className="p-5">
            <Notice tone="danger" className="">
              Could not load guests: {loadError} <button type="button" className="underline" onClick={refresh}>Try again</button>
            </Notice>
          </div>
        ) : guests.length === 0 ? (
          filtered ? (
            <EmptyState icon={Search} title="No guests match" action={
              <button type="button" className={btnSecondary} onClick={() => { setQ(''); setRsvpFilter(''); }}>Clear filters</button>
            }>Try another name, phone number or reply status.</EmptyState>
          ) : (
            <EmptyState icon={Users} title="No guests yet" action={canEdit && (
              <button type="button" className={btnPrimary} onClick={() => setFormOpen(true)}><Plus className="h-4 w-4" /> Add guest</button>
            )}>Add your first guest to create their QR invitation.</EmptyState>
          )
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Guest</th><th>Side</th><th className="num">Party</th><th>Table</th><th>RSVP</th><th>Check-in</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {guests.map((g) => (
                <tr key={g.id} id={`guest-${g.id}`}>
                  <td>
                    <p className="font-medium">{g.full_name}</p>
                    {g.phone && <p className="text-[13px] text-muted">{g.phone}</p>}
                  </td>
                  <td data-label="Side" className="capitalize">{g.side}</td>
                  <td data-label="Party" className="num">{g.party_size}</td>
                  <td data-label="Table">{g.table_name || '—'}</td>
                  <td data-label="RSVP">
                    <span>
                      <Badge tone={g.rsvp_status === 'yes' ? 'success' : g.rsvp_status === 'no' ? 'danger' : 'warning'}>
                        {g.rsvp_status === 'yes' ? 'Attending' : g.rsvp_status === 'no' ? 'Declined' : 'Waiting'}
                      </Badge>
                    </span>
                  </td>
                  <td data-label="Check-in">
                    <span>
                      {Boolean(Number(g.checked_in)) ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-success"><CheckCircle2 className="h-4 w-4" /> Arrived</span>
                      ) : !canEdit ? 'Not yet' : (
                        <button type="button" className={btnSmallOutline} disabled={busy} onClick={() => markIn(g)}>Check in</button>
                      )}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-1 sm:justify-end">
                      <button type="button" className={btnGhost} disabled={busy} onClick={() => showQr(g)} aria-label={`Show QR invitation for ${g.full_name}`}>
                        <QrCode className="h-4 w-4" /> QR
                      </button>
                      {canEdit && (
                        <>
                          <button type="button" className={btnGhost} disabled={busy} onClick={() => startEdit(g)} aria-label={`Edit ${g.full_name}`} title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" className={btnDanger} disabled={busy} onClick={() => removeGuest(g)} aria-label={`Delete ${g.full_name}`} title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Drawer
        open={formOpen}
        onClose={closeForm}
        title={editingId !== null ? 'Edit guest' : 'Add guest'}
        description={editingId !== null ? undefined : 'A unique QR invitation is created automatically.'}
        error={error}
      >
        <form onSubmit={saveGuest} className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *" className="sm:col-span-2">
            <input className={inputCls} disabled={busy} required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} type="tel" disabled={busy} placeholder="012 345 678" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Party size *">
            <input className={inputCls} disabled={busy} type="number" min="1" step="1" required value={form.partySize} onChange={(e) => setForm({ ...form, partySize: e.target.value })} />
          </Field>
          <Field label="Side">
            <select className={inputCls} disabled={busy} value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
              <option value="mutual">Mutual</option>
              <option value="bride">Bride&apos;s side</option>
              <option value="groom">Groom&apos;s side</option>
            </select>
          </Field>
          {canSeeTables && (
            <Field label="Table" hint={!tablesLoading && !tablesError && tables.length === 0 ? 'No tables yet. You can assign one later.' : undefined}>
              <select className={inputCls} disabled={tablesLoading || busy || Boolean(tablesError)} value={form.tableId} onChange={(e) => setForm({ ...form, tableId: e.target.value })}>
                <option value="">Not assigned</option>
                {tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
          )}
          <div className="mt-2 flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy || tablesLoading || Boolean(tablesError)} className={btnPrimary}>
              {busy ? 'Saving...' : editingId !== null ? 'Save changes' : 'Add guest'}
            </button>
            <button type="button" disabled={busy} className={btnSecondary} onClick={closeForm}>Cancel</button>
          </div>
        </form>
      </Drawer>

      <Modal open={qrModal !== null} onClose={() => { setQrModal(null); setMsg(''); setError(''); }} label="Guest invitation QR">
        {qrModal && (
          <div className="text-center">
            <p className="text-sm text-muted">Invitation for</p>
            <h2 className="text-xl font-semibold">{qrModal.guestName}</h2>
            <img src={qrModal.image} alt={`QR code for ${qrModal.guestName}'s invitation`} className="mx-auto my-4 h-60 w-60 rounded-2xl border border-line" />
            <p className="select-all break-all rounded-lg bg-sunken px-3 py-2 text-[13px] text-muted">{qrModal.url}</p>
            {error && <Notice tone="danger" className="mt-3 text-left">{error}</Notice>}
            {msg && <Notice tone="success" className="mt-3 text-left">{msg}</Notice>}
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" className={btnPrimary} onClick={copyLink}><Copy className="h-4 w-4" /> Copy link</button>
              <a href={qrModal.url} target="_blank" rel="noreferrer" className={btnSecondary}><ExternalLink className="h-4 w-4" /> Open</a>
              <button type="button" className={btnSecondary} onClick={() => { setQrModal(null); setMsg(''); setError(''); }}>Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

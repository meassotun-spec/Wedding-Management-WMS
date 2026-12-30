'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, QrCode, ScanLine, Trash2, CheckCircle2, Copy, Pencil, X } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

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

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Request failed. Please try again.';
}

export default function GuestsPage() {
  const { user, weddings, activeWeddingId } = useAuth();

  if (!activeWeddingId) return <EmptyWeddingState />;

  if (!user) {
    return <div className="p-5 text-sm text-[#667067]">Loading your account...</div>;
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
        <div className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]">
          <AlertTriangle className="mx-auto mb-4 h-7 w-7" />
          <h2 className="text-xl font-semibold">Access Denied</h2>
          <p className="mt-2">You do not have permission to access wedding guests.</p>
          <p className="mt-1 text-sm">Only the wedding owner or admin can access this page.</p>
        </div>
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
  const [guests, setGuests] = useState<Guest[]>([]);
  const [tables, setTables] = useState<WeddingTable[]>([]);
  const [q, setQ] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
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
  const formRef = useRef<HTMLFormElement>(null);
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
    setTablesLoading(true);
    setTablesError('');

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
  }, [weddingId, revision]);

  useEffect(() => {
    if (!qrModal) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQrModal(null);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [qrModal]);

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
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    if (actionLock.current || !window.confirm(`Delete ${guest.full_name}?`)) return;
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

  return (
    <div>
      <PageHeader
        eyebrow="Scope #1"
        title="Guests, QR Invitations & RSVP"
        description="Generate unique QR invitations, share public RSVP links, and verify check-ins."
      />

      {(error || loadError || tablesError) && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error || loadError || tablesError}{tablesError && <button type="button" className="ml-2 underline" onClick={refresh}>Retry</button>}</div>}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <form ref={formRef} onSubmit={saveGuest} className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-8">
          <h2 className="font-serif-display text-xl text-[#22382c]">{editingId !== null ? 'Edit Guest' : 'Add Guest'}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input className={inputCls} disabled={busy} required placeholder="Guest full name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <input className={inputCls} disabled={busy} placeholder="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <select className={inputCls} disabled={busy} value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
              <option value="mutual">Mutual</option>
              <option value="bride">Bride Side</option>
              <option value="groom">Groom Side</option>
            </select>
            <input className={inputCls} disabled={busy} type="number" min="1" step="1" required placeholder="Party size" value={form.partySize} onChange={(e) => setForm({ ...form, partySize: e.target.value })} />
            <select className={inputCls} disabled={tablesLoading || busy || Boolean(tablesError)} value={form.tableId} onChange={(e) => setForm({ ...form, tableId: e.target.value })}>
              <option value="">Assign Table (Optional)</option>
              {tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
              <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || tablesLoading || Boolean(tablesError)} className={`${btnPrimary} disabled:opacity-50`}>
                {editingId !== null ? 'Save Changes' : 'Add Guest + QR'}
              </button>
              {editingId !== null && (
                <button type="button" disabled={busy} className={btnSecondary} onClick={resetForm}>Cancel</button>
              )}
            </div>
          </div>
        </form>

        <form onSubmit={checkIn} className="rounded-2xl border border-[#e5dfd5] bg-[#e6ece2] p-5 lg:col-span-4">
          <h2 className="flex items-center gap-2 font-serif-display text-xl text-[#22382c]">
            <ScanLine className="h-5 w-5" /> Quick QR Check-In
          </h2>
          <p className="mt-1 text-xs text-[#4f5d52]">Paste invite URL or scan token from QR reader.</p>
          <div className="mt-3 flex gap-2">
            <input className={inputCls} disabled={busy} required placeholder="Invite token or URL" value={scanToken} onChange={(e) => setScanToken(e.target.value)} />
            <button type="submit" disabled={busy} className={`${btnPrimary} disabled:opacity-50`}>Check In</button>
          </div>
        </form>
      </div>

        {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-3">
        <input className={`${inputCls} max-w-xs`} placeholder="Search name or phone..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} max-w-[180px]`} value={rsvpFilter} onChange={(e) => setRsvpFilter(e.target.value)}>
          <option value="">All RSVP</option>
          <option value="yes">Confirmed (Yes)</option>
          <option value="pending">Pending</option>
          <option value="no">Declined (No)</option>
        </select>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
            <tr>
              <th className="p-3.5">Guest</th>
              <th className="p-3.5">Side / Pax</th>
              <th className="p-3.5">Table</th>
              <th className="p-3.5">RSVP</th>
              <th className="p-3.5">Check-In</th>
              <th className="p-3.5">Actions</th>
            </tr>
          </thead>
           <tbody className="divide-y divide-[#f0ebe2]">
            {loading ? (
              <tr><td colSpan={6} className="p-6 text-center text-[#667067]">Loading guests...</td></tr>
            ) : loadError ? (
              <tr><td colSpan={6} className="p-6 text-center text-[#8e2920]">Could not load guests. <button type="button" className="underline" onClick={refresh}>Try again</button></td></tr>
            ) : guests.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-[#667067]">No guests found.</td></tr>
            ) : null}
            {!loading && !loadError && guests.map((g) => (
              <tr key={g.id} className="hover:bg-[#fbf9f5]">
                <td className="p-3.5">
                  <p className="font-medium text-[#22382c]">{g.full_name}</p>
                  <p className="text-xs text-[#667067]">{g.phone || '—'}</p>
                </td>
                <td className="p-3.5 capitalize">{g.side} · {g.party_size} pax</td>
                <td className="p-3.5">{g.table_name || '—'}</td>
                <td className="p-3.5">
                  <Badge tone={g.rsvp_status === 'yes' ? 'success' : g.rsvp_status === 'no' ? 'danger' : 'warning'}>
                    {g.rsvp_status}
                  </Badge>
                </td>
                <td className="p-3.5">
                  {Boolean(Number(g.checked_in)) ? (
                    <Badge tone="gold">Checked In</Badge>
                  ) : (
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d8d2c7] px-2 py-1 text-xs hover:bg-[#e6ece2] cursor-pointer"
                      disabled={busy}
                      onClick={() => markIn(g)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark In
                    </button>
                  )}
                </td>
                <td className="p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d8d2c7] px-2.5 py-1.5 text-xs hover:bg-[#f2eee7] cursor-pointer"
                      disabled={busy}
                      onClick={() => showQr(g)}
                    >
                      <QrCode className="h-3.5 w-3.5" /> QR
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d8d2c7] px-2.5 py-1.5 text-xs hover:bg-[#f2eee7] disabled:opacity-50"
                      onClick={() => startEdit(g)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${g.full_name}`}
                      className={`${btnDanger} disabled:opacity-50`}
                      disabled={busy}
                      onClick={() => removeGuest(g)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setQrModal(null)}>
          <div role="dialog" aria-modal="true" aria-label="Guest invitation QR" className="relative w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Close invitation" className="absolute right-4 top-4 rounded-lg p-1 text-[#556157] hover:bg-[#f7f4ef]" onClick={() => setQrModal(null)}><X className="h-5 w-5" /></button>
            <p className="text-xs uppercase tracking-[0.2em] text-[#7a5f2b]">Guest Invitation QR</p>
            <h3 className="font-serif-display mt-1 text-2xl text-[#22382c]">{qrModal.guestName}</h3>
            <img src={qrModal.image} alt="QR Code" className="mx-auto my-4 h-60 w-60 rounded-2xl border border-[#ece6dc]" />
            <p className="select-all break-all rounded-lg bg-[#f7f4ef] px-3 py-2 text-xs text-[#5d685f]">{qrModal.url}</p>
            {error && <p className="mt-2 text-xs text-[#8e2920]">{error}</p>}
            {msg && <p className="mt-2 text-xs text-[#285437]">{msg}</p>}
            <div className="mt-4 flex justify-center gap-2">
              <button
               className={btnPrimary}
                onClick={copyLink}
              >
                <Copy className="h-4 w-4" /> Copy Link
              </button>
              <a href={qrModal.url} target="_blank" rel="noreferrer" className={btnSecondary}>Open</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

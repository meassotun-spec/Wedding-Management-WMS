'use client';

import { useCallback, useEffect, useState } from 'react';
import { QrCode, ScanLine, Trash2, CheckCircle2, Copy } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function GuestsPage() {
  const { activeWeddingId } = useAuth();
  const [guests, setGuests] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState('');
  const [form, setForm] = useState({ fullName: '', phone: '', side: 'mutual', partySize: '1', tableId: '', notes: '' });
  const [scanToken, setScanToken] = useState('');
  const [qrModal, setQrModal] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (rsvpFilter) params.set('rsvp', rsvpFilter);
    const [gList, tList] = await Promise.all([
      apiFetch<any[]>(`/weddings/${activeWeddingId}/guests?${params.toString()}`),
      apiFetch<any[]>(`/weddings/${activeWeddingId}/tables`),
    ]);
    setGuests(gList);
    setTables(tList);
  }, [activeWeddingId, q, rsvpFilter]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const addGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/weddings/${activeWeddingId}/guests`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone || undefined,
          side: form.side,
          partySize: Number(form.partySize) || 1,
          tableId: form.tableId ? Number(form.tableId) : null,
          notes: form.notes || undefined,
        }),
      });
      setForm({ fullName: '', phone: '', side: 'mutual', partySize: '1', tableId: '', notes: '' });
      setMsg('Guest added with unique QR invitation.');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const checkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await apiFetch<any>(`/weddings/${activeWeddingId}/guests/check-in`, {
        method: 'POST',
        body: JSON.stringify({ token: scanToken }),
      });
      setMsg(res.alreadyCheckedIn ? `${res.guest.full_name} was already checked in.` : `Checked in ${res.guest.full_name}!`);
      setScanToken('');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #1"
        title="Guests, QR Invitations & RSVP"
        description="Generate unique QR invitations, share public RSVP links, and verify check-ins."
      />

      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <form onSubmit={addGuest} className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-8">
          <h2 className="font-serif-display text-xl text-[#22382c]">Add Guest</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input className={inputCls} required placeholder="Guest full name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <input className={inputCls} placeholder="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <select className={inputCls} value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
              <option value="mutual">Mutual</option>
              <option value="bride">Bride Side</option>
              <option value="groom">Groom Side</option>
            </select>
            <input className={inputCls} type="number" min="1" placeholder="Party size" value={form.partySize} onChange={(e) => setForm({ ...form, partySize: e.target.value })} />
            <select className={inputCls} value={form.tableId} onChange={(e) => setForm({ ...form, tableId: e.target.value })}>
              <option value="">Assign Table (Optional)</option>
              {tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button type="submit" className={btnPrimary}>Add Guest + QR</button>
          </div>
        </form>

        <form onSubmit={checkIn} className="rounded-2xl border border-[#e5dfd5] bg-[#e6ece2] p-5 lg:col-span-4">
          <h2 className="flex items-center gap-2 font-serif-display text-xl text-[#22382c]">
            <ScanLine className="h-5 w-5" /> Quick QR Check-In
          </h2>
          <p className="mt-1 text-xs text-[#4f5d52]">Paste invite URL or scan token from QR reader.</p>
          <div className="mt-3 flex gap-2">
            <input className={inputCls} required placeholder="Invite token or URL" value={scanToken} onChange={(e) => setScanToken(e.target.value)} />
            <button type="submit" className={btnPrimary}>Check In</button>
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
            {guests.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-[#667067]">No guests found.</td></tr>
            )}
            {guests.map((g) => (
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
                  {g.checked_in ? (
                    <Badge tone="gold">Checked In</Badge>
                  ) : (
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d8d2c7] px-2 py-1 text-xs hover:bg-[#e6ece2] cursor-pointer"
                      onClick={async () => {
                        await apiFetch(`/weddings/${activeWeddingId}/guests/${g.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ checkedIn: true }),
                        });
                        load();
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark In
                    </button>
                  )}
                </td>
                <td className="p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d8d2c7] px-2.5 py-1.5 text-xs hover:bg-[#f2eee7] cursor-pointer"
                      onClick={async () => {
                        const data = await apiFetch(`/weddings/${activeWeddingId}/guests/${g.id}/qr`);
                        setQrModal(data);
                      }}
                    >
                      <QrCode className="h-3.5 w-3.5" /> QR
                    </button>
                    <button
                      className={btnDanger}
                      onClick={async () => {
                        if (!confirm(`Delete ${g.full_name}?`)) return;
                        await apiFetch(`/weddings/${activeWeddingId}/guests/${g.id}`, { method: 'DELETE' });
                        load();
                      }}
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
          <div className="w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-xs uppercase tracking-[0.2em] text-[#7a5f2b]">Guest Invitation QR</p>
            <h3 className="font-serif-display mt-1 text-2xl text-[#22382c]">{qrModal.guestName}</h3>
            <img src={qrModal.image} alt="QR Code" className="mx-auto my-4 h-60 w-60 rounded-2xl border border-[#ece6dc]" />
            <p className="truncate rounded-lg bg-[#f7f4ef] px-3 py-2 text-xs text-[#5d685f]">{qrModal.url}</p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                className={btnPrimary}
                onClick={() => {
                  navigator.clipboard?.writeText(qrModal.url);
                  setMsg('Invitation link copied!');
                }}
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

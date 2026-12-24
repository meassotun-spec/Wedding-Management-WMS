'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { MapPin, Calendar, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Badge, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function PublicInvitePage() {
  const { token } = useParams<{ token: string }>();
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!token) return;
    apiFetch(`/invite/${token}`)
      .then((data) => {
        setInvite(data);
        setPartySize(data.party_size || 1);
        setNote(data.notes || '');
      })
      .catch((err) => setError(err.message || 'Invitation not found.'));
  }, [token]);

  const sendRsvp = async (rsvp: 'yes' | 'no') => {
    setSaving(true);
    setFeedback('');
    try {
      await apiFetch(`/invite/${token}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ rsvp, partySize, note }),
      });
      setInvite((prev: any) => ({ ...prev, rsvp_status: rsvp, party_size: partySize }));
      setFeedback(rsvp === 'yes' ? 'Thank you! We look forward to celebrating with you.' : 'Thank you for letting us know.');
    } catch (err: any) {
      setFeedback(err.message || 'Could not save RSVP.');
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4ef] p-6">
        <div className="max-w-md rounded-3xl border border-[#e5dfd5] bg-white p-10 text-center">
          <h1 className="font-serif-display text-3xl text-[#22382c]">Invitation Unavailable</h1>
          <p className="mt-2 text-sm text-[#5d685f]">{error}</p>
        </div>
      </div>
    );
  }

  if (!invite) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4ef] text-sm text-[#5d685f]">
        Loading invitation...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f4ef] px-4 py-12">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#c4ad82]/60 bg-white shadow-sm">
        {invite.cover_image_url && (
          <img
            src={invite.cover_image_url}
            alt={invite.title}
            className="h-64 w-full object-cover"
          />
        )}
        <div className="p-8 text-center sm:p-12">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#7a5f2b]">
            You Are Cordially Invited
          </p>
          <h1 className="font-serif-display mt-3 text-4xl text-[#22382c] sm:text-5xl">
            {invite.title}
          </h1>
          {(invite.bride_name || invite.groom_name) && (
            <p className="font-serif-display mt-2 text-xl text-[#587460]">
              {invite.bride_name} &amp; {invite.groom_name}
            </p>
          )}

          <div className="mx-auto mt-6 inline-block rounded-2xl bg-[#f7f4ef] px-6 py-4">
            <p className="text-xs uppercase tracking-widest text-[#7a5f2b]">Honored Guest</p>
            <p className="font-serif-display mt-1 text-2xl text-[#22382c]">{invite.full_name}</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <Badge tone={invite.rsvp_status === 'yes' ? 'success' : invite.rsvp_status === 'no' ? 'danger' : 'warning'}>
                RSVP: {invite.rsvp_status}
              </Badge>
              {invite.checked_in ? <Badge tone="gold">Checked In</Badge> : null}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-sm text-[#4a564c]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[#7a5f2b]" /> {invite.event_date}
            </span>
            {invite.event_time && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#7a5f2b]" /> {invite.event_time}
              </span>
            )}
            {(invite.venue_name || invite.location) && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#7a5f2b]" /> {invite.venue_name || invite.location}
              </span>
            )}
          </div>

          {invite.map_url?.startsWith('http') && (
            <a
              href={invite.map_url}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#c4ad82] px-5 py-2 text-sm font-medium text-[#7a5f2b] hover:bg-[#f7f2e7]"
            >
              <MapPin className="h-4 w-4" /> Open Wedding Location on Map
            </a>
          )}

          {/* RSVP Form */}
          <div className="mt-10 border-t border-[#ece6dc] pt-8 text-left">
            <h2 className="font-serif-display text-center text-2xl text-[#22382c]">Confirm Attendance</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Number of Guests</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className={inputCls}
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value) || 1)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#556157]">Message / Note</label>
                <input
                  className={inputCls}
                  placeholder="Best wishes!"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button disabled={saving} onClick={() => sendRsvp('yes')} className={btnPrimary}>
                <CheckCircle2 className="h-4 w-4" /> Joyfully Attending
              </button>
              <button disabled={saving} onClick={() => sendRsvp('no')} className={btnSecondary}>
                <XCircle className="h-4 w-4" /> Unable to Attend
              </button>
            </div>
            {feedback && (
              <p className="mt-4 text-center text-sm font-medium text-[#285437]">{feedback}</p>
            )}
          </div>

          {/* Pre-wedding Gallery */}
          {Array.isArray(invite.gallery) && invite.gallery.length > 0 && (
            <div className="mt-10 border-t border-[#ece6dc] pt-8">
              <h3 className="font-serif-display text-2xl text-[#22382c]">Pre-Wedding Gallery</h3>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {invite.gallery.map((g: any) => (
                  <img
                    key={g.id}
                    src={g.image_url}
                    alt={g.title}
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

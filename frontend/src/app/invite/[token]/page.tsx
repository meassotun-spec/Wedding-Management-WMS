'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { MapPin, Calendar, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch, daysUntil, fmtDate } from '@/lib/api';
import { Badge, Field, Logo, Notice, Rings, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function PublicInvitePage() {
  const { token } = useParams<{ token: string }>();
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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
    setFeedback(null);
    try {
      await apiFetch(`/invite/${token}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ rsvp, partySize, note }),
      });
      setInvite((prev: any) => ({ ...prev, rsvp_status: rsvp, party_size: partySize }));
      setFeedback({ ok: true, text: rsvp === 'yes' ? 'Thank you! We look forward to celebrating with you.' : 'Thank you for letting us know.' });
    } catch (err: any) {
      setFeedback({ ok: false, text: err.message || 'Could not save RSVP.' });
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-blush p-6">
        <div role="alert" className="w-full max-w-md rounded-3xl bg-surface p-10 text-center">
          <h1 className="text-2xl font-semibold">Invitation unavailable</h1>
          <p className="mt-2 text-muted">{error}</p>
          <p className="mt-4 text-sm text-muted">Check the link with the couple, or scan your QR code again.</p>
        </div>
      </div>
    );
  }

  if (!invite) {
    return <div role="status" className="flex min-h-screen items-center justify-center bg-blush text-sm">Opening your invitation...</div>;
  }

  const names = [invite.bride_name, invite.groom_name].filter(Boolean);
  const days = daysUntil(invite.event_date);
  const replied = invite.rsvp_status === 'yes' || invite.rsvp_status === 'no';

  return (
    <div className="min-h-screen bg-blush sm:px-6 sm:py-12">
      <main className="mx-auto max-w-2xl overflow-hidden bg-surface shadow-float sm:rounded-[32px]">
        <div className="relative isolate flex min-h-[26rem] flex-col items-center justify-end overflow-hidden bg-brand-deep px-6 pb-12 pt-24 text-center text-white">
          {invite.cover_image_url ? (
            <>
              <img src={invite.cover_image_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-deep via-brand-deep/70 to-brand-deep/20" />
            </>
          ) : (
            <Rings className="mb-8 w-52" />
          )}
          <p className="text-white/90">You are cordially invited to celebrate</p>
          <h1 className="mt-3 text-4xl font-light leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-6xl">
            {names.length ? names.join(' & ') : invite.title}
          </h1>
          {names.length > 0 && <p className="mt-3 text-white/85">{invite.title}</p>}
        </div>

        <div className="px-6 py-10 sm:px-12">
          <div className="text-center">
            <p className="text-sm text-muted">Dear</p>
            <p className="mt-1 text-2xl font-semibold [overflow-wrap:anywhere]">{invite.full_name}</p>
            {(replied || Boolean(invite.checked_in)) && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {invite.rsvp_status === 'yes' && <Badge tone="success">You are attending</Badge>}
                {invite.rsvp_status === 'no' && <Badge>You declined</Badge>}
                {invite.checked_in ? <Badge tone="gold">Checked in</Badge> : null}
              </div>
            )}
          </div>

          <dl className="mt-10 divide-y divide-line border-y border-line">
            <Detail icon={Calendar} term="Date">
              {fmtDate(invite.event_date)}
              {days !== null && days > 0 && <span className="text-muted"> · in {days} {days === 1 ? 'day' : 'days'}</span>}
            </Detail>
            {invite.event_time && <Detail icon={Clock} term="Time">{invite.event_time}</Detail>}
            {(invite.venue_name || invite.location) && (
              <Detail icon={MapPin} term="Venue">
                {[invite.venue_name, invite.location].filter(Boolean).join(', ')}
                {invite.map_url?.startsWith('http') && (
                  <a href={invite.map_url} target="_blank" rel="noreferrer" className="block py-1 font-medium text-brand underline underline-offset-4">Open in maps</a>
                )}
              </Detail>
            )}
          </dl>

          <section className="mt-10">
            <h2 className="text-xl font-semibold">{replied ? 'Change your reply' : 'Will you join us?'}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Number of guests">
                <input type="number" min={1} max={20} className={inputCls} value={partySize} onChange={(e) => setPartySize(Number(e.target.value) || 1)} />
              </Field>
              <Field label="Message to the couple">
                <input className={inputCls} placeholder="Best wishes!" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={saving} onClick={() => sendRsvp('yes')} className={`${btnPrimary} !min-h-12`}>
                <CheckCircle2 className="h-4 w-4" /> Joyfully attending
              </button>
              <button type="button" disabled={saving} onClick={() => sendRsvp('no')} className={`${btnSecondary} !min-h-12`}>
                <XCircle className="h-4 w-4" /> Unable to attend
              </button>
            </div>
            {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'} className="mt-4">{feedback.text}</Notice>}
          </section>

          {Array.isArray(invite.gallery) && invite.gallery.length > 0 && (
            <section className="mt-12">
              <h2 className="text-xl font-semibold">Our photos</h2>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {invite.gallery.map((g: any) => (
                  <img key={g.id} src={g.image_url} alt={g.title} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                ))}
              </div>
            </section>
          )}
        </div>
        <div className="flex justify-center border-t border-line py-6"><Logo /></div>
      </main>
    </div>
  );
}

function Detail({ icon: Icon, term, children }: { icon: typeof Calendar; term: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blush-strong" aria-hidden="true" />
      <dt className="w-14 shrink-0 text-muted">{term}</dt>
      <dd className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

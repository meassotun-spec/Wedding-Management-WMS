'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { MapPin, Calendar, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch, daysUntil, fmtDate, fmtKhmerDate } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Corners, Gable, LotusBand, titleCls } from '@/components/khmer';
import { LangSwitch } from '@/components/lang-switch';
import { Badge, Field, Logo, Notice, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function PublicInvitePage() {
  const { t, lang } = useI18n();
  /** Khmer wording always shows. English sits beside it until the reader picks Khmer only. */
  const en = lang === 'en';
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
      <div className="flex min-h-screen items-center justify-center bg-brand-soft p-6">
        <div role="alert" className="w-full max-w-md rounded-3xl bg-surface p-10 text-center">
          <Gable className="mx-auto mb-5 w-36 text-gold-strong" />
          <h1 className="text-2xl font-semibold">{t('Invitation unavailable')}</h1>
          <p className="mt-2 text-muted">{t(error)}</p>
          <p className="mt-4 text-sm text-muted">{t('Check the link with the couple, or scan your QR code again.')}</p>
        </div>
      </div>
    );
  }

  if (!invite) {
    return <div role="status" className="flex min-h-screen items-center justify-center bg-brand-soft text-sm">{t('Opening your invitation...')}</div>;
  }

  const names = [invite.bride_name, invite.groom_name].filter(Boolean);
  const heading = names.length ? names.join(' & ') : invite.title;
  const days = daysUntil(invite.event_date);
  const replied = invite.rsvp_status === 'yes' || invite.rsvp_status === 'no';

  return (
    <div className="min-h-screen bg-brand-soft sm:px-6 sm:py-12">
      <div className="mx-auto flex max-w-2xl justify-end sm:-mt-8 sm:mb-2"><LangSwitch className="hover:!bg-surface" /></div>
      <main className="mx-auto max-w-2xl overflow-hidden bg-surface shadow-float sm:rounded-[32px]">
        <div className="relative isolate overflow-hidden bg-brand-deep text-center text-white">
          {invite.cover_image_url && (
            <>
              <img src={invite.cover_image_url} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-brand-deep via-brand-deep/80 to-brand-deep/75" />
            </>
          )}
          <div className="relative m-3 overflow-hidden rounded-2xl border border-gold px-5 pb-12 pt-10 sm:m-5 sm:px-12 sm:pb-16 sm:pt-12">
            <Corners className="-z-10 text-gold/80" />
            <Gable className="mx-auto w-52 text-gold sm:w-72" />
            <p lang="km" className="khmer-title mt-5 text-xl text-gold-leaf sm:text-3xl">សិរីមង្គលអាពាហ៍ពិពាហ៍</p>
            {en && <p className="mt-2 text-white/90">You are cordially invited to celebrate</p>}
            <h1 className={`mt-6 text-4xl font-light leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-6xl ${titleCls(heading)}`}>
              {heading}
            </h1>
            {names.length > 0 && <p className="mt-3 text-white/85">{invite.title}</p>}
          </div>
          <LotusBand className="h-7 text-gold" />
        </div>

        <div className="px-6 py-10 sm:px-12">
          <div className="text-center">
            <p lang="km" className="text-lg text-brand">យើងខ្ញុំសូមគោរពអញ្ជើញ</p>
            {en && <p className="text-sm text-muted">With respect, we invite</p>}
            <p className={`mt-3 text-2xl font-semibold [overflow-wrap:anywhere] ${titleCls(invite.full_name)}`}>{invite.full_name}</p>
            {(replied || Boolean(invite.checked_in)) && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {invite.rsvp_status === 'yes' && <Badge tone="success">{t('You are attending')}</Badge>}
                {invite.rsvp_status === 'no' && <Badge>{t('You declined')}</Badge>}
                {invite.checked_in ? <Badge tone="gold">{t('Checked in')}</Badge> : null}
              </div>
            )}
          </div>

          <dl className="mt-10 divide-y divide-line border-y border-line">
            <Detail icon={Calendar} khmer="កាលបរិច្ឆេទ" term={en && 'Date'}>
              <span lang="km" className="block">{fmtKhmerDate(invite.event_date)}</span>
              {en && fmtDate(invite.event_date)}
              {days !== null && days > 0 && <span className="text-muted">{en ? ` · in ${days} ${days === 1 ? 'day' : 'days'}` : t('{days} days to go', { days })}</span>}
            </Detail>
            {invite.event_time && <Detail icon={Clock} khmer="ម៉ោង" term={en && 'Time'}>{invite.event_time}</Detail>}
            {(invite.venue_name || invite.location) && (
              <Detail icon={MapPin} khmer="ទីកន្លែង" term={en && 'Venue'}>
                {[invite.venue_name, invite.location].filter(Boolean).join(', ')}
                {invite.map_url?.startsWith('http') && (
                  <a href={invite.map_url} target="_blank" rel="noreferrer" className="block py-1 font-medium text-brand underline underline-offset-4">{t('Open in maps')}</a>
                )}
              </Detail>
            )}
          </dl>

          <section className="mt-10">
            <SectionTitle khmer={replied ? 'ផ្លាស់ប្ដូរចម្លើយរបស់អ្នក' : 'តើលោកអ្នកអាចចូលរួមបានទេ?'} english={en && (replied ? 'Change your reply' : 'Will you join us?')} />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label={`ចំនួនភ្ញៀវ${en ? ' · Number of guests' : ''}`}>
                <input type="number" min={1} max={20} className={inputCls} value={partySize} onChange={(e) => setPartySize(Number(e.target.value) || 1)} />
              </Field>
              <Field label={`ពាក្យជូនពរ${en ? ' · Message to the couple' : ''}`}>
                <input className={inputCls} placeholder={t('Best wishes!')} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={saving} onClick={() => sendRsvp('yes')} className={`${btnPrimary} !min-h-12`}>
                <CheckCircle2 className="h-4 w-4" /> {en ? 'ចូលរួម · Joyfully attending' : 'ចូលរួម'}
              </button>
              <button type="button" disabled={saving} onClick={() => sendRsvp('no')} className={`${btnSecondary} !min-h-12`}>
                <XCircle className="h-4 w-4" /> {en ? 'មិនអាចចូលរួម · Unable to attend' : 'មិនអាចចូលរួម'}
              </button>
            </div>
            {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'} className="mt-4">{t(feedback.text)}</Notice>}
          </section>

          {Array.isArray(invite.gallery) && invite.gallery.length > 0 && (
            <section className="mt-12">
              <SectionTitle khmer="រូបថតរបស់យើង" english={en && 'Our photos'} />
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {invite.gallery.map((g: any) => (
                  <img key={g.id} src={g.image_url} alt={g.title} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                ))}
              </div>
            </section>
          )}
        </div>
        <LotusBand className="text-gold" />
        <div className="flex justify-center py-6"><Logo /></div>
      </main>
    </div>
  );
}

function SectionTitle({ khmer, english }: { khmer: string; english: string | false }) {
  if (!english) return <h2 lang="km" className="text-xl font-semibold">{khmer}</h2>;
  return (
    <>
      <p lang="km" className="text-brand">{khmer}</p>
      <h2 className="text-xl font-semibold">{english}</h2>
    </>
  );
}

function Detail({ icon: Icon, khmer, term, children }: { icon: typeof Calendar; khmer: string; term: string | false; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold-strong" aria-hidden="true" />
      <dt className="w-24 shrink-0 text-muted"><span lang="km" className="block">{khmer}</span>{term}</dt>
      <dd className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

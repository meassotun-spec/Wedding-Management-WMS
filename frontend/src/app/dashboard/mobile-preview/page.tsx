'use client';

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader } from '@/components/ui';

export default function MobilePreviewPage() {
  const { activeWeddingId } = useAuth();
  const [overview, setOverview] = useState<any>(null);

  useEffect(() => {
    if (!activeWeddingId) return;
    apiFetch(`/mobile/weddings/${activeWeddingId}/overview`).then(setOverview).catch(() => {});
  }, [activeWeddingId]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const w = overview?.wedding;
  const c = overview?.counts;

  return (
    <div>
      <PageHeader
        eyebrow="Scope #15"
        title="Mobile App Preview (View Only)"
        description="Consumes the strictly read-only NestJS endpoint GET /api/mobile/weddings/:id/overview designed for Flutter / React Native."
      />

      <div className="mx-auto max-w-[360px] rounded-[42px] border-[10px] border-[#22382c] bg-[#f7f4ef] p-5 shadow-2xl">
        <div className="mx-auto mb-4 h-1.5 w-20 rounded-full bg-[#22382c]/25" />
        <div className="flex items-center justify-between">
          <span className="font-serif-display text-lg text-[#22382c]">Ever After Mobile</span>
          <Badge tone="gold"><Lock className="mr-1 h-3 w-3" /> View Only</Badge>
        </div>

        <div className="mt-4 rounded-2xl bg-[#22382c] p-5 text-[#f4efe4]">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#c4ad82]">Wedding Dashboard</p>
          <h2 className="font-serif-display mt-1 text-2xl">{w?.title || 'Loading...'}</h2>
          <p className="mt-1 text-xs text-[#c7d3c9]">{w?.event_date} · {w?.venue_name || w?.location || 'Venue TBD'}</p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-center">
          {[
            ['Guests', c?.guests ?? 0],
            ['RSVP Yes', c?.rsvp_yes ?? 0],
            ['Expenses', fmtCurrency(c?.expenses ?? 0, w?.currency)],
            ['Gifts', fmtCurrency(c?.gifts ?? 0, w?.currency)],
          ].map(([k, v]) => (
            <div key={String(k)} className="rounded-2xl border border-[#e5dfd5] bg-white p-3.5">
              <p className="text-[10px] uppercase text-[#667067]">{k}</p>
              <p className="font-serif-display mt-1 text-xl text-[#22382c]">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-[#e5dfd5] bg-white p-4">
          <p className="text-xs font-semibold text-[#22382c]">Upcoming Reminders</p>
          <ul className="mt-2 space-y-1.5 text-xs text-[#556157]">
            {!overview?.nextReminders?.length && <li>No upcoming reminders.</li>}
            {overview?.nextReminders?.map((r: any) => (
              <li key={r.id} className="flex justify-between">
                <span className="truncate">{r.title}</span>
                <span>{r.event_date}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-2xl border border-[#e5dfd5] bg-white p-4">
          <p className="text-xs font-semibold text-[#22382c]">Recent Gifts</p>
          <ul className="mt-2 space-y-1.5 text-xs text-[#556157]">
            {!overview?.recentGifts?.length && <li>No gifts recorded yet.</li>}
            {overview?.recentGifts?.map((g: any) => (
              <li key={g.id} className="flex justify-between">
                <span className="truncate">{g.giver_name}</span>
                <strong>{fmtCurrency(g.amount, g.currency)}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

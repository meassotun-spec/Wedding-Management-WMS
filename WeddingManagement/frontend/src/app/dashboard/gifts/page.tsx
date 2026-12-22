'use client';

import { useCallback, useEffect, useState } from 'react';
import { QrCode, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

export default function GiftsPage() {
  const { activeWeddingId, activeWedding } = useAuth();
  const [giftsData, setGiftsData] = useState<any>({ totalConfirmed: 0, items: [] });
  const [tgLogs, setTgLogs] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [form, setForm] = useState({ giverName: '', guestId: '' as string | number, amount: '', currency: 'USD', method: 'khqr', note: '' });
  const [qrResult, setQrResult] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    const [g, logs] = await Promise.all([
      apiFetch(`/weddings/${activeWeddingId}/gifts`),
      apiFetch<any[]>(`/weddings/${activeWeddingId}/telegram/logs`),
    ]);
    setGiftsData(g);
    setTgLogs(logs);
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  // Guest Auto-Suggestion
  useEffect(() => {
    if (!activeWeddingId || form.giverName.trim().length < 1) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<any[]>(`/weddings/${activeWeddingId}/gifts/suggest-guests?q=${encodeURIComponent(form.giverName)}`)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [activeWeddingId, form.giverName]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Scope #8"
        title="Gifts, Payment QR & Telegram Alerts"
        description={`Confirmed total: ${fmtCurrency(giftsData.totalConfirmed, activeWedding?.currency)} · Auto-suggests guests from your guest list.`}
        actions={
          <button
            className={btnSecondary}
            onClick={async () => {
              const res = await apiFetch<any>(`/weddings/${activeWeddingId}/telegram/test`, { method: 'POST', body: JSON.stringify({}) });
              setMsg(`Telegram test: ${res.status}${res.reason ? ` (${res.reason})` : ''}`);
              load();
            }}
          >
            <Send className="h-4 w-4" /> Test Telegram Bot
          </button>
        }
      />

      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <form
          className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-7"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            try {
              const res = await apiFetch<any>(`/weddings/${activeWeddingId}/gifts`, {
                method: 'POST',
                body: JSON.stringify({
                  giverName: form.giverName,
                  guestId: form.guestId ? Number(form.guestId) : null,
                  amount: Number(form.amount) || 0,
                  currency: form.currency,
                  method: form.method,
                  note: form.note || undefined,
                }),
              });
              setMsg(`Gift saved! Telegram status: ${res.telegram?.status}`);
              setForm({ giverName: '', guestId: '', amount: '', currency: 'USD', method: 'khqr', note: '' });
              setSuggestions([]);
              load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <h2 className="font-serif-display text-xl text-[#22382c]">Record Gift (Auto-Suggest Guest)</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="relative sm:col-span-2">
              <input
                className={inputCls}
                required
                placeholder="Type guest name for auto-suggestion *"
                value={form.giverName}
                onChange={(e) => setForm({ ...form, giverName: e.target.value, guestId: '' })}
              />
              {suggestions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full rounded-xl border border-[#d8d2c7] bg-white shadow-lg">
                  {suggestions.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => {
                        setForm({ ...form, giverName: s.full_name, guestId: s.id });
                        setSuggestions([]);
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-[#f2eee7] cursor-pointer"
                    >
                      <span>{s.full_name}</span>
                      <span className="text-xs text-[#667067]">{s.side} · {s.phone || 'no phone'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input className={inputCls} type="number" min="0.01" step="0.01" required placeholder="Amount *" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <select className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <select className={inputCls} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              <option value="khqr">KHQR</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
            </select>
            <input className={inputCls} placeholder="Note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary}>Save Gift &amp; Notify Telegram</button>
            <button
              type="button"
              className={btnSecondary}
              onClick={async () => {
                if (!form.amount) return setError('Enter an amount to generate a demo payment QR.');
                setError('');
                const qr = await apiFetch(`/weddings/${activeWeddingId}/payments/qr`, {
                  method: 'POST',
                  body: JSON.stringify({
                    giverName: form.giverName || 'Guest',
                    amount: Number(form.amount),
                    currency: form.currency,
                    note: form.note,
                  }),
                });
                setQrResult(qr);
              }}
            >
              <QrCode className="h-4 w-4" /> Generate Demo Payment QR
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-[#d6e0d0] bg-[#e6ece2] p-5 text-center lg:col-span-5">
          <h2 className="font-serif-display text-xl text-[#22382c]">Demo KHQR Payment Card</h2>
          {!qrResult ? (
            <p className="mt-8 text-sm text-[#556157]">
              Enter an amount and click <strong>Generate Demo Payment QR</strong> to preview the QR payload (demo mode — no live bank integration).
            </p>
          ) : (
            <div className="mt-3">
              <img src={qrResult.image} alt="Payment QR" className="mx-auto h-48 w-48 rounded-2xl border bg-white p-2" />
              <p className="mt-2 font-medium text-[#22382c]">
                {fmtCurrency(qrResult.amount, qrResult.currency)} · {qrResult.externalRef}
              </p>
              <p className="mt-1 text-xs text-[#5d685f]">Webhook-ready external reference generated.</p>
            </div>
          )}
        </div>
      </div>

      {/* Gifts Table + Telegram Log */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-2xl border border-[#e5dfd5] bg-white lg:col-span-8">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ece6dc] bg-[#f7f4ef] text-xs uppercase text-[#5d685f]">
              <tr>
                <th className="p-3.5">Giver</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5">Ref</th>
                <th className="p-3.5">Telegram</th>
                <th className="p-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe2]">
              {!giftsData.items?.length && <tr><td colSpan={6} className="p-6 text-center text-[#667067]">No gifts recorded yet.</td></tr>}
              {giftsData.items?.map((g: any) => (
                <tr key={g.id}>
                  <td className="p-3.5 font-medium text-[#22382c]">{g.giver_name}</td>
                  <td className="p-3.5 font-semibold">{fmtCurrency(g.amount, g.currency)}</td>
                  <td className="p-3.5 uppercase text-xs">{g.method}</td>
                  <td className="p-3.5 font-mono text-xs">{g.payment_ref}</td>
                  <td className="p-3.5"><Badge tone={g.telegram_notified ? 'success' : 'neutral'}>{g.telegram_notified ? 'sent' : 'logged'}</Badge></td>
                  <td className="p-3.5">
                    <button className={btnDanger} onClick={async () => { await apiFetch(`/weddings/${activeWeddingId}/gifts/${g.id}`, { method: 'DELETE' }); load(); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-4">
          <h3 className="font-serif-display text-xl text-[#22382c]">Telegram Delivery Logs</h3>
          <ul className="mt-3 space-y-2 text-xs">
            {tgLogs.length === 0 && <p className="text-[#667067]">No Telegram events yet.</p>}
            {tgLogs.map((l) => (
              <li key={l.id} className="rounded-xl bg-[#f7f4ef] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase text-[#22382c]">{l.event_type}</span>
                  <Badge tone={l.delivery_status === 'sent' ? 'success' : l.delivery_status === 'failed' ? 'danger' : 'warning'}>
                    {l.delivery_status}
                  </Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-[#556157]">{l.error_message || l.message}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

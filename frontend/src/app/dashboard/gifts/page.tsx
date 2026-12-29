'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, QrCode, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

const BLANK_FORM = { giverName: '', guestId: '' as string | number, amount: '', currency: 'USD', method: 'khqr', note: '' };

function hasGiftPermission(role: string, accessRole?: string): boolean {
  return role === 'admin' ||
    ((role === 'couple' || role === 'agency') && accessRole === 'owner');
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function confirmedTotals(items: any[], defaultCurrency: 'USD' | 'KHR') {
  const totals: Partial<Record<'USD' | 'KHR', number>> = {};
  for (const gift of items) {
    if (gift.status !== 'confirmed') continue;
    if (gift.currency !== 'USD' && gift.currency !== 'KHR') continue;
    const currency: 'USD' | 'KHR' = gift.currency;
    const amount = Number(gift.amount);
    if (!Number.isFinite(amount)) continue;
    totals[currency] = (totals[currency] ?? 0) + amount;
  }
   if (!Object.keys(totals).length) totals[defaultCurrency] = 0;
  return totals;
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <div role="alert" className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">
      {message}
    </div>
  );
}

export default function GiftsPage() {
  const { user, weddings, activeWeddingId, activeWedding } = useAuth();
  const selectedWedding = weddings.find((w) => String(w.id) === String(activeWeddingId));

  if (!user) return <div role="status" className="p-6 text-[#667067]">Loading account...</div>;

  const managerRole = user.role === 'admin' || user.role === 'couple' || user.role === 'agency';
  if (!activeWeddingId && managerRole) return <EmptyWeddingState />;

   const allowed = Boolean(activeWeddingId) &&
    hasGiftPermission(user.role, selectedWedding?.access_role);

  if (!allowed) {
    return (
      <div>
        <PageHeader
          eyebrow="Scope #8"
          title="Gifts, Payment QR & Telegram Alerts"
          description="Manage wedding gifts and payment records."
        />
        <div role="alert" className="rounded-2xl border border-[#f0c7c2] bg-[#fdf1ef] p-8 text-center text-[#8e2920]">
          <AlertTriangle className="mx-auto mb-3 h-7 w-7" />
          <h2 className="mb-2 text-xl font-semibold">Access Denied</h2>
          <p>You do not have permission to access gifts and payments.</p>
          <p className="mt-1 text-sm">Only the wedding owner or admin can access this page.</p>
        </div>
      </div>
    );
  }

  return (
     <GiftsWorkspace
      key={`${user.id}:${user.role}:${activeWeddingId}`}
      weddingId={String(activeWeddingId)}
      defaultCurrency={activeWedding?.currency === 'KHR' ? 'KHR' : 'USD'}
    />
  );
}

// Mounted only for authorized users; changes of wedding or user reset all data.
function GiftsWorkspace({ weddingId, defaultCurrency }: { weddingId: string; defaultCurrency: 'USD' | 'KHR' }) {
  const [giftsData, setGiftsData] = useState<any>(null);
  const [tgLogs, setTgLogs] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [form, setForm] = useState<typeof BLANK_FORM>({ ...BLANK_FORM, currency: defaultCurrency });
  const [qrResult, setQrResult] = useState<any>(null);
  const [qrConfirmed, setQrConfirmed] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [revision, setRevision] = useState(0);

  function reload() {
    setRevision((n) => n + 1);
  }
  
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setGiftsData(null);
    setLogsLoading(true);
    setLogsError('');
    setTgLogs([]);
    setSuggestions([]);

    async function load() {
      try {
        const gifts = await apiFetch<any>(`/weddings/${weddingId}/gifts`);
        if (!gifts || !Array.isArray(gifts.items)) throw new Error('No gift data was returned.');
        if (cancelled) return;
        setGiftsData(gifts);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setLoadError(errorMessage(err, 'Unable to load gifts.'));
          setLoading(false);
          setLogsLoading(false);
        }
        return;
      }

      // Gift access succeeded. A Telegram error should not hide the gift list.
      try {
         const logs = await apiFetch<any[]>(`/weddings/${weddingId}/telegram/logs`);
        if (!cancelled) setTgLogs(Array.isArray(logs) ? logs : []);
      } catch (err) {
        if (!cancelled) setLogsError(errorMessage(err, 'Unable to load Telegram logs.'));
      } finally {
        if (!cancelled) setLogsLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [weddingId, revision]);

  const ready = !loading && !loadError && Boolean(giftsData);
  useEffect(() => {
    let cancelled = false;
    setSuggestions([]);
    if (!ready || form.guestId || form.giverName.trim().length < 1) return;
    const timer = setTimeout(() => {
      apiFetch<any[]>(`/weddings/${weddingId}/gifts/suggest-guests?q=${encodeURIComponent(form.giverName)}`)
        .then((items) => { if (!cancelled) setSuggestions(Array.isArray(items) ? items : []); })
        .catch(() => { if (!cancelled) setSuggestions([]); });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [weddingId, ready, form.giverName, form.guestId]);

  async function runAction(action: () => Promise<void>) {
    if (!ready || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, 'The request could not be completed.'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div>
        <PageHeader
          eyebrow="Scope #8"
          title="Gifts, Payment QR & Telegram Alerts"
          description="Manage wedding gifts and payment records."
        />
        {loading ? (
          <div role="status" className="rounded-2xl border border-[#e5dfd5] bg-white p-6 text-center text-[#667067]">Loading gift records...</div>
        ) : (
          <div>
            <ErrorNotice message={loadError || 'Unable to load gifts.'} />
            <button type="button" className={btnPrimary} onClick={reload}>Try Again</button>
          </div>
        )}
      </div>
    );
  }

  const totals = confirmedTotals(giftsData.items, defaultCurrency);
  const confirmedLabel = (['USD', 'KHR'] as const)
    .filter((currency) => totals[currency] !== undefined)
    .map((currency) => fmtCurrency(totals[currency] ?? 0, currency))
    .join(' / ');

  return (
     <div>
      <PageHeader
        eyebrow="Scope #8"
        title="Gifts, Payment QR & Telegram Alerts"
        description={`Confirmed recorded total (includes demo gifts): ${confirmedLabel} · Auto-suggests guests from your guest list.`}
        actions={
          <button
            type="button"
            disabled={busy}
            className={btnSecondary}
            onClick={() => runAction(async () => {
              const res = await apiFetch<any>(`/weddings/${weddingId}/telegram/test`, { method: 'POST', body: JSON.stringify({}) });
              setMsg(`Telegram test: ${res.status}${res.reason ? ` (${res.reason})` : ''}`);
              reload();
            })}
          >
            <Send className="h-4 w-4" /> Test Telegram Bot
          </button>
        }
      />

      {error && <ErrorNotice message={error} />}
      {msg && <div className="mb-4 rounded-xl border border-[#cde0d0] bg-[#e9f3ea] p-3 text-sm text-[#285437]">{msg}</div>}

      <div className="grid gap-5 lg:grid-cols-12">
        <form
          className="rounded-2xl border border-[#e5dfd5] bg-white p-5 lg:col-span-7"
          onSubmit={async (e) => {
            e.preventDefault();
            await runAction(async () => {
              const amount = Number(form.amount);
              if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a valid positive amount.');
              const res = await apiFetch<any>(`/weddings/${weddingId}/gifts`, {
                method: 'POST',
                body: JSON.stringify({
                  giverName: form.giverName,
                  guestId: form.guestId ? Number(form.guestId) : null,
                  amount,
                  currency: form.currency,
                  method: form.method,
                  note: form.note || undefined,
                }),
              });
              setMsg(`Gift saved! Telegram status: ${res.telegram?.status}`);
              setForm({ ...BLANK_FORM, currency: defaultCurrency });
              setSuggestions([]);
              reload();
            });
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
                onChange={(e) => {
                  setSuggestions([]);
                  setForm({ ...form, giverName: e.target.value, guestId: '' });
                }}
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
            <button disabled={busy} type="submit" className={btnPrimary}>Save Gift &amp; Notify Telegram</button>
            <button
              type="button"
              className={btnSecondary}
              disabled={busy}
              onClick={() => runAction(async () => {
                const amount = Number(form.amount);
                if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a valid positive amount to generate a demo payment QR.');
                const qr = await apiFetch(`/weddings/${weddingId}/payments/qr`, {
                  method: 'POST',
                  body: JSON.stringify({
                    giverName: form.giverName || 'Guest',
                    amount,
                    currency: form.currency,
                    note: form.note,
                  }),
                });
                setQrResult(qr);
                setQrConfirmed(false);
              })}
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
              <img src={qrResult.image} alt="Demo payment QR (not a bank payment)" className="mx-auto h-48 w-48 rounded-2xl border bg-white p-2" />
              <p className="mt-2 font-medium text-[#22382c]">
                {fmtCurrency(qrResult.amount, qrResult.currency)} · {qrResult.externalRef}
              </p>
                <p className="mt-1 text-xs text-[#5d685f]">Simulation only — no money is transferred or bank-verified.</p>
              {qrConfirmed ? (
                <div className="mt-3"><Badge tone="success">Demo payment confirmed</Badge></div>
              ) : qrResult.demoMode === true && (
                <button
                  type="button"
                  disabled={busy}
                  className={`${btnPrimary} mt-3`}
                  onClick={() => {
                    if (!window.confirm('Confirm this demo payment? No real money will be transferred.')) return;
                    void runAction(async () => {
                      const result = await apiFetch<any>(`/weddings/${weddingId}/payments/demo-confirm`, {
                        method: 'POST',
                        body: JSON.stringify({ externalRef: qrResult.externalRef }),
                      });
                      if (result?.status !== 'paid' || result?.demoMode !== true) {
                        throw new Error('Demo payment was not confirmed.');
                      }
                      setQrConfirmed(true);
                      setMsg('Demo payment confirmed. No real money was transferred.');
                      reload();
                    });
                  }}
                >
                  Confirm Demo Payment
                </button>
              )}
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
                  <td className="p-3.5 font-medium text-[#22382c]">
                    {g.giver_name}
                    {typeof g.note === 'string' && g.note.startsWith('Demo QR payment (not bank verified)') && (
                      <div className="mt-1"><Badge tone="warning">Demo</Badge></div>
                    )}
                  </td>
                   <td className="p-3.5 font-semibold">{fmtCurrency(g.amount, g.currency)}</td>
                  <td className="p-3.5 uppercase text-xs">{g.method}</td>
                  <td className="p-3.5 font-mono text-xs">{g.payment_ref}</td>
                  <td className="p-3.5"><Badge tone={g.telegram_notified ? 'success' : 'neutral'}>{g.telegram_notified ? 'sent' : 'logged'}</Badge></td>
                  <td className="p-3.5">
                    <button
                      type="button"
                      aria-label={`Delete gift from ${g.giver_name}`}
                      disabled={busy}
                      className={btnDanger}
                      onClick={() => {
                        if (!window.confirm('Delete this gift record?')) return;
                        void runAction(async () => {
                          await apiFetch(`/weddings/${weddingId}/gifts/${g.id}`, { method: 'DELETE' });
                          setMsg('Gift removed.');
                          reload();
                        });
                      }}
                    >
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
            {logsLoading && <li className="text-[#667067]">Loading Telegram logs...</li>}
            {logsError && <li role="alert" className="text-[#8e2920]">{logsError}</li>}
            {!logsLoading && !logsError && tgLogs.length === 0 && <li className="text-[#667067]">No Telegram events yet.</li>}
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

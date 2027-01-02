'use client';

import { useEffect, useRef, useState } from 'react';
import { Gift, QrCode, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, errorMessage, fmtCurrency, humanize } from '@/lib/api';
import {
  AccessDenied, Badge, Card, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnDanger, btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

const BLANK_FORM = { giverName: '', guestId: '' as string | number, amount: '', currency: 'USD', method: 'khqr', note: '' };

function hasGiftPermission(role: string, accessRole?: string): boolean {
  return role === 'admin' ||
    ((role === 'couple' || role === 'agency') && accessRole === 'owner');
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

export default function GiftsPage() {
  const { user, weddings, activeWeddingId, activeWedding } = useAuth();
  const selectedWedding = weddings.find((w) => String(w.id) === String(activeWeddingId));

  if (!user) return <LoadingState label="Loading account..." />;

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
        <AccessDenied>Only the wedding owner or admin can see gifts and payments.</AccessDenied>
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
  const confirm = useConfirm();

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
          <LoadingState label="Loading gift records..." />
        ) : (
          <Notice tone="danger">
            {loadError || 'Unable to load gifts.'} <button type="button" className="underline" onClick={reload}>Try again</button>
          </Notice>
        )}
      </div>
    );
  }

  const totals = confirmedTotals(giftsData.items, defaultCurrency);
  const confirmedLabel = (['USD', 'KHR'] as const)
    .filter((currency) => totals[currency] !== undefined)
    .map((currency) => fmtCurrency(totals[currency] ?? 0, currency))
    .join(' / ');

  const saveGift = async (e: React.FormEvent) => {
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
      setMsg(`Gift saved. Telegram status: ${res.telegram?.status}.`);
      setForm({ ...BLANK_FORM, currency: defaultCurrency });
      setSuggestions([]);
      reload();
    });
  };

  const generateQr = () => runAction(async () => {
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
  });

  const confirmDemoPayment = async () => {
    if (!(await confirm({
      title: 'Confirm this demo payment?',
      body: 'It is recorded as a gift. No real money will be transferred.',
      confirmLabel: 'Confirm demo payment',
      danger: false,
    }))) return;
    await runAction(async () => {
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
  };

  const removeGift = async (g: any) => {
    if (!(await confirm({
      title: `Delete the gift from ${g.giver_name}?`,
      body: `${fmtCurrency(g.amount, g.currency)} will be removed from your totals. This cannot be undone.`,
      confirmLabel: 'Delete gift',
    }))) return;
    await runAction(async () => {
      await apiFetch(`/weddings/${weddingId}/gifts/${g.id}`, { method: 'DELETE' });
      setMsg('Gift removed.');
      reload();
    });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scope #8"
        title="Gifts, Payment QR & Telegram Alerts"
        description={`Confirmed total, including demo gifts: ${confirmedLabel}`}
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
            <Send className="h-4 w-4" /> Test Telegram bot
          </button>
        }
      />

      {error && <Notice tone="danger">{error}</Notice>}
      {msg && <Notice tone="success">{msg}</Notice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card title="Record a gift" description="Guests from your list are suggested as you type." className="!overflow-visible lg:col-span-7">
          <form onSubmit={saveGift}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="relative sm:col-span-2">
                <Field label="Giver name *">
                  <input
                    className={inputCls}
                    required
                    autoComplete="off"
                    value={form.giverName}
                    onChange={(e) => {
                      setSuggestions([]);
                      setForm({ ...form, giverName: e.target.value, guestId: '' });
                    }}
                  />
                </Field>
                {suggestions.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-float">
                    {suggestions.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => {
                          setForm({ ...form, giverName: s.full_name, guestId: s.id });
                          setSuggestions([]);
                        }}
                        className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm hover:bg-sunken"
                      >
                        <span className="font-medium">{s.full_name}</span>
                        <span className="text-[13px] text-muted">{humanize(s.side)} · {s.phone || 'no phone'}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Field label="Amount *">
                <input className={inputCls} type="number" min="0.01" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </Field>
              <Field label="Currency">
                <select className={inputCls} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                  <option value="USD">USD ($)</option>
                  <option value="KHR">KHR (៛)</option>
                </select>
              </Field>
              <Field label="Method">
                <select className={inputCls} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                  <option value="khqr">KHQR</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="card">Card</option>
                </select>
              </Field>
              <Field label="Note">
                <input className={inputCls} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button disabled={busy} type="submit" className={btnPrimary}>Save gift &amp; notify Telegram</button>
              <button type="button" className={btnSecondary} disabled={busy} onClick={generateQr}>
                <QrCode className="h-4 w-4" /> Generate demo QR
              </button>
            </div>
          </form>
        </Card>

        <section className="flex flex-col items-center justify-center rounded-2xl bg-brand-deep p-6 text-center text-white lg:col-span-5">
          <h2 className="font-semibold">Demo KHQR payment</h2>
          {!qrResult ? (
            <>
              <div className="my-5 flex h-36 w-36 items-center justify-center rounded-2xl border-2 border-dashed border-white/35">
                <QrCode className="h-12 w-12 text-white/60" aria-hidden="true" />
              </div>
              <p className="max-w-xs text-sm text-white/80">
                Enter an amount, then generate a QR to preview the payment. Demo only, with no live bank connection.
              </p>
            </>
          ) : (
            <>
              <img src={qrResult.image} alt="Demo payment QR (not a bank payment)" className="mt-4 h-48 w-48 rounded-2xl bg-white p-2" />
              <p className="mt-4 text-2xl font-semibold">{fmtCurrency(qrResult.amount, qrResult.currency)}</p>
              <p className="break-all font-mono text-[13px] text-white/80">{qrResult.externalRef}</p>
              <p className="mt-2 text-sm text-white/80">Simulation only. No money is transferred or bank-verified.</p>
              {qrConfirmed ? (
                <div className="mt-4"><Badge tone="success">Demo payment confirmed</Badge></div>
              ) : qrResult.demoMode === true && (
                <button type="button" disabled={busy} className={`${btnSecondary} mt-4 border-transparent`} onClick={confirmDemoPayment}>
                  Confirm demo payment
                </button>
              )}
            </>
          )}
        </section>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-12">
        <Card flush title="Gift records" className="xl:col-span-8">
          {!giftsData.items?.length ? (
            <EmptyState icon={Gift} title="No gifts recorded yet">Gifts you save or confirm by demo QR will be listed here.</EmptyState>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th>Giver</th><th className="num">Amount</th><th>Method</th><th>Telegram</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {giftsData.items.map((g: any) => (
                  <tr key={g.id}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        {g.giver_name}
                        {typeof g.note === 'string' && g.note.startsWith('Demo QR payment (not bank verified)') && <Badge tone="warning">Demo</Badge>}
                      </div>
                      {g.payment_ref && <p className="break-all font-mono text-[13px] text-muted">{g.payment_ref}</p>}
                    </td>
                    <td data-label="Amount" className="num font-medium">{fmtCurrency(g.amount, g.currency)}</td>
                    <td data-label="Method">{humanize(g.method)}</td>
                    <td data-label="Telegram"><span><Badge tone={g.telegram_notified ? 'success' : 'neutral'}>{g.telegram_notified ? 'Sent' : 'Logged'}</Badge></span></td>
                    <td>
                      <div className="flex sm:justify-end">
                        <button type="button" aria-label={`Delete gift from ${g.giver_name}`} title="Delete" disabled={busy} className={btnDanger} onClick={() => void removeGift(g)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card flush title="Telegram delivery log" className="xl:col-span-4">
          {logsLoading ? (
            <p role="status" className="px-5 pb-5 text-sm text-muted">Loading Telegram logs...</p>
          ) : logsError ? (
            <p role="alert" className="px-5 pb-5 text-sm text-danger">{logsError}</p>
          ) : tgLogs.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted">No Telegram messages yet.</p>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto border-t border-line">
              {tgLogs.map((l) => (
                <li key={l.id} className="px-5 py-3.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{humanize(l.event_type)}</span>
                    <Badge tone={l.delivery_status === 'sent' ? 'success' : l.delivery_status === 'failed' ? 'danger' : 'warning'}>{l.delivery_status}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[13px] text-muted [overflow-wrap:anywhere]">{l.error_message || l.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

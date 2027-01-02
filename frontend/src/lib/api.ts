export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('wms_token');
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) message = data.message.join(', ');
      else if (data?.message) message = String(data.message);
      else if (data?.error) message = String(data.error);
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return (await res.text()) as unknown as T;
  }
  return res.json() as Promise<T>;
}

export function fmtCurrency(amount: number | string | null | undefined, currency = 'USD'): string {
  const n = Number(amount || 0);
  if (currency === 'KHR') {
    return `${Math.round(n).toLocaleString('en-US')}\u00A0៛`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(n);
}

export type GiftTotals = Partial<Record<'USD' | 'KHR', number>>;

/** "$200.00 + 400,000 ៛": wedding currency first, other currencies only when present. */
export function fmtGiftTotals(totals: GiftTotals | null | undefined, weddingCurrency: 'USD' | 'KHR' = 'USD'): string {
  const other = weddingCurrency === 'USD' ? 'KHR' : 'USD';
  const main = Number(totals?.[weddingCurrency] ?? 0);
  const extra = Number(totals?.[other] ?? 0);
  if (!extra) return fmtCurrency(main, weddingCurrency);
  if (!main) return fmtCurrency(extra, other);
  return `${fmtCurrency(main, weddingCurrency)} + ${fmtCurrency(extra, other)}`;
}

type Translate = (text: string, vars?: Record<string, string>) => string;

/** Net is in the wedding currency; says so when gifts in the other currency are left out. */
export function fmtNetAfterGifts(net: number, totals: GiftTotals | null | undefined, weddingCurrency: 'USD' | 'KHR', t: Translate): string {
  const other = weddingCurrency === 'USD' ? 'KHR' : 'USD';
  const note = Number(totals?.[other] ?? 0) > 0 ? ` ${t('({currency} gifts not counted)', { currency: other })}` : '';
  return `${t('Net after expenses: {amount}', { amount: fmtCurrency(net, weddingCurrency) })}${note}`;
}

export function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / 86400000);
}

const KM_DAYS = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
export const KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];

/** "2027-02-14" -> "Sun, 14 Feb 2027". Falls back to the raw value if it is not a date. */
export function fmtDate(dateStr?: string | null, lang: 'en' | 'km' = 'en'): string {
  if (!dateStr) return '—';
  const date = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  if (lang === 'km') return `${KM_DAYS[date.getDay()]} ${date.getDate()} ${KM_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).format(date);
}

/** "2027-02-14" -> "ថ្ងៃអាទិត្យ ទី១៤ ខែកុម្ភៈ ឆ្នាំ២០២៧", the way invitations write it. */
export function fmtKhmerDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const date = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const digits = (n: number) => String(n).replace(/\d/g, (d) => '០១២៣៤៥៦៧៨៩'[Number(d)]);
  return `ថ្ងៃ${KM_DAYS[date.getDay()]} ទី${digits(date.getDate())} ខែ${KM_MONTHS[date.getMonth()]} ឆ្នាំ${digits(date.getFullYear())}`;
}

/** "deposit_paid" -> "Deposit paid". */
export function humanize(value?: string | null): string {
  if (!value) return '—';
  if (value === 'mc') return 'MC';
  if (value === 'khqr') return 'KHQR';
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function errorMessage(error: unknown, fallback = 'Request failed. Please try again.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

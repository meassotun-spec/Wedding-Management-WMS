'use client';

import React from 'react';

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'gold';
}) {
  const styles = {
    neutral: 'bg-[#efece6] text-[#4c554e]',
    success: 'bg-[#e3efe5] text-[#285437]',
    warning: 'bg-[#f8efd7] text-[#805a10]',
    danger: 'bg-[#fae5e3] text-[#8e2920]',
    gold: 'bg-[#f3ecdc] text-[#7a5f2b] border border-[#dfcda6]',
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles}`}>
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'sage' | 'alert';
}) {
  const box =
    tone === 'sage'
      ? 'bg-[#e6ece2] border-[#d2dccb]'
      : tone === 'alert'
      ? 'bg-[#fdf1ef] border-[#f0c7c2]'
      : 'bg-white border-[#e5dfd5]';
  return (
    <div className={`rounded-2xl border p-5 shadow-xs ${box}`}>
      <p className="text-xs font-medium uppercase tracking-wider text-[#667067]">{label}</p>
      <p className="font-serif-display mt-2 text-3xl text-[#22382c]">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#667067]">{hint}</p>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7a5f2b]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-serif-display mt-1 text-3xl text-[#22382c] sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-[#5d685f]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyWeddingState() {
  return (
    <div className="rounded-2xl border border-dashed border-[#c9c0b1] bg-white p-10 text-center">
      <h2 className="font-serif-display text-2xl text-[#22382c]">Select or create a wedding first</h2>
      <p className="mt-2 text-sm text-[#5d685f]">
        Go to <strong>Weddings</strong> in the sidebar to create your first wedding profile.
      </p>
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-[#d8d2c7] bg-white px-3.5 py-2.5 text-sm text-[#2c352f] outline-none transition focus:border-[#45634f] focus:ring-2 focus:ring-[#45634f]/15';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#45634f] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#2f4938] disabled:opacity-50 cursor-pointer';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#d8d2c7] bg-white px-4 py-2.5 text-sm font-medium text-[#2c352f] transition hover:bg-[#f2eee7] cursor-pointer';

export const btnDanger =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-[#efd0cc] bg-white px-2.5 py-1.5 text-xs font-medium text-[#992c22] hover:bg-[#fdf0ee] cursor-pointer';

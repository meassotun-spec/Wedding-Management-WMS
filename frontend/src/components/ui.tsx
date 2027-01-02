'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Heart, Lock, X, type LucideIcon } from 'lucide-react';

/* ---------- Buttons & inputs ---------- */

const btnBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10';

export const inputCls = 'control';
export const btnPrimary = `${btnBase} bg-brand text-white hover:bg-brand-strong`;
export const btnSecondary = `${btnBase} border border-line-strong bg-surface text-ink hover:bg-sunken`;
export const btnDangerSolid = `${btnBase} bg-danger text-white hover:bg-[#8f1d17]`;

const btnSmall =
  'inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export const btnGhost = `${btnSmall} text-ink hover:bg-sunken`;
export const btnSmallOutline = `${btnSmall} border border-line-strong bg-surface text-ink hover:bg-sunken`;
export const btnDanger = `${btnSmall} text-danger hover:bg-danger-soft`;

export function Field({
  label,
  hint,
  className = '',
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block min-w-0 text-sm ${className}`}>
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] text-muted">{hint}</span>}
    </label>
  );
}

/* ---------- Brand ---------- */

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${inverted ? 'text-white' : 'text-ink'}`}>
      <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={inverted ? 'rgb(255 255 255 / .14)' : 'var(--color-brand)'} />
        <g fill="none" strokeWidth="2.4">
          <circle cx="12.5" cy="17" r="6" stroke="#fff" />
          <circle cx="19.5" cy="17" r="6" stroke="#f6b9a8" />
        </g>
      </svg>
      <span className="text-lg font-semibold tracking-tight">Ever After</span>
    </span>
  );
}

/** First letter of the name. Decorative: always shown with the name or a label. */
export function Avatar({ name }: { name: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush font-semibold text-blush-strong" aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** Two linked wedding rings. Decorative. */
export function Rings({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" className={className} aria-hidden="true">
      <g fill="none" strokeWidth="18">
        <circle cx="140" cy="120" r="100" stroke="#2b8a70" />
        <circle cx="260" cy="120" r="100" stroke="#f6b9a8" />
        {/* The first ring passes back over the second at the top crossing. */}
        <path d="M 174.2 26 A 100 100 0 0 1 221.9 62.6" stroke="#2b8a70" />
      </g>
    </svg>
  );
}

/* ---------- Surfaces ---------- */

export function Card({
  id,
  title,
  description,
  actions,
  flush = false,
  className = '',
  children,
}: {
  id?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Let the content (usually a table) reach the card's edges. */
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-card ${className}`}>
      {(title || actions) && (
        <div className={`flex flex-wrap items-center justify-between gap-3 px-5 pt-5 ${flush ? 'pb-4' : ''}`}>
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {flush ? children : <div className="p-5">{children}</div>}
    </section>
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
      <div className="min-w-0">
        {eyebrow && <p className="text-[13px] text-muted">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Title of a plain section, outside a card. */
export function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-muted">{description}</p>
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'gold';
}) {
  const styles = {
    neutral: 'bg-sunken text-muted',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
    gold: 'bg-blush text-blush-strong',
  }[tone];
  // API values arrive in lowercase ("pending").
  const text = typeof children === 'string' ? children.charAt(0).toUpperCase() + children.slice(1) : children;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium ${styles}`}>
      {text}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'sage' | 'alert';
}) {
  const alert = tone === 'alert';
  return (
    <div className={`min-w-0 rounded-2xl border p-5 shadow-card ${alert ? 'border-danger/25 bg-danger-soft' : 'border-line bg-surface'}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {Icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${alert ? 'bg-white text-danger' : 'bg-brand-soft text-brand'}`}>
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-1 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-[28px] sm:leading-9">{value}</p>
      {hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

export function Meter({ value, label, danger = false }: { value: number; label: string; danger?: boolean }) {
  const pct = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={`h-2 overflow-hidden rounded-full ${danger ? 'bg-danger-soft' : 'bg-brand-soft'}`}
    >
      <div className={`h-full rounded-full ${danger ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- Feedback ---------- */

export function Notice({
  tone,
  children,
  className = 'mb-4',
}: {
  tone: 'success' | 'danger' | 'warning' | 'info';
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    success: 'bg-success-soft text-success',
    danger: 'bg-danger-soft text-danger',
    warning: 'bg-warning-soft text-warning',
    info: 'bg-brand-soft text-brand-strong',
  }[tone];
  const Icon = tone === 'success' ? CheckCircle2 : AlertTriangle;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium ${styles} ${className}`}>
      {tone !== 'info' && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{label}</span>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-line/70" />)}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-line/70" aria-hidden="true" />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function EmptyWeddingState() {
  return (
    <Card>
      <EmptyState
        icon={Heart}
        title="Select or create a wedding first"
        action={
          <Link href="/dashboard/weddings" className={btnPrimary}>
            Go to Weddings <ArrowRight className="h-4 w-4" />
          </Link>
        }
      >
        Everything here belongs to a wedding. Choose one from the menu, or create your first profile.
      </EmptyState>
    </Card>
  );
}

export function AccessDenied({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert">
      <Card>
        <EmptyState icon={Lock} title="Access denied">{children}</EmptyState>
      </Card>
    </div>
  );
}

/* ---------- Dialogs ---------- */

function Dialog({
  open,
  onClose,
  className,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  className: string;
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Stop the page behind from scrolling.
  useEffect(() => {
    if (!open) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = previous; };
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(e) => {
        // File inputs also fire a bubbling "cancel"; only react to our own.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onClose={() => { if (open) onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {open && children}
    </dialog>
  );
}

/** Side panel for add/edit forms. */
export function Drawer({
  open,
  onClose,
  title,
  description,
  error,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose} className="drawer" label={title}>
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" className={btnGhost} onClick={onClose} aria-label="Close panel">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {error && <Notice tone="danger">{error}</Notice>}
          {children}
        </div>
      </div>
    </Dialog>
  );
}

export function Modal({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose} className="modal" label={label}>
      <div className="p-6">{children}</div>
    </Dialog>
  );
}

type ConfirmOptions = { title: string; body?: string; confirmLabel?: string; danger?: boolean };
type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [request, setRequest] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (options) => new Promise((resolve) => setRequest({ ...options, resolve })),
    [],
  );

  const finish = (ok: boolean) => {
    request?.resolve(ok);
    setRequest(null);
  };

  const danger = request?.danger ?? true;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={request !== null} onClose={() => finish(false)} label={request?.title ?? 'Confirm'}>
        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{request?.title}</h2>
        {request?.body && <p className="mt-2 text-sm text-muted">{request.body}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={() => finish(false)}>Cancel</button>
          <button type="button" className={danger ? btnDangerSolid : btnPrimary} onClick={() => finish(true)}>
            {request?.confirmLabel ?? 'Delete'}
          </button>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

/** `if (!(await confirm({ title }))) return;` */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}

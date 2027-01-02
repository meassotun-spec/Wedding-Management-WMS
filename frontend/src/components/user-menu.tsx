'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import type { AuthUser } from '@/components/auth-context';
import { humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Avatar } from '@/components/ui';

const itemCls = 'flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-medium hover:bg-sunken -outline-offset-2';

/** Avatar button with account details, profile link and sign out. */
export function UserMenu({
  user,
  onSignOut,
  inDashboard = false,
}: {
  user: AuthUser;
  onSignOut: () => void;
  /** Shows the name beside the avatar, and drops the link to where you already are. */
  inDashboard?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('Account menu for {name}', { name: user.fullName })}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-11 min-w-11 items-center justify-center hover:bg-sunken ${inDashboard ? 'gap-2.5 rounded-full md:rounded-[10px] md:px-2' : 'rounded-full'}`}
      >
        <Avatar name={user.fullName} />
        {inDashboard && (<>
            <span className="hidden max-w-44 text-left md:block">
              <span className="block truncate text-sm font-medium leading-5">{user.fullName}</span>
              <span className="block text-[13px] leading-4 text-muted">{t(humanize(user.role))}</span>
            </span>
            <ChevronDown className="hidden h-4 w-4 shrink-0 text-muted md:block" aria-hidden="true" />
          </>)}
      </button>
      {open && (<div className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-float">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="truncate text-[13px] text-muted" title={user.email}>{user.email}</p>
            <p className="text-[13px] text-muted">{t(humanize(user.role))}</p>
          </div>
          <div className="py-1">
            {!inDashboard && (<Link href="/dashboard" className={itemCls}>
                <LayoutDashboard className="h-4 w-4 text-muted" aria-hidden="true" /> {t('Workspace')}
              </Link>)}
            <Link href="/dashboard/profile" className={itemCls} onClick={() => setOpen(false)}>
              <UserRound className="h-4 w-4 text-muted" aria-hidden="true" /> {t('My profile')}
            </Link>
            <button type="button" className={itemCls} onClick={() => { setOpen(false); onSignOut(); }}>
              <LogOut className="h-4 w-4 text-muted" aria-hidden="true" /> {t('Sign out')}
            </button>
          </div>
        </div>)}
    </div>
  );
}

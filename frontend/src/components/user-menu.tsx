'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import type { AuthUser } from '@/components/auth-context';
import { Avatar } from '@/components/ui';

const itemCls = 'flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-medium hover:bg-sunken -outline-offset-2';

/** Avatar button with account details, a workspace link and sign out. */
export function UserMenu({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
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
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Account menu for ${user.fullName}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-sunken"
      >
        <Avatar name={user.fullName} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-float">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="truncate text-[13px] text-muted" title={user.email}>{user.email}</p>
            <p className="text-[13px] capitalize text-muted">{user.role}</p>
          </div>
          <div className="py-1">
            <Link href="/dashboard" className={itemCls}>
              <LayoutDashboard className="h-4 w-4 text-muted" aria-hidden="true" /> Workspace
            </Link>
            <Link href="/dashboard/profile" className={itemCls}>
              <UserRound className="h-4 w-4 text-muted" aria-hidden="true" /> My profile
            </Link>
            <button type="button" className={itemCls} onClick={() => { setOpen(false); onSignOut(); }}>
              <LogOut className="h-4 w-4 text-muted" aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

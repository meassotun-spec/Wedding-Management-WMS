'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Heart,
  Users,
  Sparkles,
  Armchair,
  Package,
  Image as ImageIcon,
  Wallet,
  Gift,
  Bell,
  BarChart3,
  Smartphone,
  Shield,
  LogOut,
  Menu,
  X,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { Badge, ConfirmProvider, Logo, btnGhost } from '@/components/ui';
import { daysUntil, fmtDate } from '@/lib/api';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who can open the page. The API enforces this too; here it only avoids dead ends. */
  access?: 'owner' | 'owner-or-vendor' | 'admin';
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Plan',
    items: [
      { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/dashboard/weddings', label: 'Weddings & Location', icon: Heart },
      { href: '/dashboard/reminders', label: 'Reminders', icon: Bell },
    ],
  },
  {
    title: 'Guests',
    items: [
      { href: '/dashboard/guests', label: 'Guests & QR RSVP', icon: Users, access: 'owner' },
      { href: '/dashboard/tables', label: 'Tables & Seating', icon: Armchair },
      { href: '/dashboard/gallery', label: 'Pre-Wedding Photos', icon: ImageIcon },
    ],
  },
  {
    title: 'Suppliers',
    items: [
      { href: '/dashboard/services', label: 'Services & Decor', icon: Sparkles, access: 'owner-or-vendor' },
      { href: '/dashboard/stock', label: 'Stock Ledger', icon: Package },
    ],
  },
  {
    title: 'Money',
    items: [
      { href: '/dashboard/budget', label: 'Budget & Expenses', icon: Wallet, access: 'owner' },
      { href: '/dashboard/gifts', label: 'Gifts, QR & Telegram', icon: Gift, access: 'owner' },
      { href: '/dashboard/reports', label: 'Reports & Export', icon: BarChart3, access: 'owner' },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/dashboard/mobile-preview', label: 'Mobile (View Only)', icon: Smartphone },
      { href: '/dashboard/admin', label: 'Admin & CMS', icon: Shield, access: 'admin' },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, weddings, activeWeddingId, activeWedding, setActiveWeddingId, logout } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (loading || !user) {
    return (
      <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-4 text-sm text-muted">
        <Logo />
        Loading workspace...
      </div>
    );
  }

  const canSee = (access: NavItem['access']) => {
    if (!access || user.role === 'admin') return true;
    if (access === 'admin') return false;
    // No wedding yet: owners still see the full menu, vendors only their part.
    const isOwner = ['couple', 'agency'].includes(user.role) &&
      (!activeWedding || activeWedding.access_role === 'owner');
    return isOwner || (access === 'owner-or-vendor' && user.role === 'vendor');
  };

  const days = daysUntil(activeWedding?.event_date);

  const navContent = (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Link href="/" aria-label="Ever After home"><Logo /></Link>
        <button type="button" className={`${btnGhost} lg:hidden`} onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Workspace" className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => canSee(item.access));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="mb-1 px-3 text-[13px] text-muted">{group.title}</p>
              <ul className="space-y-0.5">
                {items.map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setOpen(false)}
                        className={`flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors lg:min-h-9 ${
                          active ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-sunken'
                        }`}
                      >
                        <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-brand' : 'text-muted'}`} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 border-t border-line p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush font-semibold text-blush-strong" aria-hidden="true">
          {user.fullName.trim().charAt(0).toUpperCase() || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.fullName}</p>
          <p className="truncate text-[13px] text-muted" title={user.email}>{user.email}</p>
          <p className="text-[13px] capitalize text-muted">{user.role}</p>
        </div>
        <button
          type="button"
          aria-label="Sign out"
          title="Sign out"
          className={btnGhost}
          onClick={() => {
            logout();
            router.push('/login');
          }}
        >
          <LogOut className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );

  return (
    <ConfirmProvider>
      <div className="flex min-h-screen">
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{navContent}</aside>

        {open && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div className="w-72 max-w-[85vw]">{navContent}</div>
            <button type="button" aria-label="Close menu" className="flex-1 bg-brand-deep/50" onClick={() => setOpen(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-8">
            <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} -ml-2 lg:hidden`} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <select
              aria-label="Active wedding"
              value={activeWeddingId ?? ''}
              onChange={(e) => setActiveWeddingId(Number(e.target.value))}
              disabled={weddings.length === 0}
              className="select-sm min-w-0 max-w-sm flex-1 !min-h-10 !text-sm"
            >
              {weddings.length === 0 && <option value="">No weddings yet</option>}
              {weddings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} · {fmtDate(w.event_date)}
                </option>
              ))}
            </select>
            {days !== null && (
              <span className="hidden md:block">
                <Badge tone="gold">{days > 0 ? `${days} days to go` : days === 0 ? 'Today' : `${-days} days ago`}</Badge>
              </span>
            )}
            <Link href="/" className={`${btnGhost} ml-auto shrink-0`} aria-label="Sales website">
              <span className="hidden sm:inline">Sales website</span> <ExternalLink className="h-4 w-4" />
            </Link>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:p-8">{children}</main>
        </div>
      </div>
    </ConfirmProvider>
  );
}

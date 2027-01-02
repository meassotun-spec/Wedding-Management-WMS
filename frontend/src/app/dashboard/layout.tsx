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
  Menu,
  X,
  KeyRound,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { AccessDenied, Badge, ConfirmProvider, Logo, Notice, btnGhost } from '@/components/ui';
import { LotusBand } from '@/components/khmer';
import { GlobalSearch } from '@/components/global-search';
import { LangSwitch } from '@/components/lang-switch';
import { UserMenu } from '@/components/user-menu';
import { daysUntil } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { ModuleKey } from '@/lib/permissions';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who can open the page. The API enforces this too; here it only avoids dead ends. */
  access?: 'owner' | 'owner-or-vendor' | 'admin';
  /** The permission an admin can switch off per role. */
  module?: ModuleKey;
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Plan',
    items: [
      { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { href: '/dashboard/weddings', label: 'Weddings & Location', icon: Heart },
      { href: '/dashboard/reminders', label: 'Reminders', icon: Bell, module: 'reminders' },
    ],
  },
  {
    title: 'Guests',
    items: [
      { href: '/dashboard/guests', label: 'Guests & QR RSVP', icon: Users, access: 'owner', module: 'guests' },
      { href: '/dashboard/tables', label: 'Tables & Seating', icon: Armchair, module: 'tables' },
      { href: '/dashboard/gallery', label: 'Pre-Wedding Photos', icon: ImageIcon, module: 'gallery' },
    ],
  },
  {
    title: 'Suppliers',
    items: [
      { href: '/dashboard/services', label: 'Services & Decor', icon: Sparkles, access: 'owner-or-vendor', module: 'services' },
      { href: '/dashboard/stock', label: 'Stock Ledger', icon: Package, module: 'stock' },
    ],
  },
  {
    title: 'Money',
    items: [
      { href: '/dashboard/budget', label: 'Budget & Expenses', icon: Wallet, access: 'owner', module: 'budget' },
      { href: '/dashboard/gifts', label: 'Gifts, QR & Telegram', icon: Gift, access: 'owner', module: 'gifts' },
      { href: '/dashboard/reports', label: 'Reports & Export', icon: BarChart3, access: 'owner', module: 'reports' },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/dashboard/mobile-preview', label: 'Mobile (View Only)', icon: Smartphone, module: 'mobile' },
      { href: '/dashboard/admin', label: 'Admin & CMS', icon: Shield, access: 'admin' },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { t, date } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, weddings, activeWeddingId, activeWedding, setActiveWeddingId, logout, can } = useAuth();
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
        {t('Loading workspace...')}
      </div>
    );
  }

  const canSee = ({ access, module }: NavItem) => {
    if (module && !can(module, 'view')) return false;
    if (!access || user.role === 'admin') return true;
    if (access === 'admin') return false;
    // No wedding yet: owners still see the full menu, vendors only their part.
    const isOwner = ['couple', 'agency'].includes(user.role) &&
      (!activeWedding || activeWedding.access_role === 'owner');
    return isOwner || (access === 'owner-or-vendor' && user.role === 'vendor');
  };

  const currentModule = NAV_GROUPS.flatMap((g) => g.items).find((item) => item.href === pathname)?.module;
  const blocked = currentModule !== undefined && !can(currentModule, 'view');
  // Reports and the mobile preview have nothing to edit, so they need no notice.
  const viewOnly = currentModule !== undefined && !blocked && !can(currentModule, 'manage') &&
    !['reports', 'mobile'].includes(currentModule);

  const days = daysUntil(activeWedding?.event_date);
  const countdown = days === null ? '' : days > 0 ? t('{days} days to go', { days }) : days === 0 ? t('Today') : t('{days} days ago', { days: -days });

  const searchPages = [
    ...NAV_GROUPS.flatMap((g) => g.items).filter((item) => canSee(item)),
    { href: '/dashboard/profile', label: 'My profile & settings', icon: UserRound },
    { href: '/dashboard/profile/password', label: 'Change password', icon: KeyRound },
  ];

  const navContent = (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <div className="flex h-16 shrink-0 items-center justify-between px-5">
        <Link href="/" aria-label={t('Ever After home')}><Logo /></Link>
        <button type="button" className={`${btnGhost} lg:hidden`} onClick={() => setOpen(false)} aria-label={t('Close menu')}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-line px-4 pb-4">
        <div className="mb-1.5 flex min-h-6 items-center justify-between gap-2">
          <span className="text-[13px] text-muted">{activeWedding ? date(activeWedding.event_date) : t('Active wedding')}</span>
          {countdown && <Badge tone="gold">{countdown}</Badge>}
        </div>
        <select
          aria-label={t('Active wedding')}
          value={activeWeddingId ?? ''}
          onChange={(e) => setActiveWeddingId(Number(e.target.value))}
          disabled={weddings.length === 0}
          className="select-sm w-full !min-h-10 !text-sm"
        >
          {weddings.length === 0 && <option value="">{t('No weddings yet')}</option>}
          {weddings.map((w) => (
            <option key={w.id} value={w.id}>
              {w.title} · {date(w.event_date)}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label={t('Workspace')} className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => canSee(item));
          if (items.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="mb-1 px-3 text-[13px] text-muted">{t(group.title)}</p>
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
                        <span className="truncate">{t(label)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <LotusBand className="shrink-0 text-gold/70" />
    </div>
  );

  return (
    <ConfirmProvider>
      <div className="flex min-h-screen">
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{navContent}</aside>

        {open && (<div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div className="w-72 max-w-[85vw]">{navContent}</div>
            <button type="button" aria-label={t('Close menu')} className="flex-1 bg-brand-deep/50" onClick={() => setOpen(false)} />
          </div>)}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-8">
            <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} -ml-2 lg:hidden`} aria-label={t('Open menu')}>
              <Menu className="h-5 w-5" />
            </button>
            <GlobalSearch pages={searchPages} />
            <div className="ml-auto flex items-center sm:gap-2">
              <LangSwitch />
              <UserMenu
                inDashboard
                user={user}
                onSignOut={() => {
                  logout();
                  router.push('/login');
                }}
              />
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:p-8">
            {activeWedding && (<button type="button" onClick={() => setOpen(true)} className="no-print -mt-2 mb-3 flex min-h-9 max-w-full items-center gap-2 text-[13px] text-muted lg:hidden">
                <Heart className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span className="truncate">{activeWedding.title}</span>
                <span className="shrink-0 font-medium text-brand">{t('Change')}<span className="sr-only"> {t('wedding')}</span></span>
              </button>)}
            {viewOnly && <Notice tone="info">{t('Your role can view this page but not change it.')}</Notice>}
            {blocked ? <AccessDenied>{t('Your role does not have access to this page.')}</AccessDenied> : children}
          </main>
        </div>
      </div>
    </ConfirmProvider>
  );
}

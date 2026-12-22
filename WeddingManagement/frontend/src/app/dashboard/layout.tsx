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
} from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { Badge } from '@/components/ui';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/weddings', label: 'Weddings & Location', icon: Heart },
  { href: '/dashboard/guests', label: 'Guests & QR RSVP', icon: Users },
  { href: '/dashboard/services', label: 'Services & Decor', icon: Sparkles },
  { href: '/dashboard/tables', label: 'Tables & Seating', icon: Armchair },
  { href: '/dashboard/stock', label: 'Stock Ledger', icon: Package },
  { href: '/dashboard/gallery', label: 'Pre-Wedding Photos', icon: ImageIcon },
  { href: '/dashboard/budget', label: 'Budget & Expenses', icon: Wallet },
  { href: '/dashboard/gifts', label: 'Gifts, QR & Telegram', icon: Gift },
  { href: '/dashboard/reminders', label: 'Reminders', icon: Bell },
  { href: '/dashboard/reports', label: 'Reports & Export', icon: BarChart3 },
  { href: '/dashboard/mobile-preview', label: 'Mobile (View Only)', icon: Smartphone },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, weddings, activeWeddingId, setActiveWeddingId, logout } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4ef] text-sm text-[#5d685f]">
        Loading workspace...
      </div>
    );
  }

  const navContent = (
    <div className="flex h-full flex-col bg-[#22382c] p-4 text-[#ecf1ed]">
      <div className="mb-5 flex items-center justify-between px-2 pt-1">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#c4ad82]/50 font-serif-display text-lg text-[#e8dcc2]">
            E
          </span>
          <div>
            <p className="font-serif-display text-lg leading-none">Ever After</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#c4ad82]">WMS Console</p>
          </div>
        </Link>
        <button className="lg:hidden" onClick={() => setOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                active
                  ? 'bg-[#45634f] font-medium text-white'
                  : 'text-[#d3ddd5] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}

        {user.role === 'admin' && (
          <Link
            href="/dashboard/admin"
            onClick={() => setOpen(false)}
            className={`mt-2 flex items-center gap-2.5 rounded-xl border border-[#c4ad82]/30 px-3 py-2 text-sm transition ${
              pathname === '/dashboard/admin'
                ? 'bg-[#c4ad82] font-medium text-[#1f2f26]'
                : 'text-[#e8dcc2] hover:bg-[#c4ad82]/20'
            }`}
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>Admin &amp; CMS</span>
          </Link>
        )}
      </nav>

      <div className="mt-4 border-t border-white/15 pt-4">
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-medium">{user.fullName}</p>
          <div className="mt-1 flex items-center justify-between">
            <span className="truncate text-xs text-[#b7c7ba]">{user.email}</span>
            <Badge tone="gold">{user.role}</Badge>
          </div>
        </div>
        <button
          onClick={() => {
            logout();
            router.push('/login');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-[#e8efe9] hover:bg-white/20 cursor-pointer"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f7f4ef]">
      {/* Desktop Sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64">{navContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] bg-[#f7f4ef]/95 px-4 py-3 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setOpen(true)}
              className="rounded-lg border border-[#d8d2c7] bg-white p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="text-xs uppercase tracking-[0.18em] text-[#7a5f2b]">
              Active Wedding
            </div>
            <select
              value={activeWeddingId ?? ''}
              onChange={(e) => setActiveWeddingId(Number(e.target.value))}
              className="rounded-xl border border-[#d8d2c7] bg-white px-3 py-1.5 text-sm font-medium text-[#22382c]"
            >
              {weddings.length === 0 && <option value="">No weddings yet</option>}
              {weddings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title} ({w.event_date})
                </option>
              ))}
            </select>
          </div>
          <Link href="/" className="text-xs font-medium text-[#45634f] hover:underline">
            Sales Website ↗
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

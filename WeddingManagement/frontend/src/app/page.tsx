'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  QrCode,
  HeartHandshake,
  Camera,
  MapPin,
  Package,
  Bell,
  Wallet,
  Send,
  BarChart3,
  Smartphone,
  ShieldCheck,
  Check,
  ArrowRight,
} from 'lucide-react';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { Badge, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

interface Pkg {
  id: number;
  name: string;
  tagline: string;
  price: number;
  currency: string;
  audience: string;
  features: string[];
  is_featured: number;
}

const FALLBACK_PACKAGES: Pkg[] = [
  {
    id: 1,
    name: 'Essential',
    tagline: 'Everything a couple needs for an intimate digital wedding.',
    price: 49,
    currency: 'USD',
    audience: 'couple',
    features: [
      'Digital Invitation & Unique QR Codes',
      'Online RSVP & Guest Check-in',
      'Wedding Location & Map Link',
      'Pre-Wedding Photo Gallery',
      'Budget & Expense Tracker',
    ],
    is_featured: 0,
  },
  {
    id: 2,
    name: 'Signature',
    tagline: 'Complete planning with Telegram alerts and gift QR tracking.',
    price: 129,
    currency: 'USD',
    audience: 'couple',
    features: [
      'Everything in Essential',
      'Services, Decoration & Tables',
      'Stock Preparation & Movement Ledger',
      'KHQR Gift Tracking & Guest Auto-Suggest',
      'Telegram Gift & 3-Day Reminders',
      'Reports & CSV / Print Export',
    ],
    is_featured: 1,
  },
  {
    id: 3,
    name: 'Agency Pro',
    tagline: 'Manage multiple weddings, vendors, and client dashboards.',
    price: 299,
    currency: 'USD',
    audience: 'agency',
    features: [
      'Multi-Wedding Client Workspace',
      'Role-Based Couple & Vendor Access',
      'Centralized Stock & Service Control',
      'Custom CMS Showcase & Reports',
      'Read-Only Mobile Dashboard API',
    ],
    is_featured: 0,
  },
];

const FEATURES = [
  { icon: QrCode, title: 'QR Invitations & RSVP', desc: 'Unique QR tokens per guest, online RSVP page, and instant check-in verification.' },
  { icon: HeartHandshake, title: 'Services & Decoration', desc: 'Track vendors, photography, catering, decor packages, deposits, and booking status.' },
  { icon: Camera, title: 'Pre-Wedding Gallery', desc: 'Upload real high-resolution photos or link albums with cover selection.' },
  { icon: MapPin, title: 'Wedding Location', desc: 'Venue profiles with direct Google Maps links shown on every invitation.' },
  { icon: Package, title: 'Stock Preparation Ledger', desc: 'Transactional in/out/damaged/return stock ledger with shortage alerts.' },
  { icon: Bell, title: 'Automatic Reminders', desc: 'Daily NestJS cron scheduler sending 3-day upcoming reminders to Telegram.' },
  { icon: Wallet, title: 'Budget & Expenses', desc: 'Planned vs paid vs remaining totals with automatic over-budget warnings.' },
  { icon: Send, title: 'Telegram Gift & Payment Alerts', desc: 'Guest auto-suggest, KHQR payment QR demo, webhook & instant Bot notifications.' },
  { icon: BarChart3, title: 'Reports & Exports', desc: 'Live category breakdowns, printable summaries, and one-click CSV guest export.' },
  { icon: Smartphone, title: 'Mobile App (View Only)', desc: 'Dedicated read-only NestJS API built for Flutter / React Native dashboards.' },
  { icon: ShieldCheck, title: 'Admin, CMS & RBAC', desc: 'Role-based permissions for Admin, Couple, Agency, Vendor, and Guest.' },
];

export default function SalesHomePage() {
  const [packages, setPackages] = useState<Pkg[]>(FALLBACK_PACKAGES);
  const [heroTitle, setHeroTitle] = useState('Every detail. One unforgettable day.');
  const [heroSub, setHeroSub] = useState(
    'All-in-one Wedding Management System for Couples, Agencies & Vendors — powered by Next.js, NestJS & MySQL.',
  );
  const [selectedPkgId, setSelectedPkgId] = useState<number | null>(2);
  const [orderForm, setOrderForm] = useState({
    customerName: '',
    email: '',
    phone: '',
    customerType: 'couple',
    eventDate: '',
    notes: '',
  });
  const [orderMsg, setOrderMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<Pkg[]>('/public/packages')
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) setPackages(res);
      })
      .catch(() => {});
    apiFetch<any[]>('/public/cms')
      .then((pages) => {
        const hero = pages?.find((p) => p.page_key === 'hero');
        if (hero?.title) setHeroTitle(hero.title);
        if (hero?.subtitle) setHeroSub(hero.subtitle);
      })
      .catch(() => {});
  }, []);

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setOrderMsg('');
    try {
      const res = await apiFetch<{ orderId: number }>('/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...orderForm,
          packageId: selectedPkgId,
          eventDate: orderForm.eventDate || undefined,
        }),
      });
      setOrderMsg(`Thank you! Your inquiry #${res.orderId} has been received.`);
      setOrderForm({ customerName: '', email: '', phone: '', customerType: 'couple', eventDate: '', notes: '' });
    } catch (err: any) {
      setOrderMsg(err.message || 'Could not submit inquiry. Ensure the NestJS API is running.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f4ef]">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#e5dfd5] bg-[#f7f4ef]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#22382c] font-serif-display text-lg text-[#e8dcc2]">
              E
            </span>
            <div>
              <p className="font-serif-display text-lg leading-none text-[#22382c]">Ever After</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#7a5f2b]">Wedding WMS</p>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-[#49544b] md:flex">
            <a href="#features" className="hover:text-[#22382c]">Features</a>
            <a href="#packages" className="hover:text-[#22382c]">Packages</a>
            <a href="#order" className="hover:text-[#22382c]">Book Demo</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={btnSecondary}>
              Sign in
            </Link>
            <Link href="/dashboard" className={btnPrimary}>
              Workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-7">
          <Badge tone="gold">Next.js · NestJS · MySQL</Badge>
          <h1 className="font-serif-display mt-5 text-5xl leading-[1.06] text-[#22382c] sm:text-6xl">
            {heroTitle}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#556157]">{heroSub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className={btnPrimary}>
              Start planning free <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#packages" className={btnSecondary}>
              View packages
            </a>
          </div>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-[#5d685f]">
            <span>✓ 15 Scope Modules</span>
            <span>✓ 5 User Roles</span>
            <span>✓ Swagger API Docs</span>
            <span>✓ KHQR & Telegram Ready</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-[#dfd6c7] bg-[#22382c] p-8 text-[#f4efe4] shadow-xl">
            <p className="text-xs uppercase tracking-[0.2em] text-[#c4ad82]">Live System Snapshot</p>
            <h2 className="font-serif-display mt-2 text-3xl">Dara &amp; Sokha</h2>
            <p className="mt-1 text-sm text-[#c7d3c9]">Phnom Penh · Grand Ballroom</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                ['Guests RSVP', '248 / 300'],
                ['Tables Ready', '28 / 30'],
                ['Budget Used', '74%'],
                ['Telegram Alerts', 'Active'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <p className="text-xs text-[#c7d3c9]">{k}</p>
                  <p className="font-serif-display mt-1 text-xl">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl border border-[#c4ad82]/30 bg-[#c4ad82]/10 p-4 text-xs text-[#e8dcc2]">
              💌 <strong>Telegram Bot:</strong> New gift confirmed — $200.00 via KHQR · Guest linked automatically.
            </div>
          </div>
        </div>
      </section>

      {/* Target Customers */}
      <section className="border-y border-[#e5dfd5] bg-white py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 md:grid-cols-3">
          {[
            ['Couples', 'Plan guests, QR invitations, budget, pre-wedding photos, and gift records in one calm workspace.'],
            ['Wedding Agencies', 'Manage multiple client weddings, coordinate teams, monitor stock shortages, and export reports.'],
            ['Vendors & Decorators', 'Receive assigned wedding access, track service bookings, quantities, and deposit statuses.'],
          ].map(([title, desc]) => (
            <div key={title} className="rounded-2xl border border-[#ebe5dc] bg-[#f9f7f3] p-6">
              <p className="font-serif-display text-2xl text-[#22382c]">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[#5c675e]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7a5f2b]">System Scope 1–15</p>
          <h2 className="font-serif-display mt-2 text-4xl text-[#22382c]">Everything inside Ever After</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-[#e5dfd5] bg-white p-6 transition hover:border-[#b7c4b3]">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6ece2] text-[#22382c]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-serif-display mt-4 text-xl text-[#22382c]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5d685f]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Packages */}
      <section id="packages" className="border-t border-[#e5dfd5] bg-[#efeae0] py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-12 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7a5f2b]">Packages &amp; Pricing</p>
            <h2 className="font-serif-display mt-2 text-4xl text-[#22382c]">Choose your wedding plan</h2>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`flex flex-col rounded-3xl border p-8 ${
                  pkg.is_featured
                    ? 'border-[#22382c] bg-[#22382c] text-[#f5f1e8] shadow-lg'
                    : 'border-[#ddd5c7] bg-white text-[#2c352f]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-widest opacity-80">{pkg.audience}</span>
                  {pkg.is_featured ? <Badge tone="gold">Popular</Badge> : null}
                </div>
                <h3 className="font-serif-display mt-3 text-3xl">{pkg.name}</h3>
                <p className="mt-2 text-sm opacity-80">{pkg.tagline}</p>
                <p className="font-serif-display mt-6 text-5xl">{fmtCurrency(pkg.price, pkg.currency)}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {(pkg.features || []).map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#c4ad82]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="#order"
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`mt-8 rounded-xl px-4 py-3 text-center text-sm font-medium transition ${
                    pkg.is_featured
                      ? 'bg-[#c4ad82] text-[#1e2d24] hover:bg-[#d5bf95]'
                      : 'bg-[#45634f] text-white hover:bg-[#2f4938]'
                  }`}
                >
                  Select {pkg.name}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Order / Inquiry */}
      <section id="order" className="mx-auto max-w-3xl px-5 py-20">
        <div className="rounded-3xl border border-[#e5dfd5] bg-white p-8 shadow-xs sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7a5f2b]">Sales Inquiry &amp; Booking</p>
          <h2 className="font-serif-display mt-1 text-3xl text-[#22382c]">Request your wedding workspace</h2>
          <form onSubmit={submitOrder} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Your Name *</label>
              <input className={inputCls} required value={orderForm.customerName} onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Email *</label>
              <input className={inputCls} type="email" required value={orderForm.email} onChange={(e) => setOrderForm({ ...orderForm, email: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Phone</label>
              <input className={inputCls} value={orderForm.phone} onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Customer Type</label>
              <select className={inputCls} value={orderForm.customerType} onChange={(e) => setOrderForm({ ...orderForm, customerType: e.target.value })}>
                <option value="couple">Couple</option>
                <option value="agency">Wedding Agency</option>
                <option value="vendor">Vendor</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Selected Package</label>
              <select className={inputCls} value={selectedPkgId ?? ''} onChange={(e) => setSelectedPkgId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">General Inquiry</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({fmtCurrency(p.price, p.currency)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Wedding Date</label>
              <input className={inputCls} type="date" value={orderForm.eventDate} onChange={(e) => setOrderForm({ ...orderForm, eventDate: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-[#556157]">Notes</label>
              <textarea className={inputCls} rows={3} value={orderForm.notes} onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })} />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
              <button type="submit" disabled={submitting} className={btnPrimary}>
                {submitting ? 'Submitting...' : 'Submit Booking Inquiry'}
              </button>
              {orderMsg && <p className="text-sm text-[#285437]">{orderMsg}</p>}
            </div>
          </form>
        </div>
      </section>

      <footer className="border-t border-[#e5dfd5] bg-[#22382c] py-8 text-center text-xs text-[#c7d3c9]">
        Ever After Wedding Management System · Built with Next.js, NestJS &amp; MySQL · Target Release 01/07/2027
      </footer>
    </div>
  );
}

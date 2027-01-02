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
  Gift,
  Users,
} from 'lucide-react';
import { apiFetch, fmtCurrency } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/components/auth-context';
import { Corners, LotusBand, Rosette } from '@/components/khmer';
import { LangSwitch } from '@/components/lang-switch';
import { UserMenu } from '@/components/user-menu';
import { Badge, Field, Logo, Notice, btnPrimary, btnSecondary, inputCls } from '@/components/ui';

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
  const { t } = useI18n();
  const { user, loading, logout } = useAuth();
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
  const [orderMsg, setOrderMsg] = useState<{ ok: boolean; text: string } | null>(null);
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
    setOrderMsg(null);
    try {
      const res = await apiFetch<{ orderId: number }>('/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...orderForm,
          packageId: selectedPkgId,
          eventDate: orderForm.eventDate || undefined,
        }),
      });
      setOrderMsg({ ok: true, text: t('Thank you! Your inquiry #{id} has been received.', { id: res.orderId }) });
      setOrderForm({ customerName: '', email: '', phone: '', customerType: 'couple', eventDate: '', notes: '' });
    } catch (err: any) {
      setOrderMsg({ ok: false, text: err.message || 'Could not submit inquiry. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const setOrder = (key: keyof typeof orderForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setOrderForm({ ...orderForm, [key]: e.target.value });

  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/" aria-label={t('Ever After home')}><Logo /></Link>
          <nav aria-label={t('Main')} className="hidden items-center gap-8 text-sm font-medium md:flex">
            <a href="#features" className="hover:text-brand">{t('Features')}</a>
            <a href="#packages" className="hover:text-brand">{t('Packages')}</a>
            <a href="#order" className="hover:text-brand">{t('Book a demo')}</a>
          </nav>
          <div className="flex items-center gap-2">
            {/* Keep the space but hide the link until we know whether someone is signed in. */}
            <LangSwitch />
            {!user && (<Link href="/login" className={`${btnSecondary} ${loading ? 'invisible' : ''}`}>{t('Sign in')}</Link>)}
            {user && <UserMenu user={user} onSignOut={logout} />}
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-brand-deep text-white">
        <Rosette className="absolute -right-64 -top-52 -z-10 h-[56rem] w-[56rem] max-w-none text-gold/10 lg:text-gold/30" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="min-w-0">
            <p lang="km" className="khmer-title mb-3 text-xl text-gold-leaf sm:text-3xl">សិរីមង្គលអាពាហ៍ពិពាហ៍</p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl xl:text-6xl">{t(heroTitle)}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/85">{t(heroSub)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={`${btnSecondary} border-transparent !px-5 !py-3`}>
                {t('Start planning free')} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#packages" className="inline-flex min-h-11 items-center rounded-[10px] border border-white/35 px-5 text-sm font-medium hover:bg-white/10">
                {t('View packages')}
              </a>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
              {['15 scope modules', '5 user roles', 'Swagger API docs', 'KHQR & Telegram ready'].map((text) => (
                <li key={text} className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-gold-leaf" aria-hidden="true" /> {t(text)}</li>
              ))}
            </ul>
          </div>
          <HeroPreview />
        </div>
        <LotusBand className="h-8 text-gold" />
      </section>

      <section aria-label={t('Who it is for')} className="mx-auto grid max-w-7xl gap-x-12 gap-y-8 px-4 py-16 sm:px-8 md:grid-cols-3">
        {[
          ['Couples', 'Plan guests, QR invitations, budget, pre-wedding photos, and gift records in one calm workspace.'],
          ['Wedding agencies', 'Manage multiple client weddings, coordinate teams, monitor stock shortages, and export reports.'],
          ['Vendors & decorators', 'Receive assigned wedding access, track service bookings, quantities, and deposit statuses.'],
        ].map(([title, desc]) => (
          <div key={title}>
            <h2 className="text-xl font-semibold">{t(title)}</h2>
            <p className="mt-2 text-muted">{t(desc)}</p>
          </div>
        ))}
      </section>

      <section id="features" className="bg-canvas py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('Everything inside Ever After')}</h2>
          <ul className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold">{t(title)}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{t(desc)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="packages" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('Choose your wedding plan')}</h2>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {packages.map((pkg) => {
              const featured = Boolean(pkg.is_featured);
              return (
                <div key={pkg.id} className={`flex flex-col rounded-3xl p-7 sm:p-8 ${featured ? 'border-2 border-gold bg-brand-deep text-white' : 'border border-line bg-surface'}`}>
                  <div className="flex min-h-7 items-center justify-between gap-3">
                    <span className={`text-sm ${featured ? 'text-white/80' : 'text-muted'}`}>{pkg.audience === 'agency' ? t('For agencies') : pkg.audience === 'vendor' ? t('For vendors') : t('For couples')}</span>
                    {featured && <Badge tone="gold">{t('Popular')}</Badge>}
                  </div>
                  <h3 className="mt-2 text-2xl font-semibold">{t(pkg.name)}</h3>
                  <p className={`mt-1 text-sm ${featured ? 'text-white/80' : 'text-muted'}`}>{t(pkg.tagline)}</p>
                  <p className="mt-6 text-4xl font-semibold tracking-tight">{fmtCurrency(pkg.price, pkg.currency)}</p>
                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    {(pkg.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? 'text-gold-leaf' : 'text-brand'}`} aria-hidden="true" />
                        <span>{t(f)}</span>
                      </li>
                    ))}
                  </ul>
                  <a href="#order" onClick={() => setSelectedPkgId(pkg.id)} className={`${featured ? `${btnSecondary} border-transparent` : btnPrimary} mt-8`}>
                    {t('Choose {name}', { name: t(pkg.name) })}
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="order" className="bg-brand-soft py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('Request your wedding workspace')}</h2>
            <p className="mt-4 max-w-md">{t('Tell us about your date and the plan you have in mind. We will get back to you to set everything up.')}</p>
          </div>
          <form onSubmit={submitOrder} className="grid gap-4 rounded-3xl bg-surface p-6 sm:grid-cols-2 sm:p-8 lg:col-span-7">
            <Field label={t('Your name *')}><input className={inputCls} required autoComplete="name" value={orderForm.customerName} onChange={setOrder('customerName')} /></Field>
            <Field label={t('Email *')}><input className={inputCls} type="email" required autoComplete="email" value={orderForm.email} onChange={setOrder('email')} /></Field>
            <Field label={t('Phone')}><input className={inputCls} type="tel" autoComplete="tel" value={orderForm.phone} onChange={setOrder('phone')} /></Field>
            <Field label={t('I am a')}>
              <select className={inputCls} value={orderForm.customerType} onChange={setOrder('customerType')}>
                <option value="couple">{t('Couple')}</option>
                <option value="agency">{t('Wedding agency')}</option>
                <option value="vendor">{t('Vendor')}</option>
              </select>
            </Field>
            <Field label={t('Package')}>
              <select className={inputCls} value={selectedPkgId ?? ''} onChange={(e) => setSelectedPkgId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">{t('General inquiry')}</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>{t(p.name)} ({fmtCurrency(p.price, p.currency)})</option>
                ))}
              </select>
            </Field>
            <Field label={t('Wedding date')}><input className={inputCls} type="date" value={orderForm.eventDate} onChange={setOrder('eventDate')} /></Field>
            <Field label={t('Notes')} className="sm:col-span-2"><textarea className={inputCls} rows={3} value={orderForm.notes} onChange={setOrder('notes')} /></Field>
            <div className="sm:col-span-2">
              {orderMsg && <Notice tone={orderMsg.ok ? 'success' : 'danger'}>{t(orderMsg.text)}</Notice>}
              <button type="submit" disabled={submitting} className={btnPrimary}>{submitting ? t('Sending...') : t('Send inquiry')}</button>
            </div>
          </form>
        </div>
      </section>

      <footer className="bg-brand-deep text-white">
        <LotusBand down className="h-8 text-gold" />
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-8">
          <Logo inverted />
          <p className="text-sm text-white/80">{t('Wedding Management System. Built with Next.js, NestJS & MySQL. Target release 01/07/2027.')}</p>
        </div>
      </footer>
    </div>
  );
}

/** A sample of the real product: the overview screen with a guest's invitation on top. */
function HeroPreview() {
  const { t } = useI18n();
  return (
    <figure className="min-w-0">
      <div className="relative pb-10 text-ink sm:pr-24">
        <div className="rounded-3xl bg-canvas p-4 shadow-float sm:p-6">
          <div className="flex items-end justify-between gap-4 rounded-2xl bg-brand p-5 text-white">
            <div>
              <p className="text-xl font-semibold sm:text-2xl">Dara &amp; Sokha</p>
              <p className="mt-1 text-sm text-white/85">{t('Grand Ballroom, Phnom Penh')}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-3xl font-semibold leading-none tabular-nums">43</p>
              <p className="text-sm text-white/85">{t('days to go')}</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {([
              [Users, 'Guests replied', '248 / 300'],
              [Wallet, 'Budget used', '74%'],
            ] as const).map(([Icon, label, value]) => (
              <div key={label} className="rounded-2xl bg-surface p-4 shadow-card">
                <Icon className="h-5 w-5 text-brand" aria-hidden="true" />
                <p className="mt-3 text-sm text-muted">{t(label)}</p>
                <p className="text-lg font-semibold sm:text-xl">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-card sm:pr-28">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-blush-strong"><Gift className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0 text-sm">
              <p className="font-medium">{t('New gift: $200.00 by KHQR')}</p>
              <p className="text-muted">{t('Sent to your Telegram group')}</p>
            </div>
          </div>
        </div>
        <div className="absolute -bottom-4 right-0 w-48 rotate-3 rounded-2xl bg-[#fffdf7] p-2 text-center shadow-float max-sm:hidden">
          <div className="relative overflow-hidden rounded-xl border border-gold px-3 py-5 text-brand">
            <Corners className="text-gold" size="h-20 w-20" />
            <p lang="km" className="relative text-[13px]">សូមគោរពអញ្ជើញ</p>
            <p lang="km" className="khmer-title relative text-base">ដារ៉ា និង សុខា</p>
            <div className="relative mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-lg bg-white text-ink"><QrCode className="h-16 w-16" strokeWidth={1.5} aria-hidden="true" /></div>
            <p className="relative mt-2 text-[13px]">{t('Scan to reply')}</p>
          </div>
        </div>
      </div>
      <figcaption className="text-[13px] text-white/70 max-sm:-mt-4">{t('Sample data shown for illustration.')}</figcaption>
    </figure>
  );
}

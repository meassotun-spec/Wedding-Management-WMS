'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';

const TABS = [
  { href: '/dashboard/profile', label: 'Profile' },
  { href: '/dashboard/profile/password', label: 'Password' },
];

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <div>
      <PageHeader title={t('Settings')} description={t('Manage your profile and account.')} />
      <div className="flex flex-col gap-6 border-t border-line pt-6 lg:flex-row lg:gap-12">
        <nav aria-label={t('Settings')} className="flex shrink-0 gap-1 lg:w-48 lg:flex-col">
          {TABS.map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 items-center rounded-[10px] px-3 text-sm font-medium transition-colors lg:min-h-9 ${
                  active ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-sunken'
                }`}
              >
                {t(label)}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0 max-w-xl flex-1 space-y-12">{children}</div>
      </div>
    </div>
  );
}

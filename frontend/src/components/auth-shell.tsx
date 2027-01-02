import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { LotusBand, Rosette } from '@/components/khmer';
import { LangSwitch } from '@/components/lang-switch';
import { useI18n } from '@/lib/i18n';
import { Logo } from '@/components/ui';

/** Two-column frame shared by the sign-in and password pages. */
export function AuthShell({
  title,
  description,
  back = { href: '/', label: 'Back to website' },
  children,
}: {
  title: string;
  description: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-brand-deep p-12 text-white lg:flex">
        <Rosette className="absolute -bottom-72 -right-72 -z-10 h-[52rem] w-[52rem] max-w-none text-gold/45" />
        <LotusBand className="absolute inset-x-0 bottom-0 text-gold" />
        <Link href="/" aria-label={t('Ever After home')}><Logo inverted /></Link>
        <div className="mb-auto mt-20">
          <p lang="km" className="khmer-title mb-4 text-2xl text-gold-leaf xl:text-3xl">សិរីមង្គលអាពាហ៍ពិពាហ៍</p>
          <p className="max-w-lg text-5xl font-semibold leading-[1.08] tracking-tight">{t('Plan every detail with calm precision.')}</p>
          <p className="mt-5 max-w-md text-white/85">{t('One workspace for couples, agencies and vendors, from the first invitation to the last gift.')}</p>
        </div>
      </div>

      <div className="flex flex-col p-4 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <Link href={back.href} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> {t(back.label)}
          </Link>
          <LangSwitch />
        </div>
        <div className="m-auto w-full max-w-md py-8">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-muted">{description}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { AuthProvider } from '@/components/auth-context';
import { I18nProvider, type Lang } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'Ever After — Wedding Management System',
  description:
    'Complete Wedding Management System built with Next.js, NestJS & MySQL — QR Invitations, RSVP, Services, Stock Ledger, Budget, KHQR Gifts, Telegram Alerts, CMS & Mobile Read-Only API.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The same name as LANG_COOKIE. That file is client code, so its values cannot be read here.
  const lang: Lang = (await cookies()).get('wms_lang')?.value === 'km' ? 'km' : 'en';
  return (
    <html lang={lang}>
      <body className="min-h-screen antialiased">
        <I18nProvider initial={lang}><AuthProvider>{children}</AuthProvider></I18nProvider>
      </body>
    </html>
  );
}

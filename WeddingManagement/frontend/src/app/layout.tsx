import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth-context';

export const metadata: Metadata = {
  title: 'Ever After — Wedding Management System',
  description:
    'Complete Wedding Management System built with Next.js, NestJS & MySQL — QR Invitations, RSVP, Services, Stock Ledger, Budget, KHQR Gifts, Telegram Alerts, CMS & Mobile Read-Only API.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

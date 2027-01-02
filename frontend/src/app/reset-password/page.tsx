'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AuthShell } from '@/components/auth-shell';
import { useAuth } from '@/components/auth-context';
import { useAction } from '@/components/use-api';
import { Field, Notice, btnPrimary, inputCls } from '@/components/ui';

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const { logout } = useAuth();
  // null until the address has been read; the token sits after "#".
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const { busy, error, message, run } = useAction();

  useEffect(() => {
    const read = () => setToken(window.location.hash.slice(1));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (password !== repeat) throw new Error(t('The two passwords do not match.'));
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword: password }),
      });
      // The reset ended every session, including one open in this browser.
      logout();
      return res.message;
    });
  };

  return (
    <AuthShell
      title={t('Choose a new password')}
      description={t('You will be signed out everywhere else.')}
      back={{ href: '/login', label: 'Back to sign in' }}
    >
      {message ? (<div role="status" className="mt-8">
          <Notice tone="success">{t(message)}</Notice>
          <Link href="/login" className={`${btnPrimary} w-full !min-h-12`}>{t('Sign in')}</Link>
        </div>) : token === '' ? (<div className="mt-8">
          <Notice tone="warning">{t('This link is incomplete. Open the full link you were sent, or ask for a new one.')}</Notice>
          <Link href="/forgot-password" className={`${btnPrimary} w-full !min-h-12`}>{t('Get a new link')}</Link>
        </div>) : (<form onSubmit={onSubmit} className="mt-8 space-y-4">
          <Field label={t('New password')} hint={t('At least 8 characters.')}>
            <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label={t('Repeat new password')}>
            <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          </Field>
          {error && (<Notice tone="danger">
              {t(error)} {error.includes('reset link') && <Link href="/forgot-password" className="underline">{t('Get a new link')}</Link>}
            </Notice>)}
          <button type="submit" disabled={busy || !token} className={`${btnPrimary} w-full !min-h-12`}>
            {busy ? t('Saving...') : t('Save new password')}
          </button>
        </form>)}
    </AuthShell>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AuthShell } from '@/components/auth-shell';
import { useAuth } from '@/components/auth-context';
import { Field, Notice, btnPrimary, inputCls } from '@/components/ui';

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { user, setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'couple' | 'agency' | 'vendor'>('couple');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Covers both a successful sign-in and opening this page while already signed in.
  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res =
        mode === 'login'
          ? await apiFetch('/auth/login', {
              method: 'POST',
              body: JSON.stringify({ email, password }),
            })
          : await apiFetch('/auth/register', {
              method: 'POST',
              body: JSON.stringify({ fullName, email, phone, password, role }),
            });
      setSession(res.token, res.user);
    } catch (err: any) {
      setError(err.message || t('Authentication failed.'));
    } finally {
      setBusy(false);
    }
  };

  const login = mode === 'login';

  return (
    <AuthShell
      title={login ? t('Welcome back') : t('Create an account')}
      description={login ? t('Sign in to your wedding workspace.') : t('Choose your role and start managing weddings.')}
    >
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {!login && (<>
            <Field label={t('Full name')}>
              <input className={inputCls} required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Dara & Sokha" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('I am a')}>
                <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as any)}>
                  <option value="couple">{t('Couple')}</option>
                  <option value="agency">{t('Agency')}</option>
                  <option value="vendor">{t('Vendor')}</option>
                </select>
              </Field>
              <Field label={t('Phone')}>
                <input className={inputCls} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="012 345 678" />
              </Field>
            </div>
          </>)}
        <Field label={t('Email')}>
          <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label={t('Password')} hint={login ? undefined : t('At least 8 characters.')}>
          <input className={inputCls} type="password" required minLength={login ? 1 : 8} autoComplete={login ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {login && (<Link href="/forgot-password" className="-mt-2 flex min-h-11 w-fit items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
            {t('Forgot password?')}
          </Link>)}
        {error && <Notice tone="danger">{t(error)}</Notice>}
        <button type="submit" disabled={busy || user !== null} className={`${btnPrimary} w-full !min-h-12`}>
          {busy || user ? t('Please wait...') : login ? t('Sign in') : t('Create account')}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {login ? t('New here?') : t('Already registered?')}{' '}
        <button type="button" onClick={() => { setMode(login ? 'register' : 'login'); setError(''); }} className="min-h-11 font-medium text-brand underline-offset-4 hover:underline">
          {login ? t('Create an account') : t('Sign in')}
        </button>
      </p>
    </AuthShell>
  );
}

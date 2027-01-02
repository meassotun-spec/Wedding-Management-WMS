'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import { Field, Logo, Notice, Rings, btnPrimary, inputCls } from '@/components/ui';

export default function LoginPage() {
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
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const login = mode === 'login';

  return (
    <div className="grid min-h-screen bg-surface lg:grid-cols-2">
      <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-brand-deep p-12 text-white lg:flex">
        <Rings className="absolute -bottom-16 -right-40 -z-10 w-[110%] max-w-none" />
        <Link href="/" aria-label="Ever After home"><Logo inverted /></Link>
        <div className="mb-auto mt-20">
          <h1 className="max-w-lg text-5xl font-semibold leading-[1.08] tracking-tight">Plan every detail with calm precision.</h1>
          <p className="mt-5 max-w-md text-white/85">One workspace for couples, agencies and vendors, from the first invitation to the last gift.</p>
        </div>
      </div>

      <div className="flex flex-col p-4 sm:p-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to website
        </Link>
        <div className="m-auto w-full max-w-md py-8">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-3xl font-semibold tracking-tight">{login ? 'Welcome back' : 'Create an account'}</h2>
          <p className="mt-2 text-muted">{login ? 'Sign in to your wedding workspace.' : 'Choose your role and start managing weddings.'}</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            {!login && (
              <>
                <Field label="Full name">
                  <input className={inputCls} required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Dara & Sokha" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="I am a">
                    <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as any)}>
                      <option value="couple">Couple</option>
                      <option value="agency">Agency</option>
                      <option value="vendor">Vendor</option>
                    </select>
                  </Field>
                  <Field label="Phone">
                    <input className={inputCls} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="012 345 678" />
                  </Field>
                </div>
              </>
            )}
            <Field label="Email">
              <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </Field>
            <Field label="Password" hint={login ? undefined : 'At least 8 characters.'}>
              <input className={inputCls} type="password" required minLength={login ? 1 : 8} autoComplete={login ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {error && <Notice tone="danger">{error}</Notice>}
            <button type="submit" disabled={busy || user !== null} className={`${btnPrimary} w-full !min-h-12`}>
              {busy || user ? 'Please wait...' : login ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {login ? 'New here?' : 'Already registered?'}{' '}
            <button type="button" onClick={() => { setMode(login ? 'register' : 'login'); setError(''); }} className="min-h-11 font-medium text-brand underline-offset-4 hover:underline">
              {login ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

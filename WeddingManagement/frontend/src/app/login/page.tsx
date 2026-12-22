'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/auth-context';
import { btnPrimary, inputCls } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'couple' | 'agency' | 'vendor'>('couple');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#f7f4ef] lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[#22382c] p-12 text-[#f4efe4] lg:flex">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#c4ad82]/50 font-serif-display text-xl text-[#e8dcc2]">
            E
          </span>
          <span className="font-serif-display text-2xl">Ever After</span>
        </Link>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c4ad82]">Wedding Management System</p>
          <h1 className="font-serif-display mt-3 text-5xl leading-tight">
            Plan every detail with calm precision.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#c9d4cb]">
            Role-based access for Couples, Agencies, Vendors, and Administrators — connected directly to NestJS &amp; MySQL.
          </p>
        </div>
        <p className="text-xs text-[#9cb0a0]">Demo seed password: Password123!</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-[#e5dfd5] bg-white p-8 shadow-xs">
          <Link href="/" className="text-xs font-medium text-[#7a5f2b] hover:underline">
            ← Back to Sales Website
          </Link>
          <h2 className="font-serif-display mt-4 text-3xl text-[#22382c]">
            {mode === 'login' ? 'Welcome back' : 'Create an account'}
          </h2>
          <p className="mt-1 text-sm text-[#5d685f]">
            {mode === 'login' ? 'Sign in to access your wedding workspace.' : 'Choose your role and start managing weddings.'}
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#556157]">Full Name</label>
                  <input className={inputCls} required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Dara & Sokha" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#556157]">Account Role</label>
                    <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as any)}>
                      <option value="couple">Couple</option>
                      <option value="agency">Agency</option>
                      <option value="vendor">Vendor</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#556157]">Phone</label>
                    <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="012 345 678" />
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Email</label>
              <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="couple@everafter.kh" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#556157]">Password</label>
              <input className={inputCls} type="password" required minLength={mode === 'register' ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>

            {error && (
              <div className="rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] px-3.5 py-2.5 text-sm text-[#8e2920]">
                {error}
              </div>
            )}

            <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-[#5d685f]">
            {mode === 'login' ? (
              <>
                New here?{' '}
                <button type="button" onClick={() => { setMode('register'); setError(''); }} className="font-medium text-[#45634f] hover:underline cursor-pointer">
                  Create account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button type="button" onClick={() => { setMode('login'); setError(''); }} className="font-medium text-[#45634f] hover:underline cursor-pointer">
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

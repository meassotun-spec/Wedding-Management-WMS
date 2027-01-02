'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AuthShell } from '@/components/auth-shell';
import { useAction } from '@/components/use-api';
import { Field, Notice, btnPrimary, inputCls } from '@/components/ui';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const { busy, error, message, run } = useAction();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      return res.message;
    });
  };

  return (
    <AuthShell
      title={t('Forgot your password?')}
      description={t('Enter the email you sign in with to get a reset link.')}
      back={{ href: '/login', label: 'Back to sign in' }}
    >
      {message ? (<div role="status"><Notice tone="success" className="mt-8">{t(message)}</Notice></div>) : (<form onSubmit={onSubmit} className="mt-8 space-y-4">
          <Field label={t('Email')}>
            <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          {error && <Notice tone="danger">{t(error)}</Notice>}
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full !min-h-12`}>
            {busy ? t('Please wait...') : t('Request reset link')}
          </button>
        </form>)}
    </AuthShell>
  );
}

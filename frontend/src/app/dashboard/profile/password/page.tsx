'use client';

import { useState } from 'react';
import { useAuth } from '@/components/auth-context';
import { useAction } from '@/components/use-api';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Field, Notice, SectionHeading, btnPrimary, inputCls } from '@/components/ui';

const BLANK = { currentPassword: '', newPassword: '', repeat: '' };

export default function PasswordPage() {
  const { t } = useI18n();
  const { user, updateUser } = useAuth();
  const [passwords, setPasswords] = useState(BLANK);
  const { busy, error, message, run } = useAction();

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (passwords.newPassword !== passwords.repeat) throw new Error(t('The two new passwords do not match.'));
      const res = await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }),
      });
      updateUser(res.user, res.token);
      setPasswords(BLANK);
      return t('Password changed. Your other devices have been signed out.');
    });
  };

  return (
    <section>
      <SectionHeading title={t('Update password')} description={t('Use a long password that you don\'t use anywhere else')} />
      <form onSubmit={save} className="space-y-5">
        {/* Tells password managers which account this is. */}
        <input type="text" name="username" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
        <Field label={t('Current password')}>
          <input className={inputCls} type="password" required autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
        </Field>
        <Field label={t('New password')} hint={t('At least 8 characters.')}>
          <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
        </Field>
        <Field label={t('Repeat new password')}>
          <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={passwords.repeat} onChange={(e) => setPasswords({ ...passwords, repeat: e.target.value })} />
        </Field>
        {error && <Notice tone="danger">{t(error)}</Notice>}
        {message && <Notice tone="success">{t(message)}</Notice>}
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Save password')}</button>
      </form>
    </section>
  );
}

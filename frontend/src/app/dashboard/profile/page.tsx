'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  Field, LoadingState, Modal, Notice, SectionHeading, btnDangerSolid, btnPrimary, btnSecondary, inputCls,
} from '@/components/ui';

export default function ProfilePage() {
  const { t } = useI18n();
  const { updateUser } = useAuth();
  const { data: me, error: loadError, loading, reload } = useApi<any>('/auth/me');
  const [details, setDetails] = useState({ fullName: '', email: '', phone: '' });
  const [savedEmail, setSavedEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const { busy, error, message, run } = useAction();

  useEffect(() => {
    if (!me) return;
    setDetails({ fullName: me.full_name, email: me.email, phone: me.phone ?? '' });
    setSavedEmail(me.email);
  }, [me]);

  const emailChanged = details.email.trim().toLowerCase() !== savedEmail;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const saved = await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ ...details, email: details.email.trim(), ...(emailChanged ? { currentPassword } : {}) }),
      });
      updateUser({ fullName: saved.full_name, email: saved.email });
      setDetails({ fullName: saved.full_name, email: saved.email, phone: saved.phone ?? '' });
      setSavedEmail(saved.email);
      setCurrentPassword('');
      return emailChanged ? t('Saved. Use your new email the next time you sign in.') : t('Saved.');
    });
  };

  if (loading) return <LoadingState label={t('Loading profile...')} />;
  if (!me) {
    return <Notice tone="danger">{t('Could not load your profile:')} {t(loadError)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>;
  }

  return (
    <>
      <section>
        <SectionHeading title={t('Profile information')} description={t('Update your name and email address')} />
        <form onSubmit={save} className="space-y-5">
          <Field label={t('Name')}>
            <input className={inputCls} required minLength={2} maxLength={150} autoComplete="name" value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} />
          </Field>
          <Field label={t('Email address')}>
            <input className={inputCls} type="email" required maxLength={190} autoComplete="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
          </Field>
          {emailChanged && (<Field label={t('Current password')} hint={t('Needed to change your email, because you sign in with it.')}>
              <input className={inputCls} type="password" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </Field>)}
          <Field label={t('Phone')}>
            <input className={inputCls} type="tel" maxLength={40} autoComplete="tel" placeholder="012 345 678" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
          </Field>
          {error && <Notice tone="danger">{t(error)}</Notice>}
          {message && <Notice tone="success">{t(message)}</Notice>}
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Save')}</button>
        </form>
      </section>
      <DeleteAccount userId={me.id} onlyAdmin={me.only_admin} />
    </>
  );
}

function DeleteAccount({ userId, onlyAdmin }: { userId: number; onlyAdmin: boolean }) {
  const { t } = useI18n();
  const { weddings, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const { busy, error, run, clear } = useAction();
  const owned = weddings.filter((w) => w.owner_id === userId);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword('');
    clear();
  };

  const remove = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await apiFetch('/auth/delete-account', { method: 'POST', body: JSON.stringify({ password }) });
      // The dashboard sends signed-out visitors to the login page.
      logout();
    });
  };

  return (
    <section>
      <SectionHeading title={t('Delete account')} description={t('Delete your account and every wedding you own')} />
      <div className="rounded-xl border border-danger/25 bg-danger-soft p-4 text-danger">
        <p className="font-medium">{onlyAdmin ? t('You are the only admin') : t('Warning')}</p>
        <p id="delete-note" className="mt-0.5 text-sm">
          {onlyAdmin ? (<>
              {t('This account can\'t be deleted until someone else is an admin. You can change roles in')}{' '}
              <Link href="/dashboard/admin" className="font-medium underline underline-offset-4">{t('Admin & CMS')}</Link>.
            </>) : t('Please proceed with caution, this cannot be undone.')}
        </p>
        <button type="button" disabled={onlyAdmin} aria-describedby="delete-note" className={`${btnDangerSolid} mt-4`} onClick={() => setOpen(true)}>{t('Delete account')}</button>
      </div>

      <Modal open={open} onClose={close} label={t('Delete your account?')}>
        <form onSubmit={remove}>
          <h2 className="text-lg font-semibold">{t('Delete your account?')}</h2>
          <p className="mt-2 text-sm text-muted">
            {t('This permanently deletes your account and every wedding you own, including guests, gifts and budget. Your team loses access to them too.')}
          </p>
          {owned.length > 0 && (<div className="mt-3 text-sm">
              <p className="font-medium">{t('Weddings that will be deleted:')}</p>
              <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-5 [overflow-wrap:anywhere]">
                {owned.map((w) => <li key={w.id}>{w.title}</li>)}
              </ul>
            </div>)}
          <Field label={t('Enter your password to confirm')} className="mt-4">
            <input className={inputCls} type="password" required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <Notice tone="danger" className="mt-4">{t(error)}</Notice>}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className={btnSecondary} disabled={busy} onClick={close}>{t('Cancel')}</button>
            <button type="submit" className={btnDangerSolid} disabled={busy}>{busy ? t('Deleting...') : t('Delete account')}</button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

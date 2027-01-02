'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch, fmtDate, humanize } from '@/lib/api';
import { Avatar, Card, Field, LoadingState, Notice, PageHeader, btnPrimary, inputCls } from '@/components/ui';

const BLANK = { currentPassword: '', newPassword: '', repeat: '' };

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { data: me, error: loadError, loading, reload } = useApi<any>('/auth/me');
  const [details, setDetails] = useState({ fullName: '', phone: '' });
  const [passwords, setPasswords] = useState(BLANK);
  const profile = useAction();
  const password = useAction();

  useEffect(() => {
    if (me) setDetails({ fullName: me.full_name, phone: me.phone ?? '' });
  }, [me]);

  const saveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    void profile.run(async () => {
      const saved = await apiFetch('/auth/me', { method: 'PATCH', body: JSON.stringify(details) });
      updateUser({ fullName: saved.full_name });
      setDetails({ fullName: saved.full_name, phone: saved.phone ?? '' });
      return 'Profile saved.';
    });
  };

  const savePassword = (e: React.FormEvent) => {
    e.preventDefault();
    void password.run(async () => {
      if (passwords.newPassword !== passwords.repeat) throw new Error('The two new passwords do not match.');
      const res = await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }),
      });
      updateUser(res.user, res.token);
      setPasswords(BLANK);
      return 'Password changed. Your other devices have been signed out.';
    });
  };

  return (
    <div>
      <PageHeader title="My profile" description="Your details and password." />
      {loadError && <Notice tone="danger">Could not load your profile: {loadError} <button type="button" className="underline" onClick={reload}>Retry</button></Notice>}

      {loading ? <LoadingState label="Loading profile..." /> : me && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card title="Details">
            <div className="mb-5 flex items-center gap-3">
              <Avatar name={user?.fullName ?? me.full_name} />
              <div className="min-w-0 text-sm">
                <p className="truncate font-medium" title={me.email}>{me.email}</p>
                <p className="text-[13px] text-muted">{humanize(me.role)} · Joined {fmtDate(me.created_at)}</p>
              </div>
            </div>
            <form onSubmit={saveDetails} className="space-y-4">
              <Field label="Full name">
                <input className={inputCls} required minLength={2} maxLength={150} autoComplete="name" value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} />
              </Field>
              <Field label="Phone">
                <input className={inputCls} type="tel" maxLength={40} autoComplete="tel" placeholder="012 345 678" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
              </Field>
              {profile.error && <Notice tone="danger">{profile.error}</Notice>}
              {profile.message && <Notice tone="success">{profile.message}</Notice>}
              <button type="submit" disabled={profile.busy} className={btnPrimary}>{profile.busy ? 'Saving...' : 'Save profile'}</button>
            </form>
          </Card>

          <Card title="Change password">
            <form onSubmit={savePassword} className="space-y-4">
              {/* Tells password managers which account this is. */}
              <input type="text" name="username" autoComplete="username" value={me.email} readOnly hidden />
              <Field label="Current password">
                <input className={inputCls} type="password" required autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
              </Field>
              <Field label="New password" hint="At least 8 characters.">
                <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
              </Field>
              <Field label="Repeat new password">
                <input className={inputCls} type="password" required minLength={8} autoComplete="new-password" value={passwords.repeat} onChange={(e) => setPasswords({ ...passwords, repeat: e.target.value })} />
              </Field>
              {password.error && <Notice tone="danger">{password.error}</Notice>}
              {password.message && <Notice tone="success">{password.message}</Notice>}
              <button type="submit" disabled={password.busy} className={btnPrimary}>{password.busy ? 'Saving...' : 'Change password'}</button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

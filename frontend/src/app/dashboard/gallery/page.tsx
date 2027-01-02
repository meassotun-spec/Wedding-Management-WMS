'use client';

import { useState } from 'react';
import { Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { useAction, useApi } from '@/components/use-api';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  Badge, Card, Drawer, EmptyState, EmptyWeddingState, Field, LoadingState, Notice, PageHeader,
  btnPrimary, btnSecondary, inputCls, useConfirm,
} from '@/components/ui';

export default function GalleryPage() {
  const { t } = useI18n();
  const { activeWeddingId, can } = useAuth();
  const canEdit = can('gallery', 'manage');
  const path = activeWeddingId ? `/weddings/${activeWeddingId}/gallery` : null;
  const { data: photos, error: loadError, loading, reload } = useApi<any[]>(path);
  const { busy, error, message, run, clear } = useAction();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<'file' | 'url'>('file');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isCover, setIsCover] = useState(false);

  if (!activeWeddingId) return <EmptyWeddingState />;

  const close = () => {
    setOpen(false);
    setFile(null);
    clear();
  };

  const addPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      if (source === 'file') {
        if (!file) throw new Error(t('Choose an image first.'));
        const fd = new FormData();
        fd.append('file', file);
        fd.append('title', title || file.name);
        fd.append('isCover', String(isCover));
        await apiFetch(`${path}/upload`, { method: 'POST', body: fd });
      } else {
        await apiFetch(`${path}/url`, {
          method: 'POST',
          body: JSON.stringify({ title: title || 'Pre-wedding Photo', imageUrl: url, isCover }),
        });
      }
      return t('Photo added.');
    });
    if (!ok) return;
    setFile(null);
    setUrl('');
    setTitle('');
    setIsCover(false);
    setOpen(false);
    reload();
  };

  const removePhoto = async (p: any) => {
    if (!(await confirm({ title: t('Delete "{name}"?', { name: p.title }), body: t('It is also removed from guest invitations. This cannot be undone.'), confirmLabel: t('Delete photo') }))) return;
    if (await run(async () => {
      await apiFetch(`${path}/${p.id}`, { method: 'DELETE' });
      return t('Photo deleted.');
    })) reload();
  };

  const addButton = canEdit && (
    <button type="button" className={btnPrimary} onClick={() => { clear(); setOpen(true); }}>
      <Plus className="h-4 w-4" /> {t('Add photo')}
    </button>
  );

  return (
    <div>
      <PageHeader eyebrow="Scope #3" title={t('Pre-Wedding Photo Gallery')} description={t('Your cover and newest photos, six in all, appear on guest invitations.')} actions={addButton} />
      {error && !open && <Notice tone="danger">{t(error)}</Notice>}
      {loadError && <Notice tone="danger">{t('Could not load photos:')} {t(loadError)} <button type="button" className="underline" onClick={reload}>{t('Retry')}</button></Notice>}
      {message && <Notice tone="success">{t(message)}</Notice>}

      {loading ? <LoadingState label={t('Loading photos...')} /> : photos?.length === 0 ? (<Card><EmptyState icon={ImageIcon} title={t('No photos yet')} action={addButton}>{t('Upload your pre-wedding shoot, or link photos that are already online.')}</EmptyState></Card>) : (<ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {photos?.map((p) => (
            <li key={p.id} id={`photo-${p.id}`} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-line">
              <img src={p.image_url} alt={p.title} loading="lazy" className="h-full w-full object-cover" />
              {p.is_cover ? <span className="absolute left-3 top-3"><Badge tone="gold">{t('Cover')}</Badge></span> : null}
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 to-transparent p-3 pt-12 text-white">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.title}</p>
                  <p className="text-[13px] text-white/85">{p.source_type === 'upload' ? t('Uploaded') : t('Linked')}</p>
                </div>
                {canEdit && (<button
                    type="button"
                    disabled={busy}
                    aria-label={t('Delete {name}', { name: p.title })}
                    title={t('Delete')}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black/45 hover:bg-danger"
                    onClick={() => void removePhoto(p)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>)}
              </div>
            </li>
          ))}
        </ul>)}

      <Drawer open={open} onClose={close} title={t('Add photo')} error={error}>
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-sunken p-1">
          {([['file', 'Upload a file'], ['url', 'Link by URL']] as const).map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={source === value}
              onClick={() => { clear(); setSource(value); }}
              className={`min-h-10 rounded-lg text-sm font-medium ${source === value ? 'bg-surface shadow-card' : 'text-muted'}`}
            >
              {t(text)}
            </button>
          ))}
        </div>
        <form onSubmit={addPhoto} className="space-y-4">
          {source === 'file' ? (<Field label={t('Image *')} hint={file ? t('Selected: {name}', { name: file.name }) : undefined}>
              <input
                key="file"
                className={`${inputCls} file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:font-medium file:text-brand-strong`}
                type="file"
                accept="image/*"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </Field>) : (<Field label={t('Image URL *')}>
              <input key="url" className={inputCls} type="url" required placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>)}
          <Field label={t('Caption')}>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-brand" checked={isCover} onChange={(e) => setIsCover(e.target.checked)} />
            {t('Use as the album cover')}
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? t('Saving...') : t('Add photo')}</button>
            <button type="button" className={btnSecondary} onClick={close}>{t('Cancel')}</button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}

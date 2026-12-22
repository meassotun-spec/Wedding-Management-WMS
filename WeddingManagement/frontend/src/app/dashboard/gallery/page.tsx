'use client';

import { useCallback, useEffect, useState } from 'react';
import { Upload, Link as LinkIcon, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, EmptyWeddingState, PageHeader, btnDanger, btnPrimary, inputCls } from '@/components/ui';

export default function GalleryPage() {
  const { activeWeddingId } = useAuth();
  const [photos, setPhotos] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isCover, setIsCover] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!activeWeddingId) return;
    setPhotos(await apiFetch(`/weddings/${activeWeddingId}/gallery`));
  }, [activeWeddingId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  if (!activeWeddingId) return <EmptyWeddingState />;

  return (
    <div>
      <PageHeader
        eyebrow="Scope #3"
        title="Pre-Wedding Photo Gallery"
        description="Upload real images directly to the NestJS server or attach licensed external URLs."
      />
      {error && <div className="mb-4 rounded-xl border border-[#f0c7c2] bg-[#fdf1ef] p-3 text-sm text-[#8e2920]">{error}</div>}

      <div className="grid gap-5 lg:grid-cols-2">
        <form
          className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!file) return;
            setError('');
            try {
              const fd = new FormData();
              fd.append('file', file);
              fd.append('title', title || file.name);
              fd.append('isCover', String(isCover));
              await apiFetch(`/weddings/${activeWeddingId}/gallery/upload`, {
                method: 'POST',
                body: fd,
              });
              setFile(null);
              setTitle('');
              setIsCover(false);
              load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <h2 className="flex items-center gap-2 font-serif-display text-xl text-[#22382c]">
            <Upload className="h-5 w-5" /> Upload Image File
          </h2>
          <div className="mt-3 space-y-3">
            <input className={inputCls} placeholder="Photo caption" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className={inputCls} type="file" accept="image/*" required onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <label className="flex items-center gap-2 text-xs text-[#556157]">
              <input type="checkbox" checked={isCover} onChange={(e) => setIsCover(e.target.checked)} />
              Set as album cover
            </label>
            <button type="submit" className={btnPrimary}>Upload Photo</button>
          </div>
        </form>

        <form
          className="rounded-2xl border border-[#e5dfd5] bg-white p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            try {
              await apiFetch(`/weddings/${activeWeddingId}/gallery/url`, {
                method: 'POST',
                body: JSON.stringify({ title: title || 'Pre-wedding Photo', imageUrl: url, isCover }),
              });
              setUrl('');
              setTitle('');
              setIsCover(false);
              load();
            } catch (err: any) {
              setError(err.message);
            }
          }}
        >
          <h2 className="flex items-center gap-2 font-serif-display text-xl text-[#22382c]">
            <LinkIcon className="h-5 w-5" /> Add Photo by URL
          </h2>
          <div className="mt-3 space-y-3">
            <input className={inputCls} required placeholder="Photo title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className={inputCls} required placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
            <button type="submit" className={btnPrimary}>Save Photo URL</button>
          </div>
        </form>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.length === 0 && <p className="text-sm text-[#667067]">No pre-wedding photos yet.</p>}
        {photos.map((p) => (
          <div key={p.id} className="overflow-hidden rounded-2xl border border-[#e5dfd5] bg-white">
            <img src={p.image_url} alt={p.title} className="aspect-[4/3] w-full object-cover" />
            <div className="flex items-center justify-between p-3.5">
              <div className="min-w-0">
                <p className="truncate font-medium text-[#22382c]">{p.title}</p>
                <div className="mt-1 flex gap-1.5">
                  <Badge>{p.source_type}</Badge>
                  {p.is_cover ? <Badge tone="gold">Cover</Badge> : null}
                </div>
              </div>
              <button
                className={btnDanger}
                onClick={async () => {
                  await apiFetch(`/weddings/${activeWeddingId}/gallery/${p.id}`, { method: 'DELETE' });
                  load();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

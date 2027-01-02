'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Armchair, Bell, Gift, Heart, Image as ImageIcon, Package, Search, Sparkles, UserRound, Users, Wallet, X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/components/auth-context';
import { apiFetch, errorMessage, humanize } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { revealRow } from '@/lib/reveal';

export type SearchPage = { href: string; label: string; icon: LucideIcon };

type Hit = {
  type: keyof typeof TYPES;
  id: number;
  title: string;
  detail: string | null;
  wedding_id: number | null;
  wedding_title: string | null;
};

/** Rows on each page carry the id `${type}-${id}`, so a result can be scrolled to. */
const TYPES = {
  wedding: { label: 'Weddings', href: '/dashboard/weddings', icon: Heart },
  guest: { label: 'Guests', href: '/dashboard/guests', icon: Users },
  table: { label: 'Tables', href: '/dashboard/tables', icon: Armchair },
  service: { label: 'Services', href: '/dashboard/services', icon: Sparkles },
  stock: { label: 'Stock', href: '/dashboard/stock', icon: Package },
  photo: { label: 'Photos', href: '/dashboard/gallery', icon: ImageIcon },
  expense: { label: 'Expenses', href: '/dashboard/budget', icon: Wallet },
  gift: { label: 'Gifts', href: '/dashboard/gifts', icon: Gift },
  reminder: { label: 'Reminders', href: '/dashboard/reminders', icon: Bell },
  user: { label: 'User accounts', href: '/dashboard/admin', icon: UserRound },
} satisfies Record<string, { label: string; href: string; icon: LucideIcon }>;

const MIN_LENGTH = 2;

type Option = { key: string; group: string; icon: LucideIcon; title: string; detail: string; go: () => void };

export function GlobalSearch({ pages }: { pages: SearchPage[] }) {
  const { t, date } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { weddings, activeWeddingId, setActiveWeddingId, refreshWeddings } = useAuth();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [reply, setReply] = useState<{ query: string; hits: Hit[]; error: string }>({ query: '', hits: [], error: '' });
  const [shortcut, setShortcut] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const listId = useId();

  const query = text.trim();
  const ready = query.length >= MIN_LENGTH;
  const loading = ready && reply.query !== query;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query });
      if (activeWeddingId) params.set('weddingId', String(activeWeddingId));
      apiFetch<Hit[]>(`/search?${params}`)
        .then((hits) => { if (!cancelled) setReply({ query, hits, error: '' }); })
        .catch((err: unknown) => { if (!cancelled) setReply({ query, hits: [], error: errorMessage(err) }); });
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, ready, activeWeddingId]);

  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K');
    const onKey = (e: KeyboardEvent) => {
      // A dialog is modal: the search behind it cannot take focus.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const close = () => {
    setOpen(false);
    setText('');
    setReply({ query: '', hits: [], error: '' });
    input.current?.blur();
  };

  const goTo = (href: string) => { if (href !== pathname) router.push(href); };

  const openHit = (hit: Hit) => {
    if (hit.wedding_id && hit.wedding_id !== activeWeddingId) {
      if (weddings.some((w) => w.id === hit.wedding_id)) setActiveWeddingId(hit.wedding_id);
      else void refreshWeddings(hit.wedding_id);
    }
    goTo(TYPES[hit.type].href);
    revealRow(`${hit.type}-${hit.id}`);
  };

  const describe = (hit: Hit) => {
    const detail = ['wedding', 'reminder'].includes(hit.type) ? date(hit.detail)
      : hit.type === 'photo' ? t(humanize(hit.detail)) : hit.detail;
    return [detail, hit.wedding_title].filter(Boolean).join(' · ');
  };

  const options: Option[] = !ready ? [] : [
    ...pages
      .filter((page) => [page.label, t(page.label)].some((label) => label.toLowerCase().includes(query.toLowerCase())))
      .map((page) => ({ key: page.href, group: t('Pages'), icon: page.icon, title: t(page.label), detail: '', go: () => goTo(page.href) })),
    ...(loading ? [] : reply.hits).map((hit) => ({
      key: `${hit.type}-${hit.id}`,
      group: t(TYPES[hit.type].label),
      icon: TYPES[hit.type].icon,
      title: hit.title,
      detail: describe(hit),
      go: () => openHit(hit),
    })),
  ];
  const groups = [...new Set(options.map((option) => option.group))];
  const current = Math.min(cursor, options.length - 1);
  const showList = open && ready;

  const choose = (option: Option) => { close(); option.go(); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Enter and arrows also confirm text in Khmer and other input methods.
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showList && options[current]) choose(options[current]);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length > 0) {
      e.preventDefault();
      const next = (current + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      setCursor(next);
      setOpen(true);
      list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div
      role="search"
      className="min-w-0 max-w-xl flex-1 sm:relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={t('Search everything')}
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && options[current] ? `${listId}-${current}` : undefined}
          placeholder={t('Search guests, tables, gifts...')}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          className="control !min-h-10 !pl-9 !pr-16"
          value={text}
          onChange={(e) => { setText(e.target.value); setCursor(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {text ? (
          <button type="button" aria-label={t('Clear search')} onClick={() => { setText(''); input.current?.focus(); }} className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-sunken">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 font-sans text-[13px] text-muted lg:block">{shortcut}</kbd>
        )}
      </div>

      {showList && (
        <div className="absolute inset-x-2 top-[3.75rem] z-30 overflow-hidden rounded-xl border border-line bg-surface shadow-float sm:inset-x-0 sm:top-full sm:mt-2">
          <div ref={list} id={listId} role="listbox" aria-label={t('Search results')} className="max-h-[min(28rem,70dvh)] overflow-y-auto p-2 empty:hidden">
            {groups.map((group) => (
              <div key={group} role="group" aria-label={group} className="pb-1">
                <p className="px-3 py-1.5 text-[13px] text-muted" aria-hidden="true">{group}</p>
                {options.map((option, index) => option.group === group && (
                  <div
                    key={option.key}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={index === current}
                    // Keep focus in the input, so the list does not close before the click.
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseMove={() => setCursor(index)}
                    onClick={() => choose(option)}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-1.5 text-sm ${index === current ? 'bg-brand-soft' : ''}`}
                  >
                    <option.icon className="h-[18px] w-[18px] shrink-0 text-brand" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{option.title}</span>
                      {option.detail && <span className="block truncate text-[13px] text-muted">{option.detail}</span>}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p role="status" className="px-5 py-4 text-sm text-muted empty:hidden">
            {loading ? t('Searching...')
              : reply.error ? t('Search failed: {error}', { error: t(reply.error) })
                : options.length === 0 ? t('Nothing found for "{query}".', { query }) : ''}
          </p>
        </div>
      )}
    </div>
  );
}

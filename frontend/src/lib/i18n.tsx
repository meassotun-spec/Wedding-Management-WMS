'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { fmtDate } from '@/lib/api';
import { KM } from '@/lib/km';

export type Lang = 'en' | 'km';
export type Translate = (text: string, vars?: Record<string, string | number | null | undefined>) => string;

/** Also read in app/layout.tsx. */
const LANG_COOKIE = 'wms_lang';

type I18n = { lang: Lang; setLang: (lang: Lang) => void; t: Translate; date: (value?: string | null) => string };

const I18nContext = createContext<I18n | null>(null);

/** `initial` comes from the cookie, so the server already renders the chosen language. */
export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setState] = useState<Lang>(initial);

  const setLang = useCallback((next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    setState(next);
  }, []);

  const value = useMemo<I18n>(() => ({
    lang,
    setLang,
    /** The English text is the key. Text with no translation, such as names, is shown as it is. */
    t: (text, vars) => {
      const found = (lang === 'km' && Object.hasOwn(KM, text) ? KM[text] : null) ?? text;
      return vars ? found.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? '')) : found;
    },
    date: (date) => fmtDate(date, lang),
  }), [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

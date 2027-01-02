'use client';

import { Languages } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

/** Shows the other language, written in that language, so either reader can find it. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useI18n();
  const toKhmer = lang === 'en';
  return (
    <button
      type="button"
      onClick={() => setLang(toKhmer ? 'km' : 'en')}
      aria-label={toKhmer ? 'ខ្មែរ: change language to Khmer' : 'English: ប្ដូរទៅភាសាអង់គ្លេស'}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] px-2 text-sm font-medium hover:bg-sunken sm:px-3 ${className}`}
    >
      <Languages className="hidden h-4 w-4 text-muted sm:block" aria-hidden="true" />
      {toKhmer ? <span lang="km">ខ្មែរ</span> : <span lang="en">English</span>}
    </button>
  );
}

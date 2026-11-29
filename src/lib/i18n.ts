import { useEffect, useState } from 'react';
import type { UiLanguage } from '../../shared/types';
import { en } from './locales/en';
import type { UiDictionary } from './locales/types';

export type { UiDictionary } from './locales/types';

const cache: Partial<Record<UiLanguage, UiDictionary>> = {
  en,
};

export async function loadDictionary(lang: UiLanguage): Promise<UiDictionary> {
  if (cache[lang]) return cache[lang]!;
  if (lang === 'hi') {
    const mod = await import('./locales/hi');
    cache.hi = mod.hi;
    return mod.hi;
  }
  if (lang === 'mr') {
    const mod = await import('./locales/mr');
    cache.mr = mod.mr;
    return mod.mr;
  }
  return en;
}

export function getDictionary(lang: UiLanguage): UiDictionary {
  return cache[lang] ?? en;
}

export function useDictionary(lang: UiLanguage): UiDictionary {
  const [dict, setDict] = useState<UiDictionary>(() => getDictionary(lang));

  useEffect(() => {
    let active = true;
    const cached = cache[lang];
    if (cached) {
      setDict(cached);
      return;
    }
    void loadDictionary(lang).then((loaded) => {
      if (active) setDict(loaded);
    });
    return () => {
      active = false;
    };
  }, [lang]);

  return dict;
}

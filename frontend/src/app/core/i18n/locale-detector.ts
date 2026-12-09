import { DEFAULT_LOCALE, isLocale, LOCALE_STORAGE_KEY, type Locale } from './locale.model';

export interface LocaleSources {
  /** Valor de `?lang=` en la URL. */
  urlLocale?: string | null;
  /** Idioma guardado por el jugador. */
  storedLocale?: string | null;
  /** Idiomas preferidos del navegador, en orden. */
  browserLocales?: readonly string[];
}

/**
 * Resuelve el idioma con esta prioridad:
 * 1. `?lang=`
 * 2. elección guardada
 * 3. idiomas del navegador (es-* -> es, en-* y el resto -> en)
 * 4. fallback a español si no hay ninguna pista.
 */
export function resolveLocale(sources: LocaleSources): Locale {
  if (isLocale(sources.urlLocale)) return sources.urlLocale;
  if (isLocale(sources.storedLocale)) return sources.storedLocale;

  for (const raw of sources.browserLocales ?? []) {
    const tag = raw.toLowerCase();
    if (tag.startsWith('es')) return 'es';
    if (tag.startsWith('en')) return 'en';
  }

  return sources.browserLocales && sources.browserLocales.length > 0
    ? 'en'
    : DEFAULT_LOCALE;
}

export function detectLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;

  let urlLocale: string | null = null;
  try {
    urlLocale = new URLSearchParams(window.location.search).get('lang');
  } catch {
    urlLocale = null;
  }

  let storedLocale: string | null = null;
  try {
    storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    storedLocale = null;
  }

  const browserLocales = navigator.languages?.length
    ? navigator.languages
    : navigator.language
      ? [navigator.language]
      : [];

  const locale = resolveLocale({ urlLocale, storedLocale, browserLocales });
  // Un enlace con `?lang=` fija el idioma también para las siguientes visitas.
  if (isLocale(urlLocale)) persistLocale(locale);
  return locale;
}

export function persistLocale(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Almacenamiento bloqueado (modo privado estricto): la sesión mantiene el idioma.
  }
}

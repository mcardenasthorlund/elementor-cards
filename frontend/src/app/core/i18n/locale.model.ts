export type Locale = 'es' | 'en';

export const DEFAULT_LOCALE: Locale = 'es';
export const LOCALE_STORAGE_KEY = 'elemental-cards.lang';

export function isLocale(value: unknown): value is Locale {
  return value === 'es' || value === 'en';
}

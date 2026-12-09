import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { detectLocale, persistLocale } from './locale-detector';
import { isLocale, type Locale } from './locale.model';
import { LOCALES, type TranslationKey } from './locales';

export type TranslationParams = Record<
  string,
  string | number | readonly (string | number)[] | null | undefined
>;

function formatList(
  values: readonly (string | number)[],
  locale: Locale,
  type: 'conjunction' | 'disjunction',
): string {
  const items = values.map(String);
  try {
    return new Intl.ListFormat(locale, { type, style: 'long' }).format(items);
  } catch {
    return items.join(type === 'disjunction' ? ' / ' : ', ');
  }
}

function interpolate(
  template: string,
  params: TranslationParams | undefined,
  locale: Locale,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === null || value === undefined) return match;
    if (Array.isArray(value)) {
      return formatList(value, locale, 'conjunction');
    }
    return String(value);
  });
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<Locale>(detectLocale());

  readonly locale = this.current.asReadonly();
  readonly isEnglish = computed(() => this.current() === 'en');

  constructor() {
    effect(() => {
      const locale = this.current();
      this.document.documentElement.lang = locale;
      this.document.title = this.t('app.title');
      const description = this.document.querySelector('meta[name="description"]');
      if (description) description.setAttribute('content', this.t('app.description'));
    });
  }

  t(key: TranslationKey, params?: TranslationParams): string {
    return this.resolve(key, params);
  }

  /** Traduce claves dinámicas procedentes de `shared` (cartas, stickers, prompts). */
  td(key: string, params?: TranslationParams): string {
    return this.resolve(key, params, true);
  }

  list(values: readonly (string | number)[], type: 'conjunction' | 'disjunction' = 'conjunction'): string {
    return formatList(values, this.current(), type);
  }

  setLocale(locale: Locale): void {
    if (!isLocale(locale)) return;
    persistLocale(locale);
    this.current.set(locale);
  }

  toggle(): void {
    this.setLocale(this.current() === 'es' ? 'en' : 'es');
  }

  private resolve(key: string, params?: TranslationParams, dynamic = false): string {
    const locale = this.current();
    const table = LOCALES[locale] as Record<string, string>;
    const fallback = LOCALES.es as Record<string, string>;
    const value = table[key] ?? fallback[key];
    if (value === undefined) {
      if (typeof console !== 'undefined') console.warn(`[i18n] Missing key: ${key}`);
      return dynamic ? key : key;
    }
    return interpolate(value, params, locale);
  }
}

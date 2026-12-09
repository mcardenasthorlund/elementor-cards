import type { Locale } from '../locale.model';
import { en } from './en';
import { es, type TranslationKey } from './es';

export { en, es };
export type { TranslationKey };

export type TranslationTable = Record<TranslationKey, string>;

export const LOCALES: Record<Locale, TranslationTable> = { es, en };

import type { Locale } from './i18n/locale.model';

export interface PromoMedia {
  cover: string;
  video: string;
}

const BASE = 'https://appelementorcards.ideasypruebas2.es';

export const PROMO_MEDIA: Record<Locale, PromoMedia> = {
  es: {
    cover: `${BASE}/es/promo-elementfights-20s-es-cover.jpg`,
    video: `${BASE}/es/promo-elementfights-20s-es.mp4`,
  },
  en: {
    cover: `${BASE}/en/promo-elementfights-20s-en-cover.jpg`,
    video: `${BASE}/en/promo-elementfights-20s-en.mp4`,
  },
};

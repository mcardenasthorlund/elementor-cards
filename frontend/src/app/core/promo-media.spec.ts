import { describe, expect, it } from 'vitest';
import { PROMO_MEDIA } from './promo-media';

describe('PROMO_MEDIA', () => {
  it('usa las URLs castellanas para es', () => {
    expect(PROMO_MEDIA.es.cover).toBe(
      'https://appelementorcards.ideasypruebas2.es/es/promo-elementfights-20s-es-cover.jpg',
    );
    expect(PROMO_MEDIA.es.video).toBe(
      'https://appelementorcards.ideasypruebas2.es/es/promo-elementfights-20s-es.mp4',
    );
  });

  it('usa las URLs inglesas para en', () => {
    expect(PROMO_MEDIA.en.cover).toBe(
      'https://appelementorcards.ideasypruebas2.es/en/promo-elementfights-20s-en-cover.jpg',
    );
    expect(PROMO_MEDIA.en.video).toBe(
      'https://appelementorcards.ideasypruebas2.es/en/promo-elementfights-20s-en.mp4',
    );
  });
});

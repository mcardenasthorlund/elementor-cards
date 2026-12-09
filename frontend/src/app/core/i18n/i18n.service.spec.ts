import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { CardInstance, Element } from '@shared/models/card.model';
import {
  createFusedCard,
  createGame,
  ELEMENT_LABELS,
  SPECIAL_CARD_NAME_KEY,
  fusedCardNameKey,
  STICKERS,
  STICKER_CATEGORIES,
  type FusionElement,
} from '@shared/index';
import { I18nService } from './i18n.service';
import { resolveLocale } from './locale-detector';
import { en, es } from './locales';

const ELEMENTS = Object.keys(ELEMENT_LABELS) as Element[];
const FUSION_ELEMENTS: FusionElement[] = [
  'fuego',
  'gravedad',
  'hielo',
  'viento',
  'rayo',
  'agua',
  'oscuridad',
  'luz',
  'tierra',
];

describe('resolveLocale', () => {
  it('prioriza la URL sobre el resto', () => {
    expect(
      resolveLocale({
        urlLocale: 'en',
        storedLocale: 'es',
        browserLocales: ['es-ES'],
      }),
    ).toBe('en');
  });

  it('usa la elección guardada antes que el navegador', () => {
    expect(
      resolveLocale({ storedLocale: 'en', browserLocales: ['es-ES'] }),
    ).toBe('en');
  });

  it('detecta español y manda el resto a inglés', () => {
    expect(resolveLocale({ browserLocales: ['es-419'] })).toBe('es');
    expect(resolveLocale({ browserLocales: ['en-GB'] })).toBe('en');
    expect(resolveLocale({ browserLocales: ['fr-FR'] })).toBe('en');
  });

  it('cae a español sin pistas', () => {
    expect(resolveLocale({})).toBe('es');
  });
});

describe('I18nService', () => {
  function service(): I18nService {
    TestBed.configureTestingModule({});
    return TestBed.inject(I18nService);
  }

  it('interpola parámetros y listas', () => {
    const i18n = service();
    i18n.setLocale('es');
    expect(i18n.t('game.turnNumber', { turn: 3 })).toBe('Turno 3');
    expect(i18n.list([5, 6], 'disjunction')).toBe('5 o 6');
    i18n.setLocale('en');
    expect(i18n.t('game.turnNumber', { turn: 3 })).toBe('Turn 3');
    expect(i18n.list([5, 6], 'disjunction')).toBe('5 or 6');
  });

  it('cambia de idioma al instante', () => {
    const i18n = service();
    i18n.setLocale('es');
    expect(i18n.t('home.playOnline')).toBe('Jugar online');
    i18n.toggle();
    expect(i18n.t('home.playOnline')).toBe('Play online');
  });
});

describe('diccionarios', () => {
  it('tienen exactamente las mismas claves y ningún valor vacío', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, value] of Object.entries(es)) {
      expect(value.length, key).toBeGreaterThan(0);
      expect(en[key as keyof typeof en].length, key).toBeGreaterThan(0);
    }
  });

  it('incluyen elementos, fusiones, stickers y la carta especial', () => {
    for (const element of ELEMENTS) {
      expect(es).toHaveProperty(`element.${element}`);
      expect(en).toHaveProperty(`element.${element}`);
    }
    for (const element of FUSION_ELEMENTS) {
      expect(es).toHaveProperty(fusedCardNameKey(element));
      expect(en).toHaveProperty(fusedCardNameKey(element));
    }
    expect(es).toHaveProperty(SPECIAL_CARD_NAME_KEY);
    for (const sticker of STICKERS) {
      expect(es).toHaveProperty(`sticker.${sticker.id}`);
      expect(en).toHaveProperty(`sticker.${sticker.id}`);
    }
    for (const category of STICKER_CATEGORIES) {
      expect(es).toHaveProperty(`sticker.category.${category.id}`);
      expect(en).toHaveProperty(`sticker.category.${category.id}`);
    }
  });

  it('cubren las claves de las cartas generadas y fusionadas', () => {
    const keys = new Set<string>();
    const collect = (card: CardInstance): void => {
      if (card.definition.nameKey) keys.add(card.definition.nameKey);
      for (const ability of [
        card.definition.passive,
        card.definition.active,
        card.definition.fusionPassive,
      ]) {
        if (!ability) continue;
        if (ability.nameKey) keys.add(ability.nameKey);
        if (ability.textKey) keys.add(ability.textKey);
      }
    };

    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const state = createGame({ seed, gameId: `i18n-${seed}` });
      for (const player of [state.players.P1, state.players.P2]) {
        for (const card of [...player.field, ...player.deck]) collect(card);
      }
    }

    const state = createGame({ seed: 99, gameId: 'i18n-fusion' });
    for (const element of FUSION_ELEMENTS) {
      collect(createFusedCard(state, 'P1', 0, element, null));
    }

    expect(keys.size).toBeGreaterThan(10);
    for (const key of keys) {
      expect(es, key).toHaveProperty(key);
      expect(en, key).toHaveProperty(key);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { CARD_IDS, CARDS_CATALOG, ELEMENT_LABELS, damageForAtk } from '../src/index';

describe('catálogo de cartas', () => {
  it('contiene exactamente las 20 cartas oficiales', () => {
    expect(CARD_IDS).toHaveLength(20);
    expect(new Set(CARD_IDS).size).toBe(20);
    const names = CARD_IDS.map((id) => CARDS_CATALOG[id].name);
    expect(new Set(names).size).toBe(20);
  });

  it('mantiene la tabla de dano coherente con el ATQ', () => {
    for (const id of CARD_IDS) {
      const card = CARDS_CATALOG[id];
      expect(card.damage).toHaveLength(6);
      for (let roll = 1; roll <= 6; roll += 1) {
        expect(card.damage[roll - 1], `${card.name} con d6=${roll}`).toBe(
          damageForAtk(card.atk, roll),
        );
      }
    }
  });

  it('mantiene el CA como 50% del ATQ redondeado hacia arriba', () => {
    for (const id of CARD_IDS) {
      const card = CARDS_CATALOG[id];
      expect(card.ca, card.name).toBe(Math.ceil(card.atk / 2));
    }
  });

  it('valida Valoracion, vida y habilidad', () => {
    for (const id of CARD_IDS) {
      const card = CARDS_CATALOG[id];
      expect(card.val).toBeGreaterThanOrEqual(1);
      expect(card.val).toBeLessThanOrEqual(5);
      expect(card.hp).toBeGreaterThan(0);
      expect(card.atk).toBeGreaterThanOrEqual(2);
      expect(card.atk).toBeLessThanOrEqual(8);
      if (card.ability.timing === 'passive') {
        expect(card.ability.cooldown, card.name).toBe(0);
      } else {
        expect(card.ability.cooldown, card.name).toBe(3);
      }
      expect(card.ability.effects.length).toBeGreaterThan(0);
    }
  });

  it('tiene las etiquetas de los 8 elementos', () => {
    expect(Object.keys(ELEMENT_LABELS)).toHaveLength(8);
  });

  it('mantiene 2 cartas por elemento salvo Fuego (1)', () => {
    const counts = new Map<string, number>();
    for (const id of CARD_IDS) {
      const element = CARDS_CATALOG[id].element;
      counts.set(element, (counts.get(element) ?? 0) + 1);
    }
    expect(counts.get('rayo')).toBe(3);
    expect(counts.get('viento')).toBe(3);
    expect(counts.get('agua')).toBe(3);
    expect(counts.get('luz')).toBe(3);
    expect(counts.get('oscuridad')).toBe(3);
    expect(counts.get('tierra')).toBe(2);
    expect(counts.get('hielo')).toBe(2);
    expect(counts.get('fuego')).toBe(1);
  });
});

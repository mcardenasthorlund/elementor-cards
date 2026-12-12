import { describe, expect, it } from 'vitest';
import { AMBIENT_CARDS, createAmbientDuel } from './ambient-duel.model';

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('createAmbientDuel', () => {
  it('genera 100 duelos con lados, cartas y posiciones válidas', () => {
    for (let index = 0; index < 100; index += 1) {
      const duel = createAmbientDuel(index);

      expect(duel.attacker.side).not.toBe(duel.target.side);
      expect(duel.attacker.cardId).not.toBe(duel.target.cardId);
      expect(duel.attacker.element).toBe('rayo');
      expect(duel.attacker.card.definition.element).toBe('rayo');
      expect(duel.target.card.definition.element).not.toBe('rayo');
      expect(AMBIENT_CARDS.map((card) => card.cardId)).toContain(duel.attacker.cardId);
      expect(AMBIENT_CARDS.map((card) => card.cardId)).toContain(duel.target.cardId);

      for (const card of [duel.attacker, duel.target]) {
        expect(card.x).toBeGreaterThanOrEqual(0);
        expect(card.x).toBeLessThanOrEqual(100);
        expect(card.y).toBeGreaterThanOrEqual(0);
        expect(card.y).toBeLessThanOrEqual(100);
        expect(Math.abs(card.rotation)).toBeLessThanOrEqual(7);
      }

      expect(duel.boltPath.startsWith('M ')).toBe(true);
      expect(duel.boltPath).toContain('L');
      expect((duel.boltPath.match(/L/g) ?? []).length).toBeGreaterThanOrEqual(8);
    }
  });

  it('es determinista con una función aleatoria fija', () => {
    const a = createAmbientDuel(7, seededRandom(42));
    const b = createAmbientDuel(7, seededRandom(42));
    expect(a).toEqual(b);
  });

  it('fuerza cartas distintas aunque el azar elija la misma', () => {
    // El primer random elige la posición; los siguientes siempre devuelven 0.
    let calls = 0;
    const random = (): number => {
      calls += 1;
      return calls === 1 ? 0.5 : 0;
    };
    const duel = createAmbientDuel(3, random);
    expect(duel.attacker.cardId).not.toBe(duel.target.cardId);
  });
});

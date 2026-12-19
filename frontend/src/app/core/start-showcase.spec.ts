import { describe, expect, it } from 'vitest';
import { START_CARD_SPRITES, pickStartPair } from './start-showcase';

function keyOf(card: { definition: { element: string; tier?: number } }): string {
  return `${card.definition.element}-${card.definition.tier ?? 1}`;
}

describe('start-showcase', () => {
  it('tiene los 18 artes disponibles (9 elementos x 2 niveles)', () => {
    expect(START_CARD_SPRITES).toHaveLength(18);
    expect(new Set(START_CARD_SPRITES.map((sprite) => sprite.key)).size).toBe(18);
    expect(new Set(START_CARD_SPRITES.map((sprite) => sprite.art)).size).toBe(18);
  });

  it('elige siempre dos elementos distintos y no repite la pareja anterior', () => {
    let previous = pickStartPair(null, () => 0.13);
    expect(previous[0].definition.element).not.toBe(previous[1].definition.element);

    for (let step = 0; step < 80; step += 1) {
      const next = pickStartPair(previous, () => ((step * 37) % 100) / 100);
      expect(next[0].definition.element).not.toBe(next[1].definition.element);
      const previousKeys = new Set(previous.map(keyOf));
      expect(previousKeys.has(keyOf(next[0]))).toBe(false);
      expect(previousKeys.has(keyOf(next[1]))).toBe(false);
      previous = next;
    }
  });
});

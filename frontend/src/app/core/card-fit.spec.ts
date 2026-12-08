import { describe, expect, it } from 'vitest';
import {
  CARD_CHROME_HEIGHT,
  MAX_CARD_WIDTH,
  MIN_CARD_WIDTH,
  computeCardSize,
} from './card-fit';

describe('computeCardSize', () => {
  it('se limita por el ancho de la fila con varias cartas', () => {
    const size = computeCardSize(370, 500, 3, 8);
    expect(size.width).toBe(Math.floor((370 - 16) / 3));
    expect(size.height).toBe(size.width + CARD_CHROME_HEIGHT);
  });

  it('se limita por la altura disponible', () => {
    const size = computeCardSize(1200, 300, 3, 8);
    expect(size.width).toBe(MAX_CARD_WIDTH);
    expect(size.height).toBe(MAX_CARD_WIDTH + CARD_CHROME_HEIGHT);
  });

  it('usa el máximo con una sola carta y espacio de sobra', () => {
    const size = computeCardSize(900, 600, 1, 8);
    expect(size.width).toBe(MAX_CARD_WIDTH);
    expect(size.height).toBe(MAX_CARD_WIDTH + CARD_CHROME_HEIGHT);
  });

  it('recorta por debajo del mínimo si la altura es muy reducida', () => {
    const size = computeCardSize(900, 120, 3, 8);
    expect(size.width).toBe(120 - CARD_CHROME_HEIGHT);
    expect(size.height).toBe(120);
    expect(size.width).toBeLessThan(MIN_CARD_WIDTH);
  });
});

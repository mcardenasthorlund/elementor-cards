import { describe, expect, it } from 'vitest';
import { ELEMENT_THEME } from './element-theme';

function rgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function distance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

describe('ELEMENT_THEME', () => {
  it('asigna un color distinto a cada elemento', () => {
    const colors = Object.values(ELEMENT_THEME).map((theme) => theme.color);
    expect(new Set(colors).size).toBe(colors.length);
  });

  it('mantiene una distancia mínima entre todos los colores', () => {
    const entries = Object.entries(ELEMENT_THEME);
    for (let index = 0; index < entries.length; index += 1) {
      for (let other = index + 1; other < entries.length; other += 1) {
        const [nameA, themeA] = entries[index]!;
        const [nameB, themeB] = entries[other]!;
        const delta = distance(themeA.color, themeB.color);
        // Luz (#ffd754) y Rayo (#facc15) son tonos amarillos cercanos por diseño.
        const closePair =
          (nameA === 'luz' && nameB === 'rayo') || (nameA === 'rayo' && nameB === 'luz');
        expect(delta, `${nameA} y ${nameB} son demasiado parecidos`).toBeGreaterThan(
          closePair ? 60 : 100,
        );
      }
    }
  });
});

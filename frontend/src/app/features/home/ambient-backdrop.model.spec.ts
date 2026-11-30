import { describe, expect, it } from 'vitest';
import { createAmbientParticles } from './ambient-backdrop.model';

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('createAmbientParticles', () => {
  it('genera la cantidad pedida con valores dentro de los limites', () => {
    const particles = createAmbientParticles(20, seededRandom(7));

    expect(particles).toHaveLength(20);
    expect(new Set(particles.map((particle) => particle.id)).size).toBe(20);

    for (const particle of particles) {
      expect(particle.left).toBeGreaterThanOrEqual(0);
      expect(particle.left).toBeLessThanOrEqual(100);
      expect(particle.top).toBeGreaterThanOrEqual(0);
      expect(particle.top).toBeLessThanOrEqual(100);
      expect(particle.size).toBeGreaterThan(0);
      expect(particle.size).toBeLessThanOrEqual(4);
      expect(particle.duration).toBeGreaterThanOrEqual(9);
      expect(particle.duration).toBeLessThanOrEqual(20);
      expect(Math.abs(particle.drift)).toBeLessThanOrEqual(40);
      expect(particle.rise).toBeGreaterThanOrEqual(18);
      expect(particle.rise).toBeLessThanOrEqual(52);
      expect(particle.opacity).toBeGreaterThan(0);
      expect(particle.opacity).toBeLessThanOrEqual(0.5);
      expect(particle.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('es determinista con una funcion aleatoria fija', () => {
    const a = createAmbientParticles(16, seededRandom(42));
    const b = createAmbientParticles(16, seededRandom(42));
    expect(a).toEqual(b);
  });

  it('reparte las particulas por el ancho de la pantalla', () => {
    const particles = createAmbientParticles(24, seededRandom(3));
    const columns = new Set(particles.map((particle) => Math.round(particle.left)));

    expect(columns.size).toBeGreaterThan(12);
  });
});

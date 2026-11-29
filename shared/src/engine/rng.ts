import type { GameState } from '../models/game-state.model';

/**
 * PRNG determinista (mulberry32). El estado vive dentro de GameState para que
 * una partida se pueda reproducir exactamente a partir de la semilla.
 */
export function nextRandom(state: GameState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Entero en [0, maxExclusive). */
export function randomInt(state: GameState, maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  return Math.floor(nextRandom(state) * maxExclusive);
}

/** Entero en [min, max] ambos inclusive. */
export function randomBetween(state: GameState, min: number, max: number): number {
  return min + randomInt(state, max - min + 1);
}

/** true con probabilidad `chance` (0..1). */
export function randomChance(state: GameState, chance: number): boolean {
  return nextRandom(state) < chance;
}

/** d6 en [1, 6]. */
export function rollD6(state: GameState): number {
  return 1 + randomInt(state, 6);
}

export function shuffleInPlace<T>(state: GameState, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomInt(state, i + 1);
    const a = items[i] as T;
    const b = items[j] as T;
    items[i] = b;
    items[j] = a;
  }
  return items;
}

/**
 * Tiempos compartidos de la animación de eliminación de una carta.
 * Deben coincidir con los keyframes de `styles.css` (DeathFx).
 */
export const DEATH_MS = 3200;
export const DEATH_HIT_MS = 2550;
export const DEATH_REDUCED_MS = 640;
export const DEATH_REDUCED_HIT_MS = 400;

export function deathDuration(reducedMotion: boolean): number {
  return reducedMotion ? DEATH_REDUCED_MS : DEATH_MS;
}

export function deathHitDelay(reducedMotion: boolean): number {
  return reducedMotion ? DEATH_REDUCED_HIT_MS : DEATH_HIT_MS;
}

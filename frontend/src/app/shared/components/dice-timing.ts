/**
 * Tiempos compartidos de la animación del dado.
 *
 * Deben coincidir con lo que dura el cubo en `DiceRollerComponent` para que
 * las acciones (ataque, contraataque, iniciativa…) esperen a que la
 * puntuación sea visible antes de resolverse.
 */
export const DICE_START_DELAY_MS = 10;
export const DICE_ROLL_MS = 1180;
export const DICE_REDUCED_ROLL_MS = 200;

/** Margen extra para asegurar que el cubo ya aterrizó al resolver. */
export const DICE_SETTLE_BUFFER_MS = 80;

/** Duración total desde que se publica el valor hasta que el dado aterriza. */
export function diceSettleMs(reducedMotion: boolean): number {
  const roll = reducedMotion ? DICE_REDUCED_ROLL_MS : DICE_ROLL_MS;
  return DICE_START_DELAY_MS + roll + DICE_SETTLE_BUFFER_MS;
}

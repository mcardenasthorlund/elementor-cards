import type { GameState, PlayerId } from '../models/game-state.model';

export const TURN_MS = 30_000;
export const SUDDEN_DEATH_TURN_MS = 15_000;
export const SUDDEN_DEATH_HP = 5;

/** El modo crítico se activa solo cuando AMBOS jugadores están a 5 o menos. */
export function isSuddenDeathHp(p1Hp: number, p2Hp: number): boolean {
  return p1Hp <= SUDDEN_DEATH_HP && p2Hp <= SUDDEN_DEATH_HP;
}

export function turnDurationForHp(p1Hp: number, p2Hp: number): number {
  return isSuddenDeathHp(p1Hp, p2Hp) ? SUDDEN_DEATH_TURN_MS : TURN_MS;
}

export function isSuddenDeathPlayers(
  players: Partial<Record<PlayerId, { hp: number; eliminated?: boolean }>>,
  playerOrder: readonly PlayerId[],
): boolean {
  const alive = playerOrder.filter((playerId) => players[playerId] && !players[playerId]!.eliminated);
  // Todos los jugadores vivos deben estar en el umbral: 2 en 1v1, 3 en Royale, etc.
  return (
    alive.length >= 2 &&
    alive.every((playerId) => (players[playerId]?.hp ?? 0) <= SUDDEN_DEATH_HP)
  );
}

export function isSuddenDeath(state: GameState): boolean {
  return isSuddenDeathPlayers(state.players, state.playerOrder);
}

export function turnDurationForState(state: GameState): number {
  return isSuddenDeath(state) ? SUDDEN_DEATH_TURN_MS : TURN_MS;
}

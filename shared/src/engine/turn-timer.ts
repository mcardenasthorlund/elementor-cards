import type { GameState } from '../models/game-state.model';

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

export function isSuddenDeath(state: GameState): boolean {
  const alive = state.playerOrder.filter((playerId) => !state.players[playerId]?.eliminated);
  return (
    alive.length === 2 &&
    alive.every((playerId) => (state.players[playerId]?.hp ?? 0) <= SUDDEN_DEATH_HP)
  );
}

export function turnDurationForState(state: GameState): number {
  return isSuddenDeath(state) ? SUDDEN_DEATH_TURN_MS : TURN_MS;
}

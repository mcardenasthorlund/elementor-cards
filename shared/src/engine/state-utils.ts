import type { CardInstance } from '../models/card.model';
import type { GameEvent, GameState, LogKind, PlayerId, PlayerState } from '../models/game-state.model';

export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function opponentOf(playerId: PlayerId): PlayerId {
  return playerId === 'P1' ? 'P2' : 'P1';
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameError(message);
}

export function findCardInField(player: PlayerState, instanceId: string): CardInstance | undefined {
  return player.field.find((card) => card.instanceId === instanceId);
}

export function findCardInHand(player: PlayerState, instanceId: string): CardInstance | undefined {
  return player.hand.find((card) => card.instanceId === instanceId);
}

export function findCardAnywhere(player: PlayerState, instanceId: string): CardInstance | undefined {
  return (
    player.field.find((card) => card.instanceId === instanceId) ??
    player.hand.find((card) => card.instanceId === instanceId) ??
    player.activeDeck.find((card) => card.instanceId === instanceId) ??
    player.usedDeck.find((card) => card.instanceId === instanceId)
  );
}

export function appendLog(
  state: GameState,
  kind: LogKind,
  text: string,
  extra: Omit<Partial<GameEventLog>, 'kind' | 'text'> = {},
): void {
  state.log.push({
    id: `log-${state.nextLogId}`,
    round: state.round,
    kind,
    text,
    ...extra,
  });
  state.nextLogId += 1;
}

interface GameEventLog {
  kind: LogKind;
  text: string;
  playerId?: PlayerId;
  cardName?: string;
  value?: number;
}

/**
 * Comprueba fin de partida. Devuelve true si la partida ha terminado.
 * Se puede llamar tras cualquier cambio de vida.
 */
export function applyGameOverIfNeeded(state: GameState, events: GameEvent[]): boolean {
  const p1Dead = state.players.P1.hp <= 0;
  const p2Dead = state.players.P2.hp <= 0;
  if (!p1Dead && !p2Dead) return false;

  const winner: PlayerId | 'draw' = p1Dead && p2Dead ? 'draw' : p1Dead ? 'P2' : 'P1';
  state.phase = 'GAME_OVER';
  state.winner = winner;
  state.pendingAttack = null;
  state.currentAttacker = null;
  state.initiativeWinner = null;

  const text = winner === 'draw' ? 'La partida termina en empate.' : `La partida termina. Gana ${state.players[winner].name}.`;
  appendLog(state, 'game', text);
  events.push({ type: 'gameover', winner });
  return true;
}

import type { CardInstance } from '../models/card.model';
import type {
  GameEvent,
  GameState,
  PlayerId,
  PlayerState,
} from '../models/game-state.model';
import { activateArenaModifierIfNeeded } from './arena-modifier';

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

export interface PlayerCardRef {
  playerId: PlayerId;
  player: PlayerState;
  card: CardInstance;
}

/** Jugadores presentes, en orden de turno. */
export function playerIds(state: GameState): PlayerId[] {
  return state.playerOrder;
}

/** Jugadores que siguen vivos. */
export function alivePlayerIds(state: GameState): PlayerId[] {
  return state.playerOrder.filter((playerId) => !state.players[playerId]?.eliminated);
}

/** Siguiente jugador vivo después de `current`, en orden circular. */
export function nextAlivePlayerId(state: GameState, current: PlayerId): PlayerId | null {
  const order = state.playerOrder;
  const start = order.indexOf(current);
  if (start < 0) return null;
  for (let offset = 1; offset <= order.length; offset += 1) {
    const candidate = order[(start + offset) % order.length];
    if (candidate && !state.players[candidate]?.eliminated) return candidate;
  }
  return null;
}

/** Busca una carta de campo y devuelve también a su dueño. */
export function findCardOwner(state: GameState, instanceId: string): PlayerCardRef | null {
  for (const playerId of state.playerOrder) {
    const player = state.players[playerId];
    if (!player) continue;
    const card = player.field.find((candidate) => candidate.instanceId === instanceId);
    if (card) return { playerId, player, card };
  }
  return null;
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new GameError(message);
}

export function findCardInField(player: PlayerState, instanceId: string): CardInstance | undefined {
  return player.field.find((card) => card.instanceId === instanceId);
}

export function findCardInDeck(player: PlayerState, instanceId: string): CardInstance | undefined {
  return player.deck.find((card) => card.instanceId === instanceId);
}

export function findCardAnywhere(
  player: PlayerState,
  instanceId: string,
): CardInstance | undefined {
  return findCardInField(player, instanceId) ?? findCardInDeck(player, instanceId);
}

/**
 * Comprueba fin de partida. Devuelve true si la partida ha terminado.
 * Se puede llamar tras cualquier cambio de vida.
 */
export function applyGameOverIfNeeded(state: GameState, events: GameEvent[]): boolean {
  const survivors = state.playerOrder.filter((playerId) => {
    const player = state.players[playerId];
    return Boolean(player) && !player.eliminated && player.hp > 0;
  }).length;

  for (const playerId of state.playerOrder) {
    const player = state.players[playerId];
    if (!player || player.eliminated || player.hp > 0) continue;
    player.eliminated = true;
    player.placement = survivors + 1;
    events.push({ type: 'elimination', playerId });
  }

  const alive = alivePlayerIds(state);
  if (alive.length > 1) {
    activateArenaModifierIfNeeded(state, events);
    return false;
  }

  state.phase = 'GAME_OVER';
  state.winner = alive.length === 1 ? alive[0]! : 'draw';
  if (alive.length === 1) {
    state.players[alive[0]!]!.placement = 1;
  }
  state.pendingAttack = null;
  state.activePlayer = null;
  state.initiativeWinner = null;

  events.push({ type: 'gameover', winner: state.winner });
  return true;
}

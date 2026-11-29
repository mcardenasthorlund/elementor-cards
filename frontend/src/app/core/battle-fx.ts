import { getCardDefinition } from '@shared/data/cards.catalog';
import type { Element } from '@shared/models/card.model';
import type { GameEvent, GameState, PlayerId } from '@shared/models/game-state.model';

export type BattleFxKind = 'attack' | 'counter' | 'direct';

export type BattleFxOutcome =
  | 'hit'
  | 'miss'
  | 'blocked'
  | 'counter-hit'
  | 'counter-miss'
  | 'direct';

export interface BattleFx {
  id: number;
  kind: BattleFxKind;
  /** Carta desde la que sale el rayo. */
  sourceInstanceId: string;
  /** null = el objetivo es la vida del jugador. */
  targetInstanceId: string | null;
  targetPlayerId: PlayerId;
  sourceElement: Element;
  roll: number | null;
  outcome: BattleFxOutcome;
  /** Dano aplicado a la carta objetivo (despues de bloqueos). */
  damage: number;
  /** Dano bloqueado por la defensa. */
  blocked: number;
  /** Dano excedente que pasa al jugador. */
  overflow: number;
  /** Dano directo adicional (Furia, Ocaso). */
  direct: number;
}

interface FieldEntry {
  playerId: PlayerId;
  cardId: string;
  element: Element;
}

function findFieldCard(state: GameState, instanceId: string): FieldEntry | null {
  for (const playerId of ['P1', 'P2'] as const) {
    const card = state.players[playerId].field.find(
      (candidate) => candidate.instanceId === instanceId,
    );
    if (card) {
      return {
        playerId,
        cardId: card.cardId,
        element: getCardDefinition(card.cardId).element,
      };
    }
  }
  return null;
}

function opponentOf(playerId: PlayerId): PlayerId {
  return playerId === 'P1' ? 'P2' : 'P1';
}

function lastDice(events: GameEvent[]): number | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (event?.type === 'dice') return event.value;
  }
  return null;
}

/**
 * Construye la descripcion visual de un ataque, contraataque o dano directo.
 * Es una funcion pura: no toca el DOM ni el estado del motor.
 */
export function buildBattleFx(
  preState: GameState,
  events: GameEvent[],
  kind: BattleFxKind,
  id: number,
): BattleFx | null {
  const pending = preState.pendingAttack;
  if (!pending) return null;

  const attacker = findFieldCard(preState, pending.attackerInstanceId);
  if (!attacker) return null;

  const sourceInstanceId =
    kind === 'counter' ? (pending.targetInstanceId ?? pending.attackerInstanceId) : pending.attackerInstanceId;
  const targetInstanceId =
    kind === 'counter' ? pending.attackerInstanceId : pending.targetInstanceId;
  const source = findFieldCard(preState, sourceInstanceId) ?? attacker;
  const targetPlayerId =
    kind === 'counter' ? attacker.playerId : opponentOf(attacker.playerId);

  const roll = lastDice(events) ?? (kind === 'counter' ? pending.counterRoll : pending.roll);

  const playerDamageEvents = events.filter(
    (event): event is Extract<GameEvent, { type: 'damage' }> =>
      event.type === 'damage' && event.target === 'player' && event.playerId === targetPlayerId,
  );
  const playerDamage = playerDamageEvents.reduce((total, event) => total + event.amount, 0);

  if (kind === 'direct') {
    if (playerDamage <= 0) return null;
    return {
      id,
      kind,
      sourceInstanceId,
      targetInstanceId: null,
      targetPlayerId,
      sourceElement: source.element,
      roll: null,
      outcome: 'direct',
      damage: 0,
      blocked: 0,
      overflow: 0,
      direct: playerDamage,
    };
  }

  if (targetInstanceId) {
    const cardDamage = events.find(
      (event): event is Extract<GameEvent, { type: 'damage' }> =>
        event.type === 'damage' &&
        event.target === 'card' &&
        event.instanceId === targetInstanceId,
    );

    if (!cardDamage) {
      if (kind === 'counter') {
        return {
          id,
          kind,
          sourceInstanceId,
          targetInstanceId,
          targetPlayerId,
          sourceElement: source.element,
          roll,
          outcome: 'counter-miss',
          damage: 0,
          blocked: 0,
          overflow: 0,
          direct: 0,
        };
      }
      return null;
    }

    const overflow = cardDamage.overflow;
    const direct = Math.max(0, playerDamage - overflow);
    let outcome: BattleFxOutcome;
    if (kind === 'counter') {
      outcome = 'counter-hit';
    } else if (cardDamage.blocked > 0 && cardDamage.amount === 0) {
      outcome = 'blocked';
    } else if (roll === 1 || (cardDamage.amount === 0 && cardDamage.blocked === 0)) {
      outcome = 'miss';
    } else {
      outcome = 'hit';
    }

    return {
      id,
      kind,
      sourceInstanceId,
      targetInstanceId,
      targetPlayerId,
      sourceElement: source.element,
      roll,
      outcome,
      damage: cardDamage.amount,
      blocked: cardDamage.blocked,
      overflow,
      direct,
    };
  }

  // Ataque directo a la vida del jugador.
  const directDamage = playerDamageEvents[0];
  if (!directDamage) return null;

  return {
    id,
    kind,
    sourceInstanceId,
    targetInstanceId: null,
    targetPlayerId,
    sourceElement: source.element,
    roll,
    outcome: roll === 1 || directDamage.amount === 0 ? 'miss' : 'hit',
    damage: directDamage.amount,
    blocked: 0,
    overflow: 0,
    direct: 0,
  };
}

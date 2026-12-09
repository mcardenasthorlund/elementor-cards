import type { Element } from '../models/card.model';
import type { GameEvent, GameState, PlayerId } from '../models/game-state.model';

export type BattleFxKind = 'attack' | 'counter';

export type BattleFxOutcome = 'hit' | 'miss' | 'blocked' | 'counter-hit' | 'counter-miss';

export interface BattleFxExtraTarget {
  targetInstanceId: string;
  targetPlayerId: PlayerId;
  damage: number;
  blocked: number;
  /** Carta desde la que sale este rayo. Si falta, usa la fuente principal. */
  sourceInstanceId?: string;
  /** Retardo del rayo en ms. Si falta, se escalona como antes. */
  delayMs?: number;
}

export interface BattleFx {
  id: number;
  kind: BattleFxKind;
  /** Carta desde la que sale el rayo. */
  sourceInstanceId: string;
  /** Carta objetivo del rayo. */
  targetInstanceId: string;
  targetPlayerId: PlayerId;
  sourceElement: Element;
  roll: number | null;
  outcome: BattleFxOutcome;
  /** Daño aplicado a la carta objetivo (después de bloqueos). */
  damage: number;
  /** Daño bloqueado por la defensa. */
  blocked: number;
  /** Impactos adicionales de un ataque repartido. */
  extraTargets: BattleFxExtraTarget[];
}

interface FieldEntry {
  playerId: PlayerId;
  element: Element;
}

function findFieldCard(state: GameState, instanceId: string): FieldEntry | null {
  for (const playerId of state.playerOrder) {
    const card = state.players[playerId]?.field.find(
      (candidate) => candidate.instanceId === instanceId,
    );
    if (card) {
      return { playerId, element: card.definition.element };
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

/** Tiempo entre saltos de una cadena eléctrica. */
const CHAIN_STEP_MS = 140;

/**
 * Convierte los impactos de una cadena en un recorrido visual:
 * - Esquina: atacada -> anexa -> siguiente.
 * - Centro: atacada -> cada uno de los lados.
 */
function applyChainPath(
  preState: GameState,
  defenderId: PlayerId,
  primaryTargetId: string,
  extras: BattleFxExtraTarget[],
): void {
  if (extras.length === 0) return;

  const field = preState.players[defenderId].field;
  const primaryIndex = field.findIndex((card) => card.instanceId === primaryTargetId);
  if (primaryIndex < 0) return;

  const ordered: BattleFxExtraTarget[] = [];

  if (primaryIndex === 1 && field.length >= 3) {
    // Desde el centro los dos rayos nacen en la carta atacada.
    for (const extra of extras) {
      extra.sourceInstanceId = primaryTargetId;
      extra.delayMs = CHAIN_STEP_MS;
      ordered.push(extra);
    }
  } else {
    // Desde una esquina, la cadena salta hacia el centro y sigue hasta el otro extremo.
    const byTarget = new Map(extras.map((extra) => [extra.targetInstanceId, extra]));
    const direction = primaryIndex === 0 ? 1 : -1;
    let source = primaryTargetId;
    let step = 0;

    for (let offset = 1; offset < field.length; offset += 1) {
      const index = primaryIndex + direction * offset;
      if (index < 0 || index >= field.length) break;
      const card = field[index];
      if (!card) continue;
      const extra = byTarget.get(card.instanceId);
      if (!extra) continue;

      step += 1;
      extra.sourceInstanceId = source;
      extra.delayMs = CHAIN_STEP_MS * step;
      source = extra.targetInstanceId;
      ordered.push(extra);
      byTarget.delete(card.instanceId);
    }
  }

  // Cualquier extra que no encaje en el recorrido conserva la fuente principal.
  for (const extra of extras) {
    if (!ordered.includes(extra)) ordered.push(extra);
  }
  extras.splice(0, extras.length, ...ordered);
}

/**
 * Construye la descripción visual de un ataque o contraataque.
 * Es una función pura: no toca el DOM ni el estado del motor.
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
    kind === 'counter' ? pending.targetInstanceId : pending.attackerInstanceId;
  const targetInstanceId =
    kind === 'counter' ? pending.attackerInstanceId : pending.targetInstanceId;
  const source = findFieldCard(preState, sourceInstanceId) ?? attacker;
  const targetPlayerId =
    kind === 'counter'
      ? attacker.playerId
      : (pending.targetPlayerId ?? opponentOf(attacker.playerId));

  const roll = lastDice(events) ?? (kind === 'counter' ? pending.counterRoll : pending.roll);

  const cardDamage = events.find(
    (event): event is Extract<GameEvent, { type: 'damage' }> =>
      event.type === 'damage' && event.target === 'card' && event.instanceId === targetInstanceId,
  );

  const extraTargets: BattleFxExtraTarget[] = events
    .filter(
      (event): event is Extract<GameEvent, { type: 'damage' }> =>
        event.type === 'damage' &&
        event.target === 'card' &&
        event.instanceId !== targetInstanceId,
    )
    .map((event) => ({
      targetInstanceId: event.instanceId,
      targetPlayerId: event.playerId,
      damage: event.amount,
      blocked: event.blocked,
    }));

  if (kind === 'attack' && pending.chain) {
    applyChainPath(preState, targetPlayerId, targetInstanceId, extraTargets);
  }

  if (!cardDamage) {
    return {
      id,
      kind,
      sourceInstanceId,
      targetInstanceId,
      targetPlayerId,
      sourceElement: source.element,
      roll,
      outcome: kind === 'counter' ? 'counter-miss' : 'miss',
      damage: 0,
      blocked: 0,
      extraTargets,
    };
  }

  let outcome: BattleFxOutcome;
  if (kind === 'counter') {
    outcome = 'counter-hit';
  } else if (cardDamage.blocked > 0 && cardDamage.amount === 0) {
    outcome = 'blocked';
  } else if (cardDamage.amount === 0 && cardDamage.blocked === 0) {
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
    extraTargets,
  };
}

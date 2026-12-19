import type { CardAbility, CardInstance } from '../models/card.model';
import type { FusionElement } from '../data/card-factory';
import type { GameState, PlayerId } from '../models/game-state.model';
import {
  damageForCard,
  effectiveAtk,
  effectiveCa,
  effectsOf,
  isAlive,
} from '../engine/abilities';
import type { PlayerState } from '../models/game-state.model';
import type { TurnAction } from './legal-actions';
import type { BotDifficulty } from './types';

export const CARD_WEIGHT = 5;
export const KILL_BONUS = 18;
export const AVERAGE_CARD_VALUE = 23;
/** Valor base de una carta fusionada (11 VID, ATQ alto, CA, ataque dividido). */
export const FUSED_CARD_BASE_VALUE = 27.5;
/**
 * Bonus por la pasiva fija de cada fusión. La base común ya incluye VID, ATQ,
 * CA y ataque dividido; esto mide lo que aporta cada efecto especial.
 */
export const FUSION_ELEMENT_VALUE: Record<FusionElement, number> = {
  fuego: 3,
  gravedad: 3.5,
  hielo: 2.5,
  viento: 2,
  rayo: 3,
  agua: 2.5,
  oscuridad: 3,
  luz: 4,
  tierra: 4,
};
export const FUSION_TURN_COST = 4;

const ALLY_HP_PENALTY = 0.8;

/** Valor aproximado de una pasiva heredada por la carta fusionada. */
function passiveValue(passive: CardAbility | null | undefined): number {
  if (!passive) return 0;
  let value = 0;
  for (const effect of passive.effects) {
    switch (effect.type) {
      case 'damageReduction':
        value += effect.amount * 2;
        break;
      case 'lifesteal':
      case 'regen':
        value += effect.amount * 1.5;
        break;
      case 'bonusCounterDamage':
      case 'bonusCounterIfSurvived':
        value += effect.amount * 0.8;
        break;
      case 'bonusDamageIfRoll':
        value += effect.amount * 0.6;
        break;
      case 'bonusDamageVsElement':
      case 'bonusDamageIfLowHp':
        value += effect.amount * 0.5;
        break;
      case 'minRollVsElement':
      case 'modifyNextRoll':
        value += 0.6;
        break;
      default:
        break;
    }
  }
  return value;
}

export function fusionResultValue(
  element: FusionElement,
  inheritedPassive: CardAbility | null | undefined,
): number {
  return (
    FUSED_CARD_BASE_VALUE +
    (FUSION_ELEMENT_VALUE[element] ?? 0) +
    passiveValue(inheritedPassive)
  );
}

function opponentsOf(state: GameState, playerId: PlayerId): PlayerState[] {
  return state.playerOrder
    .filter((id) => id !== playerId)
    .map((id) => state.players[id])
    .filter((player): player is PlayerState => Boolean(player) && !player.eliminated);
}

function findOpponentCard(
  state: GameState,
  actorId: PlayerId,
  instanceId: string,
): CardInstance | undefined {
  for (const playerId of state.playerOrder) {
    if (playerId === actorId) continue;
    const card = state.players[playerId]?.field.find(
      (candidate) => candidate.instanceId === instanceId,
    );
    if (card) return card;
  }
  return undefined;
}

function reductionOf(card: CardInstance): number {
  return effectsOf(card, 'damageReduction').reduce(
    (total, effect) =>
      total + (effect.type === 'damageReduction' ? effect.amount : 0),
    0,
  );
}

export function cardValue(card: CardInstance): number {
  if (!isAlive(card)) return 0;

  const hpRatio = Math.max(0, Math.min(1, card.currentHp / card.maxHp));
  let value = hpRatio * (8 + card.maxHp * 0.4);
  value += effectiveAtk(card) * 1.6;
  value += effectiveCa(card) * 0.8;

  if (card.definition.splitAttack) value += 4;
  if (card.definition.active) {
    value += card.cooldownRemaining === 0 ? 2 : 0.6;
  }
  if (effectsOf(card, 'damageReduction').length > 0) value += 2;
  if (effectsOf(card, 'lifesteal').length > 0) value += 1.5;
  if (effectsOf(card, 'regen').length > 0) value += 1.5;
  if (effectsOf(card, 'bonusCounterDamage').length > 0) value += 0.8;
  if (effectsOf(card, 'bonusCounterIfSurvived').length > 0) value += 0.8;
  if (card.definition.tier === 2) value += 2;
  if (card.actedThisTurn) value -= 1.2;

  return Math.max(0.5, value);
}

function sumMaterial(field: readonly CardInstance[]): number {
  return field.reduce((total, card) => total + cardValue(card), 0);
}

function readyCount(field: readonly CardInstance[]): number {
  return field.filter(
    (card) => isAlive(card) && !card.actedThisTurn,
  ).length;
}

export function terminalValue(state: GameState, botId: PlayerId): number {
  if (state.winner === 'draw') return 0;
  return state.winner === botId ? 1_000_000 : -1_000_000;
}

/**
 * Valoración estática desde el punto de vista del bot. Solo usa información
 * pública: campos, vida, turno y habilidades visibles. Nunca lee los mazos.
 */
export function evaluateState(state: GameState, botId: PlayerId): number {
  if (state.phase === 'GAME_OVER') return terminalValue(state, botId);

  const own = state.players[botId];
  const opponents = opponentsOf(state, botId);
  const count = Math.max(1, opponents.length);
  const opponentHp = opponents.reduce((total, rival) => total + rival.hp, 0);
  const opponentMaterial = opponents.reduce(
    (total, rival) => total + sumMaterial(rival.field),
    0,
  );
  const opponentTempo = opponents.reduce(
    (total, rival) => total + readyCount(rival.field),
    0,
  );
  const ownMaterial = sumMaterial(own.field);

  const hpScore = (own.hp * count - opponentHp) * 100;
  const material = ownMaterial * count - opponentMaterial;
  const tempo = readyCount(own.field) * count - opponentTempo;
  const turnBonus =
    state.activePlayer === botId ? 2 : state.activePlayer ? -2 : 0;

  return hpScore + material * CARD_WEIGHT + tempo * 2 + turnBonus;
}

export function approxDamage(
  attacker: CardInstance,
  target: CardInstance,
  roll: number,
): number {
  let damage = damageForCard(attacker, roll);

  for (const effect of effectsOf(attacker, 'bonusDamageVsElement')) {
    if (
      effect.type === 'bonusDamageVsElement' &&
      effect.element === target.definition.element
    ) {
      damage += effect.amount;
    }
  }
  for (const effect of effectsOf(attacker, 'bonusDamageIfRoll')) {
    if (effect.type === 'bonusDamageIfRoll' && effect.rolls.includes(roll)) {
      damage += effect.amount;
    }
  }
  if (attacker.currentHp <= Math.floor(attacker.maxHp / 2)) {
    for (const effect of effectsOf(attacker, 'bonusDamageIfLowHp')) {
      if (effect.type === 'bonusDamageIfLowHp') damage += effect.amount;
    }
  }

  return Math.max(0, damage);
}

function counterDamage(defender: CardInstance, attacker: CardInstance): number {
  let damage = effectiveCa(defender);
  for (const effect of effectsOf(defender, 'bonusCounterIfSurvived')) {
    if (effect.type === 'bonusCounterIfSurvived') damage += effect.amount;
  }
  for (const effect of effectsOf(defender, 'bonusCounterDamage')) {
    if (effect.type === 'bonusCounterDamage') damage += effect.amount;
  }
  for (const effect of effectsOf(attacker, 'damageReduction')) {
    if (effect.type === 'damageReduction') damage -= effect.amount;
  }
  return Math.max(0, damage);
}

function findCard(
  state: GameState,
  playerId: PlayerId,
  instanceId: string,
): CardInstance | undefined {
  return state.players[playerId].field.find(
    (card) => card.instanceId === instanceId,
  );
}

function scoreAttackAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'attack' }>,
  actorId: PlayerId,
  difficulty: BotDifficulty,
): number {
  const attacker = findCard(state, actorId, action.attackerId);
  if (!attacker || !isAlive(attacker)) return -1000;

  const targets = action.targetIds
    .map((instanceId) => findOpponentCard(state, actorId, instanceId))
    .filter((card): card is CardInstance => Boolean(card && isAlive(card)));
  if (targets.length === 0) return -1000;

  let total = 0;
  for (let roll = 1; roll <= 6; roll += 1) {
    if (targets.length === 2) {
      const primary = targets[0]!;
      const secondary = targets[1]!;
      const totalDamage = approxDamage(attacker, primary, roll);
      const first = Math.max(0, Math.ceil(totalDamage / 2) - reductionOf(primary));
      const second = Math.max(0, Math.floor(totalDamage / 2) - reductionOf(secondary));

      let score = first + second;
      if (first >= primary.currentHp) score += KILL_BONUS;
      if (second >= secondary.currentHp) score += KILL_BONUS;
      total += score;
      continue;
    }

    const target = targets[0]!;
    const effective = Math.max(
      0,
      approxDamage(attacker, target, roll) - reductionOf(target),
    );
    let score = effective * 1.1;

    if (effective >= target.currentHp) {
      score += KILL_BONUS;
    } else if (difficulty !== 'easy') {
      const counter = counterDamage(target, attacker) * 0.5;
      score -= counter;
      if (counter >= attacker.currentHp) score -= KILL_BONUS * 0.7;
    }

    total += score;
  }

  return total / 6;
}

function targetCardForAbility(
  state: GameState,
  actorId: PlayerId,
  action: Extract<TurnAction, { type: 'activateAbility' }>,
): CardInstance | undefined {
  if (action.target.kind === 'self') {
    return findCard(state, actorId, action.instanceId);
  }
  return (
    findCard(state, actorId, action.target.instanceId) ??
    findOpponentCard(state, actorId, action.target.instanceId)
  );
}

function scoreAbilityAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'activateAbility' }>,
  actorId: PlayerId,
): number {
  const card = findCard(state, actorId, action.instanceId);
  const ability = card?.definition.active;
  if (!card || !ability) return -1000;

  let score = 0;

  for (const effect of ability.effects) {
    switch (effect.type) {
      case 'heal': {
        const target =
          effect.target === 'self'
            ? card
            : targetCardForAbility(state, actorId, action);
        if (target && target.currentHp < target.maxHp) {
          score += Math.min(effect.amount, target.maxHp - target.currentHp) * 2;
        }
        break;
      }
      case 'modifyAtk': {
        if (effect.target === 'self') {
          score += effect.amount * 1.5;
        } else {
          const victim =
            action.target.kind === 'card'
              ? findOpponentCard(state, actorId, action.target.instanceId)
              : undefined;
          if (victim) score -= effect.amount * 1.5;
        }
        break;
      }
      case 'directCardDamage': {
        const victim =
          action.target.kind === 'card'
            ? findOpponentCard(state, actorId, action.target.instanceId)
            : undefined;
        if (victim) {
          score += effect.amount;
          if (effect.amount >= victim.currentHp) score += KILL_BONUS;
        }
        break;
      }
      default:
        break;
    }
  }

  return score;
}

function scoreSwapAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'swap' }>,
  actorId: PlayerId,
): number {
  const cards = action.instanceIds
    .map((instanceId) => findCard(state, actorId, instanceId))
    .filter((card): card is CardInstance => Boolean(card && isAlive(card)));
  if (cards.length === 0) return -1000;

  const lostHp = cards.reduce(
    (total, card) => total + Math.max(0, card.maxHp - card.currentHp),
    0,
  );
  const outgoing = cards.reduce((total, card) => total + cardValue(card), 0);
  const materialDelta = cards.length * AVERAGE_CARD_VALUE - outgoing;

  return materialDelta * 0.5 - lostHp * 1.4 - 4;
}

function fusionResultFor(
  first: CardInstance,
  second: CardInstance,
): number {
  const element = first.definition.element;
  if (
    element !== 'fuego' &&
    element !== 'gravedad' &&
    element !== 'hielo' &&
    element !== 'viento' &&
    element !== 'rayo' &&
    element !== 'agua' &&
    element !== 'oscuridad' &&
    element !== 'luz' &&
    element !== 'tierra'
  ) {
    return 0;
  }
  return fusionResultValue(element, first.definition.passive);
}

function scoreFusionAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'fuse' }>,
  actorId: PlayerId,
): number {
  const [firstId, secondId] = action.instanceIds;
  const first = findCard(state, actorId, firstId);
  const second = findCard(state, actorId, secondId);
  if (!first || !second) return -1000;
  return (
    fusionResultFor(first, second) +
    AVERAGE_CARD_VALUE -
    cardValue(first) -
    cardValue(second) -
    FUSION_TURN_COST
  );
}

/** Puntuación heurística de una acción, en unidades de "daño/valor". */
export function scoreTurnAction(
  state: GameState,
  action: TurnAction,
  actorId: PlayerId,
  difficulty: BotDifficulty,
): number {
  switch (action.type) {
    case 'attack':
      return scoreAttackAction(state, action, actorId, difficulty);
    case 'activateAbility':
      return scoreAbilityAction(state, action, actorId);
    case 'swap':
      return scoreSwapAction(state, action, actorId);
    case 'fuse':
      return scoreFusionAction(state, action, actorId);
    default:
      return -1000;
  }
}

function hiddenMaterialDelta(
  state: GameState,
  action: TurnAction,
  actorId: PlayerId,
): number {
  if (action.type === 'swap') {
    const cards = action.instanceIds
      .map((instanceId) => findCard(state, actorId, instanceId))
      .filter((card): card is CardInstance => Boolean(card && isAlive(card)));
    const outgoing = cards.reduce((total, card) => total + cardValue(card), 0);
    const lostHp = cards.reduce(
      (total, card) => total + Math.max(0, card.maxHp - card.currentHp),
      0,
    );
    return cards.length * AVERAGE_CARD_VALUE - outgoing - lostHp * ALLY_HP_PENALTY;
  }

  if (action.type === 'fuse') {
    const [firstId, secondId] = action.instanceIds;
    const first = findCard(state, actorId, firstId);
    const second = findCard(state, actorId, secondId);
    if (!first || !second) return 0;
    return fusionResultFor(first, second) + AVERAGE_CARD_VALUE - cardValue(first) - cardValue(second);
  }

  return 0;
}

/**
 * Valor estimado de una acción que roba cartas del mazo (cambio o fusión).
 * No simula el robo real: usa la distribución conocida de generación para no
 * filtrar información oculta.
 */
export function hiddenActionValue(
  state: GameState,
  action: TurnAction,
  actorId: PlayerId,
  botId: PlayerId,
): number {
  const materialDelta = hiddenMaterialDelta(state, action, actorId);
  const sign = actorId === botId ? 1 : -1;
  const tempo = actorId === botId ? -4 : 4;

  return (
    evaluateState(state, botId) +
    sign * materialDelta * CARD_WEIGHT +
    tempo
  );
}

import type { CardInstance } from '../models/card.model';
import type {
  AbilityTarget,
  GameState,
  PlayerId,
  PlayerState,
} from '../models/game-state.model';
import {
  getActiveAbility,
  isAlive,
} from '../engine/abilities';
import { isFusionBase } from '../data/card-factory';

function opponentsOf(state: GameState, playerId: PlayerId): PlayerState[] {
  return state.playerOrder
    .filter((id) => id !== playerId)
    .map((id) => state.players[id])
    .filter((player): player is PlayerState => Boolean(player) && !player.eliminated);
}

export type TurnAction =
  | { type: 'attack'; attackerId: string; targetIds: string[] }
  | { type: 'swap'; instanceIds: string[] }
  | { type: 'fuse'; instanceIds: [string, string] }
  | { type: 'activateAbility'; instanceId: string; target: AbilityTarget };

function combinations<T>(items: readonly T[], min: number, max: number): T[][] {
  const result: T[][] = [];
  const walk = (start: number, current: T[]): void => {
    if (current.length >= min) result.push([...current]);
    if (current.length === max) return;
    for (let index = start; index < items.length; index += 1) {
      current.push(items[index]!);
      walk(index + 1, current);
      current.pop();
    }
  };
  walk(0, []);
  return result;
}

export function attackActions(state: GameState, playerId: PlayerId): TurnAction[] {
  const player = state.players[playerId];
  const attackers = player.field.filter(
    (card) =>
      isAlive(card) &&
      !card.actedThisTurn &&
      state.turnNumber >= card.exhaustedUntilTurn,
  );
  const targetGroups = opponentsOf(state, playerId)
    .map((opponent) => opponent.field.filter(isAlive))
    .filter((cards) => cards.length > 0);
  const targets = targetGroups.flat();
  if (targets.length === 0) return [];

  const result: TurnAction[] = [];
  for (const attacker of attackers) {
    for (const target of targets) {
      result.push({
        type: 'attack',
        attackerId: attacker.instanceId,
        targetIds: [target.instanceId],
      });
    }
  }

  for (const attacker of attackers) {
    if (!attacker.definition.splitAttack) continue;
    // El motor exige que los dos objetivos del ataque repartido pertenezcan
    // al mismo defensor.
    for (const group of targetGroups) {
      for (let first = 0; first < group.length; first += 1) {
        for (let second = first + 1; second < group.length; second += 1) {
          result.push({
            type: 'attack',
            attackerId: attacker.instanceId,
            targetIds: [group[first]!.instanceId, group[second]!.instanceId],
          });
        }
      }
    }
  }

  return result;
}

export function swapActions(state: GameState, playerId: PlayerId): TurnAction[] {
  const player = state.players[playerId];
  const alive = player.field.filter(isAlive);
  if (alive.length === 0) return [];
  return combinations(alive, 1, Math.min(3, alive.length)).map((cards) => ({
    type: 'swap',
    instanceIds: cards.map((card) => card.instanceId),
  }));
}

export function fusionActions(state: GameState, playerId: PlayerId): TurnAction[] {
  const player = state.players[playerId];
  const fusionable = player.field.filter(
    (card) => isAlive(card) && isFusionBase(card),
  );
  const result: TurnAction[] = [];
  for (let first = 0; first < fusionable.length; first += 1) {
    for (let second = first + 1; second < fusionable.length; second += 1) {
      const a = fusionable[first]!;
      const b = fusionable[second]!;
      if (a.definition.element !== b.definition.element) continue;
      result.push({
        type: 'fuse',
        instanceIds: [a.instanceId, b.instanceId],
      });
      // El orden decide qué pasiva se hereda cuando las cartas son distintas.
      if (JSON.stringify(a.definition.passive) !== JSON.stringify(b.definition.passive)) {
        result.push({
          type: 'fuse',
          instanceIds: [b.instanceId, a.instanceId],
        });
      }
    }
  }
  return result;
}

function abilityTargetSatisfies(
  effect: NonNullable<CardInstance['definition']['active']>['effects'][number],
  target: AbilityTarget,
  selfCard: CardInstance,
  ownField: CardInstance[],
  enemyField: CardInstance[],
): { valid: boolean; meaningful: boolean } {
  const targetCard =
    target.kind === 'self'
      ? selfCard
      : [...ownField, ...enemyField].find(
          (card) => card.instanceId === target.instanceId,
        );

  if (!targetCard) return { valid: false, meaningful: false };

  switch (effect.type) {
    case 'heal': {
      if (effect.target === 'self') {
        return {
          valid: target.kind === 'self',
          meaningful: targetCard.currentHp < targetCard.maxHp && effect.amount > 0,
        };
      }
      const isOwn = ownField.some(
        (card) => card.instanceId === targetCard.instanceId,
      );
      return {
        valid: isOwn,
        meaningful: targetCard.currentHp < targetCard.maxHp && effect.amount > 0,
      };
    }
    case 'modifyAtk': {
      if (effect.target === 'self') {
        return { valid: target.kind === 'self', meaningful: effect.amount !== 0 };
      }
      const isEnemy = enemyField.some(
        (card) => card.instanceId === targetCard.instanceId,
      );
      return { valid: isEnemy, meaningful: effect.amount !== 0 };
    }
    case 'directCardDamage': {
      const isEnemy = enemyField.some(
        (card) => card.instanceId === targetCard.instanceId,
      );
      return { valid: isEnemy, meaningful: effect.amount > 0 };
    }
    case 'skipOpponentTurn':
      return { valid: target.kind === 'self', meaningful: true };
    default:
      return { valid: true, meaningful: false };
  }
}

export function abilityActions(state: GameState, playerId: PlayerId): TurnAction[] {
  const player = state.players[playerId];
  if (player.activeUsedThisTurn) return [];

  const enemyField = opponentsOf(state, playerId).flatMap((opponent) => opponent.field);
  const result: TurnAction[] = [];
  const seen = new Set<string>();

  for (const card of player.field) {
    if (!isAlive(card)) continue;
    const ability = getActiveAbility(card);
    if (!ability) continue;

    const candidates: AbilityTarget[] = [{ kind: 'self' }];
    for (const ally of player.field) {
      if (isAlive(ally)) {
        candidates.push({ kind: 'card', instanceId: ally.instanceId });
      }
    }
    for (const victim of enemyField) {
      if (isAlive(victim)) {
        candidates.push({ kind: 'card', instanceId: victim.instanceId });
      }
    }

    for (const target of candidates) {
      let valid = true;
      let meaningful = false;
      for (const effect of ability.effects) {
        const check = abilityTargetSatisfies(
          effect,
          target,
          card,
          player.field,
          enemyField,
        );
        if (!check.valid) {
          valid = false;
          break;
        }
        if (check.meaningful) meaningful = true;
      }
      if (!valid || !meaningful) continue;

      const key = `${card.instanceId}:${target.kind}:${
        target.kind === 'card' ? target.instanceId : 'self'
      }`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({
        type: 'activateAbility',
        instanceId: card.instanceId,
        target,
      });
    }
  }

  return result;
}

export function enumerateTurnActions(
  state: GameState,
  playerId: PlayerId,
): TurnAction[] {
  if (state.phase !== 'PLAY' || state.pendingAttack) return [];
  if (state.activePlayer !== playerId) return [];

  return [
    ...attackActions(state, playerId),
    ...abilityActions(state, playerId),
    ...fusionActions(state, playerId),
    ...swapActions(state, playerId),
  ];
}

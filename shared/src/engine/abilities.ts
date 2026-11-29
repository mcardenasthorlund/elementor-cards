import type {
  AbilityEffect,
  CardAbility,
  CardDefinition,
  CardInstance,
} from '../models/card.model';
import { MAX_PLAYER_HP, type PlayerState } from '../models/game-state.model';
import { caForAtk, damageForAtk } from './damage';

export { caForAtk, damageForAtk, damageTableForAtk } from './damage';

export function definitionOf(card: CardInstance): CardDefinition {
  return card.definition;
}

export function isAlive(card: CardInstance): boolean {
  return card.currentHp > 0;
}

export function effectiveAtk(card: CardInstance): number {
  return Math.max(0, card.definition.atk + card.atkModifier);
}

export function effectiveCa(card: CardInstance): number {
  return caForAtk(effectiveAtk(card));
}

export function damageForCard(card: CardInstance, roll: number): number {
  if (card.atkModifier === 0) {
    return card.definition.damage[roll - 1] ?? 0;
  }
  return damageForAtk(effectiveAtk(card), roll);
}

export function passiveOf(card: CardInstance): CardAbility | null {
  return card.definition.passive;
}

export function activeAbilityOf(card: CardInstance): CardAbility | null {
  return card.definition.active;
}

export function effectsOf(card: CardInstance, type: AbilityEffect['type']): AbilityEffect[] {
  const passive = card.definition.passive;
  if (!passive) return [];
  return passive.effects.filter((effect) => effect.type === type);
}

export function hasEffect(card: CardInstance, type: AbilityEffect['type']): boolean {
  return effectsOf(card, type).length > 0;
}

export function isAbilityReady(card: CardInstance): boolean {
  return card.cooldownRemaining === 0;
}

export function markAbilityUsed(card: CardInstance): void {
  card.cooldownRemaining = card.definition.active?.cooldown ?? 0;
}

/** Habilidad activa de soporte, usable en el turno propio. */
export function getActiveAbility(card: CardInstance): CardAbility | null {
  const ability = card.definition.active;
  if (!ability) return null;
  if (ability.timing !== 'active' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;
  return ability;
}

/** Habilidad defensiva disponible para este ataque concreto. */
export function getDefenseAbility(card: CardInstance, attackRoll: number): CardAbility | null {
  const ability = card.definition.active;
  if (!ability) return null;
  if (ability.timing !== 'onDefend' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;

  const forcesReroll = ability.effects.filter(
    (effect): effect is Extract<AbilityEffect, { type: 'forceRerollIfRoll' }> =>
      effect.type === 'forceRerollIfRoll',
  );
  if (forcesReroll.length > 0) {
    return forcesReroll.some((effect) => effect.rolls.includes(attackRoll)) ? ability : null;
  }
  return ability;
}

export function healCard(card: CardInstance, amount: number): number {
  const before = card.currentHp;
  card.currentHp = Math.min(card.maxHp, card.currentHp + amount);
  return card.currentHp - before;
}

export function healPlayer(player: PlayerState, amount: number): number {
  const before = player.hp;
  player.hp = Math.min(MAX_PLAYER_HP, player.hp + amount);
  return player.hp - before;
}

/** Una carta con Manto no puede ser objetivo si tiene otra aliada viva. */
export function canBeTargeted(card: CardInstance, allies: CardInstance[]): boolean {
  if (!hasEffect(card, 'untargetableWhileAlly')) return true;
  return allies.every((ally) => ally.instanceId === card.instanceId || ally.currentHp <= 0);
}

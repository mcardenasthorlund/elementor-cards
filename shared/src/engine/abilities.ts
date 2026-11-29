import { getCardDefinition } from '../data/cards.catalog';
import type { AbilityEffect, CardAbility, CardDefinition, CardInstance } from '../models/card.model';
import type { PlayerState } from '../models/game-state.model';

const DAMAGE_PERCENTAGES = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

export function definitionOf(card: CardInstance): CardDefinition {
  return getCardDefinition(card.cardId);
}

export function isAlive(card: CardInstance): boolean {
  return card.currentHp > 0;
}

/**
 * Daño canonico para un ATQ y un d6.
 *
 * Se valida contra las 20 tablas del reglamento. Permite resolver
 * modificadores de ATQ (Escarcha, Centella, Sol) sin inventar tablas nuevas.
 */
export function damageForAtk(atk: number, roll: number): number {
  if (roll < 1 || roll > 6) return 0;
  const percentage = DAMAGE_PERCENTAGES[roll - 1] ?? 0;
  if (percentage === 0) return 0;
  if (atk <= 0) return 0;
  return Math.max(1, Math.round(atk * percentage));
}

export function effectiveAtk(card: CardInstance): number {
  return Math.max(0, definitionOf(card).atk + card.atkModifier);
}

export function caForAtk(atk: number): number {
  return Math.max(0, Math.ceil(atk / 2));
}

export function effectiveCa(card: CardInstance): number {
  return caForAtk(effectiveAtk(card));
}

export function damageForCard(card: CardInstance, roll: number): number {
  if (card.atkModifier === 0) {
    return definitionOf(card).damage[roll - 1] ?? 0;
  }
  return damageForAtk(effectiveAtk(card), roll);
}

export function abilityOf(card: CardInstance): CardAbility {
  return definitionOf(card).ability;
}

export function effectsOf(card: CardInstance, type: AbilityEffect['type']): AbilityEffect[] {
  return abilityOf(card).effects.filter((effect) => effect.type === type);
}

export function hasEffect(card: CardInstance, type: AbilityEffect['type']): boolean {
  return abilityOf(card).effects.some((effect) => effect.type === type);
}

export function isAbilityReady(card: CardInstance): boolean {
  return card.cooldownRemaining === 0 && !card.abilityUsedThisRound;
}

export function markAbilityUsed(card: CardInstance): void {
  const ability = abilityOf(card);
  card.cooldownRemaining = ability.cooldown;
  card.abilityUsedThisRound = true;
}

export function getPreAttackAbility(card: CardInstance, targetIsCard: boolean): CardAbility | null {
  const ability = abilityOf(card);
  if (!targetIsCard) return null;
  if (ability.timing !== 'preAttack' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;
  return ability;
}

export function getOnRoll6Ability(card: CardInstance, roll: number): CardAbility | null {
  const ability = abilityOf(card);
  if (ability.timing !== 'onRoll6' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;
  const applies = ability.effects.some(
    (effect) => effect.type === 'directDamageOnRoll' && effect.roll === roll,
  );
  return applies ? ability : null;
}

export function getOnKillAbility(card: CardInstance): CardAbility | null {
  const ability = abilityOf(card);
  if (ability.timing !== 'onKill' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;
  return ability.effects.some((effect) => effect.type === 'directDamageOnKill') ? ability : null;
}

export function getActiveAbility(card: CardInstance): CardAbility | null {
  const ability = abilityOf(card);
  if (ability.timing !== 'active' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;
  return ability;
}

/**
 * Habilidad defensiva aplicable a este ataque concreto.
 * Brisa solo puede bloquear el primer ataque que recibe en la ronda.
 */
export function getDefenseAbility(card: CardInstance, attackRoll: number): CardAbility | null {
  const ability = abilityOf(card);
  if (ability.timing !== 'onDefend' || ability.cooldown === 0) return null;
  if (!isAbilityReady(card)) return null;

  const forcesReroll = ability.effects.filter(
    (effect): effect is Extract<AbilityEffect, { type: 'forceRerollIfRoll' }> =>
      effect.type === 'forceRerollIfRoll',
  );
  if (forcesReroll.length > 0) {
    return forcesReroll.some((effect) => effect.rolls.includes(attackRoll)) ? ability : null;
  }

  if (ability.effects.some((effect) => effect.type === 'blockAllDamage')) {
    return card.attacksReceivedThisRound === 0 ? ability : null;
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
  player.hp = Math.min(30, player.hp + amount);
  return player.hp - before;
}

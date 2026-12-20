import type { CardInstance } from '../models/card.model';
import type {
  ActionResult,
  AttackPrompt,
  GameEvent,
  GameState,
  PendingAttack,
  PlayerId,
  PlayerState,
} from '../models/game-state.model';
import {
  damageForCard,
  effectiveCa,
  effectsOf,
  getDefenseAbility,
  hasEffect,
  healCard,
  isAlive,
  isFrozen,
  markAbilityUsed,
} from './abilities';
import { drawOne, resetCardForField } from './deck-manager';
import { randomInt, rollD6, rollWeightedD6 } from './rng';
import {
  assert,
  cloneState,
  findCardInField,
  findCardOwner,
  GameError,
  nextAlivePlayerId,
} from './state-utils';
import { endTurn, handleCardDeath } from './game-engine';

interface CardOwner {
  playerId: PlayerId;
  player: PlayerState;
  card: CardInstance;
}

function ownerOf(state: GameState, instanceId: string): CardOwner {
  const owner = findCardOwner(state, instanceId);
  if (!owner) throw new GameError('La carta no está en el campo.');
  return owner;
}

function attackerCard(state: GameState, pending: PendingAttack): CardOwner {
  return ownerOf(state, pending.attackerInstanceId);
}

function targetCard(state: GameState, pending: PendingAttack): CardOwner {
  return ownerOf(state, pending.targetInstanceId);
}

function isLightFusion(card: CardInstance): boolean {
  return card.definition.element === 'luz' && (card.definition.tier ?? 1) === 2;
}

function isDeathFusion(card: CardInstance): boolean {
  return card.definition.element === 'oscuridad' && (card.definition.tier ?? 1) === 2;
}

function clampRoll(value: number): number {
  return Math.max(1, Math.min(6, value));
}

function computeDamage(
  state: GameState,
  attacker: CardInstance,
  target: CardInstance,
  roll: number,
): number {
  let damage = damageForCard(attacker, roll);

  for (const effect of effectsOf(attacker, 'bonusDamageVsElement')) {
    if (effect.type === 'bonusDamageVsElement' && effect.element === target.definition.element) {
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
  // Arcángel castiga a La Muerte: +50 % de daño.
  if (isLightFusion(attacker) && isDeathFusion(target)) {
    damage = Math.ceil(damage * 1.5);
  }
  if (state.modifier === 'fury') {
    damage = Math.ceil(damage * 1.5);
  }
  return Math.max(0, damage);
}

function incomingAttackFactor(card: CardInstance): number {
  return effectsOf(card, 'incomingAttackMultiplier').reduce(
    (factor, effect) =>
      effect.type === 'incomingAttackMultiplier' ? factor * effect.factor : factor,
    1,
  );
}

function incomingCounterFactor(card: CardInstance): number {
  return effectsOf(card, 'incomingCounterMultiplier').reduce(
    (factor, effect) =>
      effect.type === 'incomingCounterMultiplier' ? factor * effect.factor : factor,
    1,
  );
}

function counterRollWeights(card: CardInstance): number[] | null {
  const effect = effectsOf(card, 'counterRollBias')[0];
  return effect?.type === 'counterRollBias' ? effect.weights : null;
}

export function declareAttack(
  input: GameState,
  attackerInstanceId: string,
  targetInstanceId: string,
  secondTargetInstanceId?: string,
  mode?: 'collapse',
): ActionResult {
  const state = cloneState(input);
  assert(state.phase === 'PLAY', 'La partida no está en curso.');
  assert(!state.pendingAttack, 'Hay un ataque pendiente de resolver.');
  assert(state.activePlayer, 'No hay un turno activo.');

  const attacker = ownerOf(state, attackerInstanceId);
  assert(attacker.playerId === state.activePlayer, 'No es el turno de esa carta.');
  assert(isAlive(attacker.card), 'La carta atacante está derrotada.');
  assert(!isFrozen(attacker.card, state.turnNumber), 'La carta está congelada y no puede atacar.');
  assert(
    !attacker.card.actedThisTurn && state.turnNumber >= attacker.card.exhaustedUntilTurn,
    'Esa carta está agotada y todavía no puede volver a atacar.',
  );

  if (mode === 'collapse') {
    assert(attacker.card.definition.collapseAttack, 'Esta carta no puede usar Colapso.');
    assert(!secondTargetInstanceId, 'Colapso golpea a un objetivo y al resto del equipo.');
  }

  const chain = mode !== 'collapse' && Boolean(attacker.card.chainReady);
  if (chain) attacker.card.chainReady = false;

  const targetOwner = findCardOwner(state, targetInstanceId);
  assert(
    targetOwner &&
      targetOwner.playerId !== attacker.playerId &&
      !targetOwner.player.eliminated &&
      isAlive(targetOwner.card),
    'La carta objetivo no es válida.',
  );
  const target = targetOwner.card;
  const defender = targetOwner.player;

  let secondTarget: CardInstance | null = null;
  if (secondTargetInstanceId && !chain && mode !== 'collapse') {
    assert(
      attacker.card.definition.splitAttack,
      'Esta carta no puede repartir el ataque entre dos objetivos.',
    );
    assert(
      secondTargetInstanceId !== targetInstanceId,
      'Debes elegir dos cartas rivales distintas.',
    );
    secondTarget = findCardInField(defender, secondTargetInstanceId) ?? null;
    assert(secondTarget && isAlive(secondTarget), 'La segunda carta objetivo no es válida.');
  }

  state.pendingAttack = {
    attackerInstanceId,
    targetInstanceId,
    attackerPlayerId: attacker.playerId,
    targetPlayerId: targetOwner.playerId,
    stage: 'ROLL',
    roll: null,
    damage: 0,
    blocked: 0,
    counterRoll: null,
    rerolled: false,
    secondTargetInstanceId: secondTarget?.instanceId ?? null,
    split: Boolean(secondTarget),
    chain,
    collapse: mode === 'collapse',
  };

  return { state, events: [] };
}

export function rollAttack(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'ROLL', 'No hay un ataque esperando tirada.');
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);

  let roll = d6 ?? rollD6(state);
  assert(roll >= 1 && roll <= 6, 'El dado debe estar entre 1 y 6.');

  if (attacker.card.nextRollModifier !== 0) {
    roll = clampRoll(roll + attacker.card.nextRollModifier);
    attacker.card.nextRollModifier = 0;
  }

  for (const effect of effectsOf(attacker.card, 'minRollVsElement')) {
    if (effect.type !== 'minRollVsElement') continue;
    if (effect.element === target.card.definition.element && roll < effect.min) {
      roll = effect.min;
    }
  }
  if (state.modifier === 'burning-dice') {
    roll = Math.max(3, roll);
  }

  const damage = computeDamage(state, attacker.card, target.card, roll);
  pending.roll = roll;
  pending.damage = damage;
  pending.blocked = 0;
  state.pendingAttack = pending;

  events.push({ type: 'dice', purpose: 'attack', value: roll });

  if (pending.collapse) {
    const targets = target.player.field
      .filter((card) => isAlive(card))
      .map((card) => ownerOf(state, card.instanceId));
    applyAreaDamage(
      state,
      events,
      attacker,
      targets.map((owner) => ({ owner, amount: damage })),
      false,
    );
    if (state.winner !== null) {
      finishAttack(state, events);
      return { state, events };
    }
    sacrificeIsla(state, events, attacker);
    finishAttack(state, events);
    return { state, events };
  }

  if (pending.chain) {
    const factors = [1, 0.75, 0.5];
    const targets = chainTargets(target.player, target).slice(0, factors.length);
    applyAreaDamage(
      state,
      events,
      attacker,
      targets.map((owner, index) => ({
        owner,
        amount: Math.round(damage * factors[index]!),
      })),
    );
    return { state, events };
  }

  if (pending.split && pending.secondTargetInstanceId) {
    const secondary = ownerOf(state, pending.secondTargetInstanceId);
    let firstAmount = Math.ceil(damage / 2);
    let secondAmount = Math.floor(damage / 2);

    if (hasEffect(attacker.card, 'magmaSplitDamage')) {
      const full = damage;
      const half = Math.round(damage * 0.5);
      const highFirst = randomInt(state, 2) === 0;
      firstAmount = highFirst ? full : half;
      secondAmount = highFirst ? half : full;
    }

    applyAreaDamage(state, events, attacker, [
      { owner: target, amount: firstAmount },
      { owner: secondary, amount: secondAmount },
    ]);
    return { state, events };
  }

  if (getDefenseAbility(target.card, roll) && !isFrozen(target.card, state.turnNumber)) {
    pending.stage = 'DEFENSE';
    return { state, events };
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function respondDefense(input: GameState, accept: boolean): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'DEFENSE', 'No hay una defensa pendiente.');
  const target = targetCard(state, pending);
  const attacker = attackerCard(state, pending);
  const ability = getDefenseAbility(target.card, pending.roll ?? 0);
  assert(ability, 'La habilidad defensiva no está disponible.');

  if (accept) {
    let rerollRequested = false;
    for (const effect of ability.effects) {
      switch (effect.type) {
        case 'blockDamage':
          pending.blocked += effect.amount;
          break;
        case 'blockAllDamage':
          pending.blocked = pending.damage;
          break;
        case 'forceRerollIfRoll':
          if (pending.roll !== null && effect.rolls.includes(pending.roll)) {
            rerollRequested = true;
          }
          break;
        default:
          break;
      }
    }

    markAbilityUsed(target.card);
    events.push({
      type: 'ability',
      playerId: target.playerId,
      instanceId: target.card.instanceId,
      abilityName: ability.name,
    });

    if (rerollRequested) {
      pending.stage = 'REROLL';
      return { state, events };
    }

    if (ability.effects.some((effect) => effect.type === 'reflectDamage')) {
      reflectAttackDamage(state, events, target, attacker);
      return { state, events };
    }
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

/** Reflectación ventosa: el daño que iba a recibir Tornado golpea al atacante. */
function reflectAttackDamage(
  state: GameState,
  events: GameEvent[],
  target: CardOwner,
  attacker: CardOwner,
): void {
  const pending = state.pendingAttack;
  if (!pending) return;

  const reduction = effectsOf(target.card, 'damageReduction').reduce(
    (sum, effect) => sum + (effect.type === 'damageReduction' ? effect.amount : 0),
    0,
  );
  let effective = Math.max(0, pending.damage - pending.blocked - reduction);
  const attackFactor = incomingAttackFactor(target.card);
  if (attackFactor !== 1) {
    effective = Math.max(0, Math.round(effective * attackFactor));
  }

  attacker.card.currentHp -= effective;
  events.push({
    type: 'damage',
    target: 'card',
    playerId: attacker.playerId,
    instanceId: attacker.card.instanceId,
    amount: effective,
    blocked: 0,
  });

  if (attacker.card.currentHp <= 0) {
    handleCardDeath(state, events, attacker.playerId, attacker.card);
    if (state.phase === 'GAME_OVER') {
      finishAttack(state, events);
      return;
    }
  }
  finishAttack(state, events);
}

export function resolveReroll(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'REROLL', 'No hay un dado repetido pendiente.');
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);

  let roll = d6 ?? rollD6(state);
  assert(roll >= 1 && roll <= 6, 'El dado debe estar entre 1 y 6.');

  for (const effect of effectsOf(attacker.card, 'minRollVsElement')) {
    if (effect.type !== 'minRollVsElement') continue;
    if (effect.element === target.card.definition.element && roll < effect.min) {
      roll = effect.min;
    }
  }
  if (state.modifier === 'burning-dice') {
    roll = Math.max(3, roll);
  }

  const damage = computeDamage(state, attacker.card, target.card, roll);
  pending.roll = roll;
  pending.damage = damage;
  pending.rerolled = true;

  events.push({ type: 'dice', purpose: 'reroll', value: roll });

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function rollCounter(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'COUNTER', 'No hay un contraataque pendiente.');
  const defender = targetCard(state, pending);
  assert(isAlive(defender.card), 'La carta defensora no puede contraatacar.');
  const attacker = attackerCard(state, pending);

  const weights = counterRollWeights(attacker.card);
  const value = d6 ?? (weights ? rollWeightedD6(state, weights) : rollD6(state));
  assert(value >= 1 && value <= 6, 'El dado debe estar entre 1 y 6.');
  pending.counterRoll = value;

  events.push({ type: 'dice', purpose: 'counter', value });

  if (value >= 4) {
    let damage = effectiveCa(defender.card);
    for (const effect of effectsOf(defender.card, 'bonusCounterIfSurvived')) {
      if (effect.type === 'bonusCounterIfSurvived' && defender.card.survivedAttack) {
        damage += effect.amount;
      }
    }
    for (const effect of effectsOf(defender.card, 'bonusCounterDamage')) {
      if (effect.type === 'bonusCounterDamage') damage += effect.amount;
    }
    for (const effect of effectsOf(attacker.card, 'damageReduction')) {
      if (effect.type === 'damageReduction') damage -= effect.amount;
    }
    const counterFactor = incomingCounterFactor(attacker.card);
    if (counterFactor !== 1) {
      damage = Math.round(damage * counterFactor);
    }
    if (state.modifier === 'fury') {
      damage = Math.ceil(damage * 1.5);
    }
    damage = Math.max(0, damage);

    attacker.card.currentHp -= damage;
    const overflowDeath = attacker.card.currentHp <= 0;
    events.push({
      type: 'damage',
      target: 'card',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      amount: damage,
      blocked: 0,
    });

    if (overflowDeath) {
      handleCardDeath(state, events, attacker.playerId, attacker.card);
      if (state.phase === 'GAME_OVER') return { state, events };
    } else {
      for (const effect of effectsOf(defender.card, 'modifyNextRoll')) {
        if (effect.type === 'modifyNextRoll') {
          attacker.card.nextRollModifier += effect.amount;
        }
      }
    }
  }

  finishAttack(state, events);
  return { state, events };
}

interface AreaEntry {
  owner: CardOwner;
  amount: number;
}

/**
 * Aplica daño a varios objetivos (ataque dividido, cadena o Colapso).
 * Cada objetivo aplica su reducción y su factor de daño recibido.
 */
function applyAreaDamage(
  state: GameState,
  events: GameEvent[],
  attacker: CardOwner,
  entries: AreaEntry[],
  finishAfter = true,
): void {
  for (const { owner, amount } of entries) {
    if (!isAlive(owner.card)) continue;

    const reduction = effectsOf(owner.card, 'damageReduction').reduce(
      (sum, effect) => sum + (effect.type === 'damageReduction' ? effect.amount : 0),
      0,
    );
    let effective = Math.max(0, amount - reduction);
    const attackFactor = incomingAttackFactor(owner.card);
    if (attackFactor !== 1) {
      effective = Math.max(0, Math.round(effective * attackFactor));
    }

    owner.card.currentHp -= effective;
    owner.card.attacksReceived += 1;
    if (owner.card.currentHp > 0) owner.card.survivedAttack = true;

    events.push({
      type: 'damage',
      target: 'card',
      playerId: owner.playerId,
      instanceId: owner.card.instanceId,
      amount: effective,
      blocked: 0,
    });

    if (effective > 0) {
      for (const effect of effectsOf(attacker.card, 'lifesteal')) {
        if (effect.type !== 'lifesteal') continue;
        const healed = healCard(attacker.card, effect.amount);
        if (healed > 0) {
          events.push({
            type: 'heal',
            playerId: attacker.playerId,
            instanceId: attacker.card.instanceId,
            amount: healed,
          });
        }
      }
    }

    if (owner.card.currentHp <= 0) {
      handleCardDeath(state, events, owner.playerId, owner.card);
      if (state.phase === 'GAME_OVER') {
        finishAttack(state, events);
        return;
      }
    }
  }

  if (finishAfter) finishAttack(state, events);
}

/** Orden de la cadena: objetivo elegido y después el recorrido hacia el centro. */
function chainTargets(defender: PlayerState, primary: CardOwner): CardOwner[] {
  const field = defender.field;
  const start = field.findIndex((card) => card.instanceId === primary.card.instanceId);
  if (start < 0) return [primary];

  const ordered: CardOwner[] = [primary];
  const push = (card: CardInstance | undefined): void => {
    if (!card || ordered.length >= 3) return;
    if (!isAlive(card) || card.instanceId === primary.card.instanceId) return;
    if (ordered.some((entry) => entry.card.instanceId === card.instanceId)) return;
    ordered.push({ playerId: defender.id, player: defender, card });
  };

  if (start === 1 && field.length >= 3) {
    // Desde el centro se mantiene el orden actual: un lado y después el otro.
    push(field[2]);
    push(field[0]);
  } else {
    // Desde una esquina, la cadena salta primero a la anexa y sigue hacia el otro extremo.
    const direction = start === 0 ? 1 : -1;
    for (let offset = 1; offset < field.length && ordered.length < 3; offset += 1) {
      const index = start + direction * offset;
      if (index < 0 || index >= field.length) break;
      push(field[index]);
    }
  }

  // Rellena huecos si alguna carta está muerta o el campo tiene otro tamaño.
  for (const card of field) push(card);
  return ordered;
}

/** Colapso: Isla se retira sin coste de vida y deja una sustituta al 50 %. */
function sacrificeIsla(state: GameState, events: GameEvent[], attacker: CardOwner): void {
  const player = attacker.player;
  const index = player.field.findIndex((card) => card.instanceId === attacker.card.instanceId);
  if (index < 0) return;

  player.field.splice(index, 1);
  const replacement = drawOne(player);
  const death = {
    type: 'death' as const,
    playerId: attacker.playerId,
    instanceId: attacker.card.instanceId,
    cardName: attacker.card.definition.name,
    replacementInstanceId: replacement?.instanceId,
  };

  if (replacement) {
    resetCardForField(replacement, state.turnNumber);
    replacement.currentHp = Math.max(1, Math.ceil(replacement.maxHp * 0.5));
    player.field.splice(index, 0, replacement);
    events.push(death);
    events.push({
      type: 'replace',
      playerId: attacker.playerId,
      instanceId: replacement.instanceId,
      cardName: replacement.definition.name,
    });
  } else {
    events.push(death);
  }
}

function applyDamageAndContinue(state: GameState, events: GameEvent[]): void {
  const pending = state.pendingAttack;
  if (!pending) return;
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);

  const reduction = effectsOf(target.card, 'damageReduction').reduce(
    (total, effect) => total + (effect.type === 'damageReduction' ? effect.amount : 0),
    0,
  );
  let effectiveDamage = Math.max(0, pending.damage - pending.blocked - reduction);
  const attackFactor = incomingAttackFactor(target.card);
  if (attackFactor !== 1) {
    effectiveDamage = Math.max(0, Math.round(effectiveDamage * attackFactor));
  }

  target.card.currentHp -= effectiveDamage;
  target.card.attacksReceived += 1;
  if (target.card.currentHp > 0) target.card.survivedAttack = true;

  events.push({
    type: 'damage',
    target: 'card',
    playerId: target.playerId,
    instanceId: target.card.instanceId,
    amount: effectiveDamage,
    blocked: pending.blocked,
  });

  if (effectiveDamage > 0) {
    for (const effect of effectsOf(attacker.card, 'lifesteal')) {
      if (effect.type !== 'lifesteal') continue;
      const healed = healCard(attacker.card, effect.amount);
      if (healed > 0) {
        events.push({
          type: 'heal',
          playerId: attacker.playerId,
          instanceId: attacker.card.instanceId,
          amount: healed,
        });
      }
    }
  }

  if (target.card.currentHp <= 0) {
    handleCardDeath(state, events, target.playerId, target.card);
    if (state.phase === 'GAME_OVER') return;
    finishAttack(state, events);
    return;
  }

  if (isFrozen(target.card, state.turnNumber)) {
    finishAttack(state, events);
    return;
  }

  pending.stage = 'COUNTER';
}

interface CurseInfo {
  amount: number;
  sourceInstanceId: string;
  sourceName: string;
  sourcePlayerId: PlayerId;
}

/**
 * Aura de La Muerte: cuando una carta ataca, recibe daño directo si el rival
 * tiene una carta viva con `punishRivalAttackers`. El daño queda pendiente para
 * aplicarse en una segunda acción, después del posible contraataque.
 */
function attackerCurse(state: GameState): CurseInfo | null {
  const pending = state.pendingAttack;
  if (!pending) return null;

  const owner = findCardOwner(state, pending.attackerInstanceId);
  if (!owner || owner.card.currentHp <= 0) return null;

  const curseCards: { playerId: PlayerId; card: CardInstance }[] = [];
  for (const playerId of state.playerOrder) {
    if (playerId === owner.playerId) continue;
    const player = state.players[playerId];
    if (!player || player.eliminated) continue;
    for (const card of player.field) {
      if (isAlive(card) && effectsOf(card, 'punishRivalAttackers').length > 0) {
        curseCards.push({ playerId, card });
      }
    }
  }
  if (curseCards.length === 0) return null;

  let amount = curseCards.reduce(
    (total, curse) =>
      total +
      effectsOf(curse.card, 'punishRivalAttackers').reduce(
        (sum, effect) => (effect.type === 'punishRivalAttackers' ? sum + effect.amount : sum),
        0,
      ),
    0,
  );
  if (amount <= 0) return null;

  // Rivalidad Arcángel/La Muerte: si La Muerte contraataca con éxito a
  // Arcángel, su aura hace 2 de daño en vez de 1.
  if (isLightFusion(owner.card) && pending.counterRoll !== null && pending.counterRoll >= 4) {
    const defender = targetCard(state, pending);
    if (isDeathFusion(defender.card)) amount = Math.max(amount, 2);
  }

  const source = curseCards[0]!;
  return {
    amount,
    sourceInstanceId: source.card.instanceId,
    sourceName: source.card.definition.name,
    sourcePlayerId: source.playerId,
  };
}

/**
 * Aplica el daño pendiente del aura de La Muerte y cierra el ataque. Se llama
 * en un segundo paso para animar el golpe de la calavera por separado.
 */
export function resolveAttackCurse(input: GameState): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'CURSE', 'No hay un aura de muerte pendiente.');

  const attacker = attackerCard(state, pending);
  const amount = pending.curseAmount ?? 0;
  if (amount > 0 && attacker.card.currentHp > 0) {
    attacker.card.currentHp -= amount;
    events.push({
      type: 'curse',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      amount,
      sourceName: pending.curseSourceName ?? 'La Muerte',
    });

    if (attacker.card.currentHp <= 0) {
      handleCardDeath(state, events, attacker.playerId, attacker.card);
      if (state.phase === 'GAME_OVER') {
        state.pendingAttack = null;
        return { state, events };
      }
    }
  }

  completeAttack(state, events);
  return { state, events };
}

function completeAttack(state: GameState, events: GameEvent[]): void {
  const pending = state.pendingAttack;
  if (!pending) return;

  for (const playerId of state.playerOrder) {
    const card = state.players[playerId]?.field.find(
      (candidate) => candidate.instanceId === pending.attackerInstanceId,
    );
    if (card && card.currentHp > 0) {
      card.actedThisTurn = true;
      // Con "Sin descanso" puede volver a atacar en su próximo turno.
      if (state.modifier !== 'relentless') {
        card.exhaustedUntilTurn = state.turnNumber + 3;
      }
    }
  }
  state.pendingAttack = null;
  endTurn(state, events);
}

function finishAttack(state: GameState, events: GameEvent[]): void {
  if (state.phase === 'GAME_OVER') {
    state.pendingAttack = null;
    return;
  }
  const pending = state.pendingAttack;
  if (!pending) return;

  const curse = attackerCurse(state);
  if (curse) {
    pending.stage = 'CURSE';
    pending.curseAmount = curse.amount;
    pending.curseSourceInstanceId = curse.sourceInstanceId;
    pending.curseSourceName = curse.sourceName;
    pending.curseSourcePlayerId = curse.sourcePlayerId;
    return;
  }

  completeAttack(state, events);
}

export function getAttackPrompt(state: GameState): AttackPrompt | null {
  const pending = state.pendingAttack;
  if (!pending) return null;
  const attacker = attackerCard(state, pending);

  if (pending.stage === 'ROLL') {
    return {
      kind: 'rollAttack',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
    };
  }
  if (pending.stage === 'REROLL') {
    return {
      kind: 'rollReroll',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
    };
  }
  if (pending.stage === 'DEFENSE') {
    const target = targetCard(state, pending);
    const ability = getDefenseAbility(target.card, pending.roll ?? 0);
    if (!ability) return null;
    return {
      kind: 'defense',
      playerId: target.playerId,
      instanceId: target.card.instanceId,
      cardName: target.card.definition.name,
      abilityName: ability.name,
      abilityText: ability.text,
      cardNameKey: target.card.definition.nameKey,
      abilityNameKey: ability.nameKey,
      abilityTextKey: ability.textKey,
      abilityTextParams: ability.textParams,
    };
  }
  if (pending.stage === 'COUNTER') {
    const target = targetCard(state, pending);
    return {
      kind: 'rollCounter',
      playerId: target.playerId,
      instanceId: target.card.instanceId,
    };
  }
  if (pending.stage === 'CURSE') {
    return {
      kind: 'curse',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      cardName: attacker.card.definition.name,
      amount: pending.curseAmount ?? 0,
    };
  }
  return null;
}

/** Responde de forma genérica al prompt actual (cómodo para la UI). */
export function respondToPrompt(input: GameState, accept: boolean, d6?: number): ActionResult {
  const pending = input.pendingAttack;
  assert(pending, 'No hay ningún ataque pendiente.');
  switch (pending.stage) {
    case 'DEFENSE':
      return respondDefense(input, accept);
    case 'ROLL':
      return rollAttack(input, d6);
    case 'REROLL':
      return resolveReroll(input, d6);
    case 'COUNTER':
      return rollCounter(input, d6);
    case 'CURSE':
      return resolveAttackCurse(input);
  }
}

export function attackTargetPlayerId(state: GameState, pending: PendingAttack): PlayerId {
  return pending.targetPlayerId ?? targetCard(state, pending).playerId;
}

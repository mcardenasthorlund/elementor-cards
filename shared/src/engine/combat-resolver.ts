import { getCardDefinition } from '../data/cards.catalog';
import type { CardDefinition, CardInstance } from '../models/card.model';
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
  getOnKillAbility,
  getOnRoll6Ability,
  getPreAttackAbility,
  hasEffect,
  healCard,
  isAlive,
  markAbilityUsed,
} from './abilities';
import { rollD6 } from './rng';
import {
  appendLog,
  applyGameOverIfNeeded,
  assert,
  cloneState,
  findCardInField,
  GameError,
  opponentOf,
} from './state-utils';

interface CardOwner {
  playerId: PlayerId;
  player: PlayerState;
  card: CardInstance;
}

function ownerOf(state: GameState, instanceId: string): CardOwner {
  for (const playerId of ['P1', 'P2'] as const) {
    const player = state.players[playerId];
    const card = player.field.find((candidate) => candidate.instanceId === instanceId);
    if (card) return { playerId, player, card };
  }
  throw new GameError('La carta no está en el campo.');
}

function definitionOfInstance(card: CardInstance): CardDefinition {
  return getCardDefinition(card.cardId);
}

function attackerCard(state: GameState, pending: PendingAttack): CardOwner {
  return ownerOf(state, pending.attackerInstanceId);
}

function targetCard(state: GameState, pending: PendingAttack): CardOwner | null {
  if (!pending.targetInstanceId) return null;
  return ownerOf(state, pending.targetInstanceId);
}

function targetPlayerId(state: GameState, pending: PendingAttack): PlayerId {
  const attacker = attackerCard(state, pending);
  return opponentOf(attacker.playerId);
}

function logDice(state: GameState, purpose: 'attack' | 'counter' | 'initiative' | 'reroll', value: number): void {
  const label =
    purpose === 'attack'
      ? 'Dado de ataque'
      : purpose === 'counter'
        ? 'Dado de contraataque'
        : purpose === 'initiative'
          ? 'Dado de iniciativa'
          : 'Dado repetido';
  appendLog(state, 'dice', `${label}: ${value}.`, { value });
}

function clampRoll(value: number): number {
  return Math.max(1, Math.min(6, value));
}

export function declareAttack(
  input: GameState,
  attackerInstanceId: string,
  targetInstanceId: string | null,
): ActionResult {
  const state = cloneState(input);
  assert(state.phase === 'COMBAT', 'No es la fase de combate.');
  assert(!state.pendingAttack, 'Hay un ataque pendiente de resolver.');
  const attacker = ownerOf(state, attackerInstanceId);
  assert(attacker.playerId === state.currentAttacker, 'No es el turno de esa carta.');
  assert(isAlive(attacker.card), 'La carta atacante está derrotada.');
  assert(!attacker.card.attackedThisRound, 'Esa carta ya ha atacado esta ronda.');

  const defenderId = opponentOf(attacker.playerId);
  const defender = state.players[defenderId];
  const aliveTargets = defender.field.filter(isAlive);

  if (aliveTargets.length === 0) {
    assert(
      targetInstanceId === null,
      'El rival no tiene cartas vivas: el ataque debe ir directamente a su vida.',
    );
  } else {
    assert(targetInstanceId !== null, 'Debes elegir una carta rival como objetivo.');
    const target = findCardInField(defender, targetInstanceId);
    assert(target && isAlive(target), 'La carta objetivo no es válida.');
    if (attacker.player.attacksThisRound === 0 && hasEffect(target, 'untargetableFirst')) {
      const otherTargets = aliveTargets.filter((card) => card.instanceId !== target.instanceId);
      assert(
        otherTargets.length === 0,
        `${definitionOfInstance(target).name} no puede ser el primer objetivo de ataque de la ronda.`,
      );
    }
  }

  state.pendingAttack = {
    attackerInstanceId,
    targetInstanceId,
    stage: 'ROLL',
    roll: null,
    damage: 0,
    blocked: 0,
    preventOverflow: false,
    directDamage: 0,
    counterRoll: null,
    rerolled: false,
  };

  const attackerName = definitionOfInstance(attacker.card).name;
  if (targetInstanceId) {
    const target = findCardInField(defender, targetInstanceId);
    assert(target, 'La carta objetivo no es válida.');
    appendLog(
      state,
      'attack',
      `${attackerName} (${attacker.player.name}) ataca a ${definitionOfInstance(target).name} (${defender.name}).`,
      { playerId: attacker.playerId, cardName: attackerName },
    );
    if (getPreAttackAbility(attacker.card, true)) {
      state.pendingAttack.stage = 'PRE_ATTACK';
    }
  } else {
    appendLog(state, 'attack', `${attackerName} (${attacker.player.name}) ataca directamente la vida de ${defender.name}.`, {
      playerId: attacker.playerId,
      cardName: attackerName,
    });
  }

  return { state, events: [] };
}

export function respondPreAttack(input: GameState, accept: boolean): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'PRE_ATTACK', 'No hay una habilidad de ataque pendiente.');
  const attacker = attackerCard(state, pending);
  const ability = getPreAttackAbility(attacker.card, pending.targetInstanceId !== null);
  assert(ability, 'La habilidad de ataque no está disponible.');

  if (accept) {
    for (const effect of ability.effects) {
      if (effect.type === 'preventOverflow') {
        pending.preventOverflow = true;
      }
      if (effect.type === 'modifyAtk') {
        const target = targetCard(state, pending);
        if (effect.target === 'defender' && target) {
          target.card.atkModifier += effect.amount;
        }
        if (effect.target === 'attacker') {
          attacker.card.atkModifier += effect.amount;
        }
      }
    }
    markAbilityUsed(attacker.card);
    events.push({
      type: 'ability',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      abilityName: ability.name,
    });
    appendLog(
      state,
      'ability',
      `${attacker.player.name} activa ${ability.name} con ${definitionOfInstance(attacker.card).name}.`,
      { playerId: attacker.playerId, cardName: definitionOfInstance(attacker.card).name },
    );
  }

  pending.stage = 'ROLL';
  return { state, events };
}

export function rollAttack(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'ROLL', 'No hay un ataque esperando tirada.');
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);
  const definition = definitionOfInstance(attacker.card);

  let roll = d6 ?? rollD6(state);
  assert(roll >= 1 && roll <= 6, 'El dado debe estar entre 1 y 6.');
  const originalRoll = roll;

  if (attacker.card.nextRollModifier !== 0) {
    roll = clampRoll(roll + attacker.card.nextRollModifier);
    appendLog(
      state,
      'ability',
      `Ola envolvente altera el dado de ${definition.name}: ${originalRoll} pasa a ${roll}.`,
      { playerId: attacker.playerId, cardName: definition.name },
    );
    attacker.card.nextRollModifier = 0;
  }

  for (const effect of effectsOf(attacker.card, 'minRollVsElement')) {
    if (effect.type !== 'minRollVsElement') continue;
    if (target && definitionOfInstance(target.card).element === effect.element && roll < effect.min) {
      appendLog(
        state,
        'ability',
        `${definition.name} eleva su dado de ${roll} a ${effect.min} contra ${definitionOfInstance(target.card).name}.`,
        { playerId: attacker.playerId, cardName: definition.name },
      );
      roll = effect.min;
    }
  }

  let damage = damageForCard(attacker.card, roll);
  if (target) {
    const targetDefinition = definitionOfInstance(target.card);
    for (const effect of effectsOf(attacker.card, 'bonusDamageVsElement')) {
      if (effect.type === 'bonusDamageVsElement' && effect.element === targetDefinition.element) {
        damage += effect.amount;
      }
    }
  }
  for (const effect of effectsOf(attacker.card, 'bonusDamageIfRoll')) {
    if (effect.type === 'bonusDamageIfRoll' && effect.rolls.includes(roll)) {
      damage += effect.amount;
    }
  }

  pending.roll = roll;
  pending.damage = damage;
  pending.blocked = 0;
  state.pendingAttack = pending;

  events.push({ type: 'dice', purpose: 'attack', value: roll });
  logDice(state, 'attack', roll);
  appendLog(
    state,
    'attack',
    `${definition.name} saca ${roll}: ${damage} de daño${target ? ` a ${definitionOfInstance(target.card).name}` : ` directo a ${state.players[targetPlayerId(state, pending)].name}`}.`,
    { playerId: attacker.playerId, cardName: definition.name, value: damage },
  );

  if (getOnRoll6Ability(attacker.card, roll)) {
    pending.stage = 'ON_ROLL6';
    return { state, events };
  }

  if (target) {
    const defense = getDefenseAbility(target.card, roll);
    if (defense) {
      pending.stage = 'DEFENSE';
      return { state, events };
    }
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function respondOnRoll6(input: GameState, accept: boolean): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'ON_ROLL6', 'No hay una habilidad de dado pendiente.');
  const attacker = attackerCard(state, pending);
  const ability = getOnRoll6Ability(attacker.card, pending.roll ?? 0);
  assert(ability, 'La habilidad de dado no está disponible.');

  if (accept) {
    let direct = 0;
    for (const effect of ability.effects) {
      if (effect.type === 'directDamageOnRoll') {
        direct += effect.amount;
      }
    }
    pending.directDamage += direct;
    markAbilityUsed(attacker.card);
    events.push({
      type: 'ability',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      abilityName: ability.name,
    });
    appendLog(
      state,
      'ability',
      `${attacker.player.name} activa ${ability.name} con ${definitionOfInstance(attacker.card).name}.`,
      { playerId: attacker.playerId, cardName: definitionOfInstance(attacker.card).name },
    );
  }

  const target = targetCard(state, pending);
  if (target && getDefenseAbility(target.card, pending.roll ?? 0)) {
    pending.stage = 'DEFENSE';
    return { state, events };
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function respondDefense(input: GameState, accept: boolean, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'DEFENSE', 'No hay una defensa pendiente.');
  const target = targetCard(state, pending);
  assert(target, 'El ataque directo no admite defensa de carta.');
  const ability = getDefenseAbility(target.card, pending.roll ?? 0);
  assert(ability, 'La habilidad defensiva no está disponible.');

  if (accept) {
    let rerollRequested = false;
    for (const effect of ability.effects) {
      switch (effect.type) {
        case 'blockDamage':
          pending.blocked += effect.amount;
          if (effect.preventOverflow) pending.preventOverflow = true;
          break;
        case 'blockAllDamage':
          pending.blocked = pending.damage;
          if (effect.preventOverflow) pending.preventOverflow = true;
          break;
        case 'modifyAtk': {
          const attacker = attackerCard(state, pending);
          if (effect.target === 'attacker') attacker.card.atkModifier += effect.amount;
          if (effect.target === 'defender') target.card.atkModifier += effect.amount;
          break;
        }
        case 'heal': {
          if (effect.target === 'player') {
            const healed = Math.min(30 - target.player.hp, effect.amount);
            target.player.hp += Math.max(0, healed);
            if (healed > 0) {
              events.push({ type: 'heal', playerId: target.playerId, amount: healed });
              appendLog(state, 'heal', `${ability.name}: ${target.player.name} recupera ${healed} de vida.`, {
                playerId: target.playerId,
                cardName: definitionOfInstance(target.card).name,
                value: healed,
              });
            }
          } else {
            const candidates = target.player.field.filter(
              (card) => isAlive(card) && card.currentHp < card.maxHp,
            );
            const healTarget =
              candidates.sort((a, b) => a.currentHp - b.currentHp)[0] ??
              (target.card.currentHp < target.card.maxHp ? target.card : null);
            if (healTarget) {
              const healed = healCard(healTarget, effect.amount);
              if (healed > 0) {
                events.push({
                  type: 'heal',
                  playerId: target.playerId,
                  instanceId: healTarget.instanceId,
                  amount: healed,
                });
                appendLog(
                  state,
                  'heal',
                  `${ability.name}: ${definitionOfInstance(healTarget).name} recupera ${healed} de VID.`,
                  {
                    playerId: target.playerId,
                    cardName: definitionOfInstance(healTarget).name,
                    value: healed,
                  },
                );
              }
            }
          }
          break;
        }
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
    appendLog(
      state,
      'ability',
      `${target.player.name} activa ${ability.name} con ${definitionOfInstance(target.card).name}.`,
      { playerId: target.playerId, cardName: definitionOfInstance(target.card).name },
    );

    if (rerollRequested) {
      pending.stage = 'REROLL';
      return { state, events };
    }

    if (pending.blocked > 0) {
      appendLog(
        state,
        'damage',
        `${ability.name} bloquea ${Math.min(pending.blocked, pending.damage)} de daño.`,
        { playerId: target.playerId, cardName: definitionOfInstance(target.card).name },
      );
    }
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function resolveReroll(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'REROLL', 'No hay un dado repetido pendiente.');
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);
  const definition = definitionOfInstance(attacker.card);

  let roll = d6 ?? rollD6(state);
  assert(roll >= 1 && roll <= 6, 'El dado debe estar entre 1 y 6.');

  for (const effect of effectsOf(attacker.card, 'minRollVsElement')) {
    if (effect.type !== 'minRollVsElement') continue;
    if (target && definitionOfInstance(target.card).element === effect.element && roll < effect.min) {
      roll = effect.min;
    }
  }

  let damage = damageForCard(attacker.card, roll);
  if (target) {
    const targetDefinition = definitionOfInstance(target.card);
    for (const effect of effectsOf(attacker.card, 'bonusDamageVsElement')) {
      if (effect.type === 'bonusDamageVsElement' && effect.element === targetDefinition.element) {
        damage += effect.amount;
      }
    }
  }
  for (const effect of effectsOf(attacker.card, 'bonusDamageIfRoll')) {
    if (effect.type === 'bonusDamageIfRoll' && effect.rolls.includes(roll)) {
      damage += effect.amount;
    }
  }

  pending.roll = roll;
  pending.damage = damage;
  pending.rerolled = true;

  events.push({ type: 'dice', purpose: 'reroll', value: roll });
  logDice(state, 'reroll', roll);
  appendLog(
    state,
    'attack',
    `Torbellino obliga a repetir: ${definition.name} saca ${roll} y causa ${damage} de daño.`,
    { playerId: attacker.playerId, cardName: definition.name, value: damage },
  );

  if (getOnRoll6Ability(attacker.card, roll)) {
    pending.stage = 'ON_ROLL6';
    return { state, events };
  }

  applyDamageAndContinue(state, events);
  return { state, events };
}

export function rollCounter(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'COUNTER', 'No hay un contraataque pendiente.');
  const defender = targetCard(state, pending);
  assert(defender && isAlive(defender.card), 'La carta defensora no puede contraatacar.');
  const attacker = attackerCard(state, pending);
  const defenderDefinition = definitionOfInstance(defender.card);

  const value = d6 ?? rollD6(state);
  assert(value >= 1 && value <= 6, 'El dado debe estar entre 1 y 6.');
  pending.counterRoll = value;

  events.push({ type: 'dice', purpose: 'counter', value });
  logDice(state, 'counter', value);

  if (value >= 4) {
    let damage = effectiveCa(defender.card);
    for (const effect of effectsOf(defender.card, 'bonusCounterIfSurvived')) {
      if (effect.type === 'bonusCounterIfSurvived' && defender.card.survivedAttackThisRound) {
        damage += effect.amount;
      }
    }
    for (const effect of effectsOf(defender.card, 'bonusCounterDamage')) {
      if (effect.type === 'bonusCounterDamage') damage += effect.amount;
    }

    for (const effect of effectsOf(defender.card, 'modifyNextRoll')) {
      if (effect.type === 'modifyNextRoll') {
        attacker.card.nextRollModifier += effect.amount;
        appendLog(
          state,
          'ability',
          `${defenderDefinition.name} aplica ${effect.amount} al próximo dado de ${definitionOfInstance(attacker.card).name}.`,
          { playerId: defender.playerId, cardName: defenderDefinition.name },
        );
      }
    }

    const hpBefore = attacker.card.currentHp;
    attacker.card.currentHp -= damage;
    const overflow = Math.max(0, damage - hpBefore);
    events.push({
      type: 'damage',
      target: 'card',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      amount: damage,
      blocked: 0,
      overflow,
    });
    appendLog(
      state,
      'counter',
      `Contraataque de ${defenderDefinition.name}: ${damage} de daño a ${definitionOfInstance(attacker.card).name}.`,
      { playerId: defender.playerId, cardName: defenderDefinition.name, value: damage },
    );

    if (attacker.card.currentHp <= 0) {
      events.push({
        type: 'death',
        playerId: attacker.playerId,
        instanceId: attacker.card.instanceId,
        cardName: definitionOfInstance(attacker.card).name,
      });
      appendLog(
        state,
        'death',
        `${definitionOfInstance(attacker.card).name} queda derrotada por el contraataque.`,
        { playerId: attacker.playerId, cardName: definitionOfInstance(attacker.card).name },
      );
      if (overflow > 0) {
        attacker.player.hp -= overflow;
        events.push({
          type: 'damage',
          target: 'player',
          playerId: attacker.playerId,
          amount: overflow,
          blocked: 0,
          overflow: 0,
        });
        appendLog(
          state,
          'damage',
          `${overflow} de daño excedente pasa a ${attacker.player.name}.`,
          { playerId: attacker.playerId, value: overflow },
        );
      }
    }
  } else {
    appendLog(
      state,
      'counter',
      `${defenderDefinition.name} falla el contraataque (d6 = ${value}; necesita 4, 5 o 6).`,
      { playerId: defender.playerId, cardName: defenderDefinition.name },
    );
  }

  if (applyGameOverIfNeeded(state, events)) {
    return { state, events };
  }

  finishAttack(state);
  return { state, events };
}

export function respondOnKill(input: GameState, accept: boolean): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  const pending = state.pendingAttack;
  assert(pending && pending.stage === 'ON_KILL', 'No hay una habilidad de derrota pendiente.');
  const attacker = attackerCard(state, pending);
  const ability = getOnKillAbility(attacker.card);
  assert(ability, 'La habilidad de derrota no está disponible.');

  if (accept) {
    let direct = 0;
    for (const effect of ability.effects) {
      if (effect.type === 'directDamageOnKill') direct += effect.amount;
    }
    if (direct > 0) {
      const defenderId = targetPlayerId(state, pending);
      const defender = state.players[defenderId];
      defender.hp -= direct;
      events.push({
        type: 'damage',
        target: 'player',
        playerId: defenderId,
        amount: direct,
        blocked: 0,
        overflow: 0,
      });
      appendLog(
        state,
        'damage',
        `${ability.name} inflige ${direct} de daño directo a ${defender.name}.`,
        { playerId: defenderId, cardName: definitionOfInstance(attacker.card).name, value: direct },
      );
    }
    markAbilityUsed(attacker.card);
    events.push({
      type: 'ability',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      abilityName: ability.name,
    });
    appendLog(
      state,
      'ability',
      `${attacker.player.name} activa ${ability.name} con ${definitionOfInstance(attacker.card).name}.`,
      { playerId: attacker.playerId, cardName: definitionOfInstance(attacker.card).name },
    );
  }

  if (applyGameOverIfNeeded(state, events)) {
    return { state, events };
  }

  finishAttack(state);
  return { state, events };
}

function applyDamageAndContinue(state: GameState, events: GameEvent[]): void {
  const pending = state.pendingAttack;
  if (!pending) return;
  const attacker = attackerCard(state, pending);
  const defenderId = targetPlayerId(state, pending);
  const defender = state.players[defenderId];
  const target = targetCard(state, pending);
  const attackerName = definitionOfInstance(attacker.card).name;

  if (target) {
    const hpBefore = target.card.currentHp;
    const effectiveDamage = Math.max(0, pending.damage - pending.blocked);
    target.card.currentHp -= effectiveDamage;
    target.card.attacksReceivedThisRound += 1;
    if (target.card.currentHp > 0) {
      target.card.survivedAttackThisRound = true;
    }
    const overflow = Math.max(0, effectiveDamage - hpBefore);

    events.push({
      type: 'damage',
      target: 'card',
      playerId: defenderId,
      instanceId: target.card.instanceId,
      amount: effectiveDamage,
      blocked: pending.blocked,
      overflow,
    });
    appendLog(
      state,
      'damage',
      `${attackerName} inflige ${effectiveDamage} de daño a ${definitionOfInstance(target.card).name}` +
        (pending.blocked > 0 ? ` (${pending.blocked} bloqueado).` : '.'),
      { playerId: defenderId, cardName: definitionOfInstance(target.card).name, value: effectiveDamage },
    );

    if (target.card.currentHp <= 0) {
      events.push({
        type: 'death',
        playerId: defenderId,
        instanceId: target.card.instanceId,
        cardName: definitionOfInstance(target.card).name,
      });
      appendLog(
        state,
        'death',
        `${definitionOfInstance(target.card).name} queda derrotada.`,
        { playerId: defenderId, cardName: definitionOfInstance(target.card).name },
      );
      if (overflow > 0) {
        if (pending.preventOverflow) {
          appendLog(
            state,
            'damage',
            `El excedente de ${overflow} no pasa a ${defender.name} por el efecto de bloqueo.`,
            { playerId: defenderId, value: overflow },
          );
        } else {
          defender.hp -= overflow;
          events.push({
            type: 'damage',
            target: 'player',
            playerId: defenderId,
            amount: overflow,
            blocked: 0,
            overflow: 0,
          });
          appendLog(
            state,
            'damage',
            `${overflow} de daño excedente pasa a ${defender.name}.`,
            { playerId: defenderId, value: overflow },
          );
        }
      }
    }

    if (pending.directDamage > 0) {
      defender.hp -= pending.directDamage;
      events.push({
        type: 'damage',
        target: 'player',
        playerId: defenderId,
        amount: pending.directDamage,
        blocked: 0,
        overflow: 0,
      });
      appendLog(
        state,
        'damage',
        `${pending.directDamage} de daño directo adicional a ${defender.name}.`,
        { playerId: defenderId, value: pending.directDamage },
      );
    }

    if (applyGameOverIfNeeded(state, events)) return;

    if (target.card.currentHp <= 0) {
      if (getOnKillAbility(attacker.card)) {
        pending.stage = 'ON_KILL';
        return;
      }
      finishAttack(state);
      return;
    }

    pending.stage = 'COUNTER';
    return;
  }

  const total = pending.damage + pending.directDamage;
  defender.hp -= total;
  events.push({
    type: 'damage',
    target: 'player',
    playerId: defenderId,
    amount: total,
    blocked: 0,
    overflow: 0,
  });
  appendLog(
    state,
    'damage',
    `${attackerName} inflige ${total} de daño directo a ${defender.name}.`,
    { playerId: defenderId, cardName: attackerName, value: total },
  );

  if (applyGameOverIfNeeded(state, events)) return;
  finishAttack(state);
}

function finishAttack(state: GameState): void {
  if (state.phase === 'GAME_OVER') {
    state.pendingAttack = null;
    return;
  }
  const pending = state.pendingAttack;
  if (!pending) return;
  const attacker = attackerCard(state, pending);
  attacker.card.attackedThisRound = true;
  attacker.player.attacksThisRound += 1;
  state.pendingAttack = null;

  const currentId = attacker.playerId;
  const otherId = opponentOf(currentId);
  const currentPlayer = state.players[currentId];
  const otherPlayer = state.players[otherId];
  const canCurrent = currentPlayer.field.some((card) => isAlive(card) && !card.attackedThisRound);
  const canOther = otherPlayer.field.some((card) => isAlive(card) && !card.attackedThisRound);

  if (canOther) {
    state.currentAttacker = otherId;
    return;
  }
  if (canCurrent) {
    state.currentAttacker = currentId;
    return;
  }

  state.currentAttacker = null;
  state.phase = 'ROUND_END';
  appendLog(state, 'round', 'Termina la fase de combate. Las cartas jugadas pasan al mazo de usadas.');
}

export function getAttackPrompt(state: GameState): AttackPrompt | null {
  const pending = state.pendingAttack;
  if (!pending) return null;
  const attacker = attackerCard(state, pending);
  const target = targetCard(state, pending);
  const attackerDefinition = definitionOfInstance(attacker.card);

  if (pending.stage === 'PRE_ATTACK') {
    const ability = getPreAttackAbility(attacker.card, Boolean(target));
    if (!ability) return null;
    return {
      kind: 'preAttack',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      cardName: attackerDefinition.name,
      abilityName: ability.name,
      abilityText: ability.text,
    };
  }
  if (pending.stage === 'ON_ROLL6') {
    const ability = getOnRoll6Ability(attacker.card, pending.roll ?? 0);
    if (!ability) return null;
    return {
      kind: 'onRoll6',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      cardName: attackerDefinition.name,
      abilityName: ability.name,
      abilityText: ability.text,
    };
  }
  if (pending.stage === 'DEFENSE') {
    if (!target) return null;
    const ability = getDefenseAbility(target.card, pending.roll ?? 0);
    if (!ability) return null;
    return {
      kind: 'defense',
      playerId: target.playerId,
      instanceId: target.card.instanceId,
      cardName: definitionOfInstance(target.card).name,
      abilityName: ability.name,
      abilityText: ability.text,
    };
  }
  if (pending.stage === 'ON_KILL') {
    const ability = getOnKillAbility(attacker.card);
    if (!ability) return null;
    return {
      kind: 'onKill',
      playerId: attacker.playerId,
      instanceId: attacker.card.instanceId,
      cardName: attackerDefinition.name,
      abilityName: ability.name,
      abilityText: ability.text,
    };
  }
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
  if (pending.stage === 'COUNTER') {
    if (!target) return null;
    return {
      kind: 'rollCounter',
      playerId: target.playerId,
      instanceId: target.card.instanceId,
    };
  }
  return null;
}

/** Responde de forma generica al prompt actual (comodo para la UI). */
export function respondToPrompt(
  input: GameState,
  accept: boolean,
  d6?: number,
): ActionResult {
  const pending = input.pendingAttack;
  assert(pending, 'No hay ningún ataque pendiente.');
  switch (pending.stage) {
    case 'PRE_ATTACK':
      return respondPreAttack(input, accept);
    case 'ON_ROLL6':
      return respondOnRoll6(input, accept);
    case 'DEFENSE':
      return respondDefense(input, accept, d6);
    case 'ON_KILL':
      return respondOnKill(input, accept);
    case 'ROLL':
      return rollAttack(input, d6);
    case 'REROLL':
      return resolveReroll(input, d6);
    case 'COUNTER':
      return rollCounter(input, d6);
  }
}

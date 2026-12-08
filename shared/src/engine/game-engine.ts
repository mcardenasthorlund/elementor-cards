import { generateDeck } from '../data/card-factory';
import type { CardInstance } from '../models/card.model';
import {
  DECK_SIZE,
  MAX_PLAYER_HP,
  STARTING_FIELD_SIZE,
  STARTING_PLAYER_HP,
  type AbilityTarget,
  type ActionResult,
  type GameEvent,
  type GameState,
  type NewGameConfig,
  type PlayerId,
  type PlayerState,
} from '../models/game-state.model';
import { getActiveAbility, hasEffect, healCard, isFrozen, markAbilityUsed } from './abilities';
import {
  drawOne,
  resetCardForField,
  resetCardForDeck,
  returnCardsToDeck,
  shuffleDeck,
  tickCooldowns,
  clearTurnModifiers,
} from './deck-manager';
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

function createId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  return `game-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

function createPlayer(id: PlayerId, name: string): PlayerState {
  return {
    id,
    name,
    hp: STARTING_PLAYER_HP,
    field: [],
    deck: [],
    ready: false,
    mulliganUsed: false,
    activeUsedThisTurn: false,
    skipNextTurn: false,
  };
}

function initializePlayer(state: GameState, player: PlayerState): void {
  player.deck = generateDeck(state, player.id);
  shuffleDeck(state, player.deck);
  for (let index = 0; index < STARTING_FIELD_SIZE; index += 1) {
    const card = drawOne(player);
    if (!card) break;
    resetCardForField(card);
    card.revealed = false;
    player.field.push(card);
  }
}

export function createGame(config: NewGameConfig = {}): GameState {
  const seed = config.seed ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const state: GameState = {
    gameId: config.gameId ?? createId(),
    turnNumber: 1,
    phase: 'PREPARE',
    players: {
      P1: createPlayer('P1', config.p1Name?.trim() || 'Jugador 1'),
      P2: createPlayer('P2', config.p2Name?.trim() || 'Jugador 2'),
    },
    activePlayer: null,
    initiativeWinner: null,
    valSums: null,
    pendingAttack: null,
    rngState: seed >>> 0,
    winner: null,
    log: [],
    nextLogId: 1,
  };

  initializePlayer(state, state.players.P1);
  initializePlayer(state, state.players.P2);

  appendLog(state, 'system', `Comienza la partida: ${state.players.P1.name} vs ${state.players.P2.name}.`);
  appendLog(
    state,
    'system',
    `Cada jugador recibe ${DECK_SIZE} cartas: 3 en mesa y ${DECK_SIZE - STARTING_FIELD_SIZE} en el mazo. Vida inicial ${STARTING_PLAYER_HP}.`,
  );
  return state;
}

/**
 * Prepara a un jugador: cambio opcional de 1-3 cartas y confirmación.
 * Cuando ambos confirman se revela la mesa y se resuelve la iniciativa.
 */
export function prepare(
  input: GameState,
  playerId: PlayerId,
  instanceIds: string[],
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PREPARE', 'Solo se puede preparar antes de empezar.');
  const player = state.players[playerId];
  assert(!player.ready, 'Ya has confirmado tu jugada.');
  assert(instanceIds.length <= STARTING_FIELD_SIZE, 'Puedes cambiar como máximo 3 cartas.');
  assert(new Set(instanceIds).size === instanceIds.length, 'Hay cartas repetidas en el cambio.');

  if (instanceIds.length > 0) {
    assert(!player.mulliganUsed, 'Solo puedes cambiar cartas una vez al empezar.');
    const ids = new Set(instanceIds);
    const cards = instanceIds.map((id) => {
      const card = findCardInField(player, id);
      assert(card, 'La carta seleccionada no está en tu mesa.');
      return card;
    });
    player.field = player.field.filter((card) => !ids.has(card.instanceId));
    returnCardsToDeck(state, player, cards, false);
    for (let index = 0; index < cards.length; index += 1) {
      const replacement = drawOne(player);
      assert(replacement, 'No quedan cartas en el mazo.');
      resetCardForField(replacement, state.turnNumber);
      replacement.revealed = false;
      player.field.push(replacement);
    }
    player.mulliganUsed = true;
    appendLog(
      state,
      'swap',
      `${player.name} cambia ${cards.length} carta${cards.length === 1 ? '' : 's'} antes de empezar.`,
      { playerId },
    );
  }

  player.ready = true;
  appendLog(state, 'system', `${player.name} está listo.`, { playerId });

  if (state.players.P1.ready && state.players.P2.ready) {
    revealBoard(state, events);
  }

  return { state, events };
}

function revealBoard(state: GameState, events: GameEvent[]): void {
  state.phase = 'REVEAL';
  for (const playerId of ['P1', 'P2'] as const) {
    for (const card of state.players[playerId].field) {
      card.revealed = true;
    }
    events.push({
      type: 'reveal',
      playerId,
      instanceIds: state.players[playerId].field.map((card) => card.instanceId),
    });
  }

  const p1Sum = state.players.P1.field.reduce((total, card) => total + card.definition.val, 0);
  const p2Sum = state.players.P2.field.reduce((total, card) => total + card.definition.val, 0);
  state.valSums = { P1: p1Sum, P2: p2Sum };

  const describe = (playerId: PlayerId): string =>
    state.players[playerId].field
      .map((card) => `${card.definition.name} (Val ${card.definition.val})`)
      .join(' + ');

  appendLog(
    state,
    'initiative',
    `Revelación. ${state.players.P1.name}: ${describe('P1')} = ${p1Sum}. ` +
      `${state.players.P2.name}: ${describe('P2')} = ${p2Sum}.`,
  );

  if (p1Sum === p2Sum) {
    state.phase = 'INITIATIVE_TIE';
    appendLog(
      state,
      'initiative',
      `Empate de Valoración (${p1Sum}). Se lanza 1d6: par para ${state.players.P1.name}, impar para ${state.players.P2.name}.`,
    );
    return;
  }

  const winner: PlayerId = p1Sum < p2Sum ? 'P1' : 'P2';
  startPlay(state, winner, events);
  appendLog(
    state,
    'initiative',
    `${state.players[winner].name} gana la iniciativa (menor Valoración: ${Math.min(p1Sum, p2Sum)}).`,
    { playerId: winner },
  );
}

function startPlay(state: GameState, winner: PlayerId, events: GameEvent[]): void {
  state.phase = 'PLAY';
  state.initiativeWinner = winner;
  state.activePlayer = winner;
  state.turnNumber = 1;
  state.pendingAttack = null;

  for (const player of Object.values(state.players)) {
    player.activeUsedThisTurn = false;
    for (const card of player.field) {
      card.actedThisTurn = state.turnNumber < card.exhaustedUntilTurn;
      card.attacksReceived = 0;
      card.survivedAttack = false;
      card.atkModifier = 0;
    }
  }

  events.push({ type: 'turn', turn: state.turnNumber, playerId: winner });
  appendLog(state, 'turn', `Comienza el turno 1: ${state.players[winner].name}.`, {
    playerId: winner,
  });
}

export function rollInitiative(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'INITIATIVE_TIE', 'No hay desempate de iniciativa pendiente.');
  assert(!state.pendingAttack, 'Hay un ataque pendiente.');

  const value = d6 ?? rollD6(state);
  assert(value >= 1 && value <= 6, 'El dado debe estar entre 1 y 6.');
  const winner: PlayerId = value % 2 === 0 ? 'P1' : 'P2';
  startPlay(state, winner, events);

  events.push({ type: 'dice', purpose: 'initiative', value });
  appendLog(
    state,
    'dice',
    `Desempate de iniciativa: d6 = ${value} (${value % 2 === 0 ? 'par' : 'impar'}). ${state.players[winner].name} empieza.`,
    { playerId: winner, value },
  );

  return { state, events };
}

/**
 * Cambia 1-3 cartas de la mesa por otras del mazo y pasa el turno.
 *
 * Cada carta que sale conserva su daño en el mazo y penaliza a la que entra
 * con la misma cantidad de vida perdida. Si la entrante muere por la
 * penalización, el jugador pierde 1 de vida y se roba otra carta sin penalización.
 */
export type IncomingCardPicker = (
  state: GameState,
  player: PlayerState,
) => CardInstance | null;

export function swapCards(input: GameState, playerId: PlayerId, instanceIds: string[]): ActionResult {
  return swapCardsWith(input, playerId, instanceIds, (_state, player) => drawOne(player));
}

/**
 * Núcleo del cambio de cartas. `pickIncoming` decide qué carta entra en cada
 * hueco; el cambio normal roba del mazo, y las herramientas de prueba pueden
 * forzar el elemento de la carta entrante.
 */
export function swapCardsWith(
  input: GameState,
  playerId: PlayerId,
  instanceIds: string[],
  pickIncoming: IncomingCardPicker,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PLAY', 'Solo se pueden cambiar cartas durante la partida.');
  assert(!state.pendingAttack, 'Termina el ataque antes de cambiar cartas.');
  assert(state.activePlayer === playerId, 'No es tu turno.');

  const player = state.players[playerId];
  assert(
    instanceIds.length >= 1 && instanceIds.length <= STARTING_FIELD_SIZE,
    'Debes cambiar entre 1 y 3 cartas.',
  );
  assert(new Set(instanceIds).size === instanceIds.length, 'Hay cartas repetidas en el cambio.');

  const ids = new Set(instanceIds);
  const outgoing = instanceIds.map((id) => {
    const card = findCardInField(player, id);
    assert(card && card.currentHp > 0, 'La carta seleccionada no es válida.');
    return card;
  });
  const penalties = outgoing.map((card) => ({
    card,
    hpRemaining: card.currentHp,
    lostHp: Math.max(0, card.maxHp - card.currentHp),
  }));
  const incomingIds: string[] = [];
  // Conserva el hueco de cada carta saliente para colocar ahí su reemplazo.
  const originalField = [...player.field];
  const slotCards = new Map<string, CardInstance>();

  const rebuildField = (): CardInstance[] => {
    const next: CardInstance[] = [];
    for (const card of originalField) {
      if (ids.has(card.instanceId)) {
        const replacement = slotCards.get(card.instanceId);
        if (replacement) next.push(replacement);
      } else {
        next.push(card);
      }
    }
    return next;
  };

  player.field = player.field.filter((card) => !ids.has(card.instanceId));
  returnCardsToDeck(state, player, outgoing, true);

  for (const { card: outgoingCard, hpRemaining, lostHp } of penalties) {
    const replacement = pickIncoming(state, player);
    assert(replacement, 'No quedan cartas en el mazo.');
    const hpBefore = Math.max(1, replacement.currentHp);
    const hpAfter = hpBefore - lostHp;
    const penalty: Extract<GameEvent, { type: 'swapPenalty' }> = {
      type: 'swapPenalty',
      playerId,
      outgoingInstanceId: outgoingCard.instanceId,
      incoming: { ...replacement, currentHp: hpBefore },
      amount: lostHp,
      hpBefore,
      hpAfter: Math.max(0, hpAfter),
      died: hpAfter <= 0,
    };

    if (hpAfter <= 0) {
      // La carta entrante se destruye por la penalización. Vuelve al mazo con
      // la vida que tenía antes de la penalización.
      replacement.currentHp = Math.max(1, hpBefore);
      resetCardForDeck(replacement, true);
      player.deck.push(replacement);
      shuffleDeck(state, player.deck);

      player.hp = Math.max(0, player.hp - 1);
      events.push({ type: 'life', playerId, amount: -1 });
      events.push(penalty);
      appendLog(
        state,
        'swap',
        `${outgoingCard.definition.name} vuelve al mazo con ${hpRemaining}/${outgoingCard.maxHp}. ` +
          `${replacement.definition.name} entra con -${lostHp} y queda destruida. ` +
          `${player.name} pierde 1 de vida (${player.hp}/${MAX_PLAYER_HP}).`,
        { playerId, cardName: replacement.definition.name, value: -1 },
      );

      if (applyGameOverIfNeeded(state, events)) {
        player.field = rebuildField();
        return { state, events };
      }

      const freeReplacement = drawOne(player);
      if (freeReplacement) {
        resetCardForField(freeReplacement, state.turnNumber);
        slotCards.set(outgoingCard.instanceId, freeReplacement);
        incomingIds.push(freeReplacement.instanceId);
        penalty.replacementInstanceId = freeReplacement.instanceId;
        appendLog(
          state,
          'swap',
          `Entra ${freeReplacement.definition.name} sin penalización (${freeReplacement.currentHp}/${freeReplacement.maxHp}).`,
          { playerId, cardName: freeReplacement.definition.name },
        );
      } else {
        appendLog(state, 'swap', `${player.name} no tiene cartas para reemplazar.`, { playerId });
      }
      continue;
    }

    replacement.currentHp = hpAfter;
    resetCardForField(replacement, state.turnNumber);
    slotCards.set(outgoingCard.instanceId, replacement);
    incomingIds.push(replacement.instanceId);

    if (lostHp > 0) {
      events.push(penalty);
      appendLog(
        state,
        'swap',
        `${outgoingCard.definition.name} vuelve al mazo con ${hpRemaining}/${outgoingCard.maxHp}. ` +
          `${replacement.definition.name} entra con -${lostHp} (${hpAfter}/${replacement.maxHp}).`,
        { playerId, cardName: replacement.definition.name, value: -lostHp },
      );
    } else {
      appendLog(
        state,
        'swap',
        `${outgoingCard.definition.name} vuelve al mazo con ${hpRemaining}/${outgoingCard.maxHp}. ` +
          `Entra ${replacement.definition.name} (${replacement.currentHp}/${replacement.maxHp}).`,
        { playerId, cardName: replacement.definition.name },
      );
    }
  }

  player.field = rebuildField();

  events.push({
    type: 'swap',
    playerId,
    outgoingInstanceIds: outgoing.map((card) => card.instanceId),
    incomingInstanceIds: incomingIds,
  });

  appendLog(
    state,
    'swap',
    `${player.name} cambia ${penalties.length} carta${penalties.length === 1 ? '' : 's'} y pasa el turno.`,
    { playerId, value: penalties.length },
  );

  endTurn(state, events);
  return { state, events };
}

/**
 * Cierra el turno por tiempo agotado.
 * Si hay un ataque declarado pero todavía sin tirada, se cancela.
 * No se permite cerrar mientras un ataque ya se está resolviendo.
 */
export function passTurn(input: GameState): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PLAY', 'La partida no está en curso.');
  const playerId = state.activePlayer;
  assert(playerId, 'No hay un turno activo.');

  if (state.pendingAttack) {
    assert(
      state.pendingAttack.stage === 'ROLL' && state.pendingAttack.roll === null,
      'El ataque ya se está resolviendo.',
    );
    state.pendingAttack = null;
  }

  events.push({ type: 'timeout', playerId });
  appendLog(state, 'timeout', `Se acabó el tiempo de ${state.players[playerId].name}.`, {
    playerId,
  });
  endTurn(state, events);
  return { state, events };
}

/**
 * Muerte de una carta: su dueño pierde 1 de vida, la carta vuelve al mazo y se
 * roba un reemplazo inmediato. Si la vida llega a 0 la partida termina.
 */
export function handleCardDeath(
  state: GameState,
  events: GameEvent[],
  ownerId: PlayerId,
  card: CardInstance,
): void {
  const player = state.players[ownerId];
  const index = player.field.findIndex((candidate) => candidate.instanceId === card.instanceId);
  if (index >= 0) player.field.splice(index, 1);

  const deathEvent: Extract<GameEvent, { type: 'death' }> = {
    type: 'death',
    playerId: ownerId,
    instanceId: card.instanceId,
    cardName: card.definition.name,
  };
  events.push(deathEvent);
  appendLog(state, 'death', `${card.definition.name} queda eliminada.`, {
    playerId: ownerId,
    cardName: card.definition.name,
  });

  player.hp = Math.max(0, player.hp - 1);
  events.push({ type: 'life', playerId: ownerId, amount: -1 });
  appendLog(
    state,
    'damage',
    `${player.name} pierde 1 de vida por la carta eliminada (${player.hp}/${MAX_PLAYER_HP}).`,
    { playerId: ownerId, value: -1 },
  );

  if (applyGameOverIfNeeded(state, events)) return;

  appendLog(state, 'system', `${card.definition.name} vuelve al mazo y se roba un reemplazo.`, {
    playerId: ownerId,
    cardName: card.definition.name,
  });
  card.exhaustedUntilTurn = 0;
  resetCardForDeck(card, false);
  player.deck.push(card);
  shuffleDeck(state, player.deck);

  const replacement = drawOne(player);
  if (replacement) {
    resetCardForField(replacement, state.turnNumber);
    // La nueva carta ocupa el hueco de la eliminada en vez de ir al final.
    player.field.splice(index >= 0 ? index : player.field.length, 0, replacement);
    deathEvent.replacementInstanceId = replacement.instanceId;
    events.push({
      type: 'replace',
      playerId: ownerId,
      instanceId: replacement.instanceId,
      cardName: replacement.definition.name,
    });
    appendLog(state, 'system', `Entra ${replacement.definition.name} en la mesa de ${player.name}.`, {
      playerId: ownerId,
      cardName: replacement.definition.name,
    });
  } else {
    appendLog(state, 'system', `${player.name} no tiene cartas para reemplazar.`, { playerId: ownerId });
  }
}

/** Cierra el turno actual y prepara el del rival. */
export function endTurn(state: GameState, events: GameEvent[]): void {
  if (state.phase === 'GAME_OVER') {
    state.pendingAttack = null;
    return;
  }
  const current = state.activePlayer;
  if (!current) {
    state.pendingAttack = null;
    return;
  }

  state.pendingAttack = null;
  clearTurnModifiers(state.players[current]);
  clearTurnModifiers(state.players[opponentOf(current)]);

  state.turnNumber += 1;
  let next = opponentOf(current);
  if (state.players[next].skipNextTurn) {
    state.players[next].skipNextTurn = false;
    events.push({ type: 'skipTurn', playerId: next });
    appendLog(
      state,
      'system',
      `${state.players[next].name} pierde su turno por Castigo Divino.`,
      { playerId: next },
    );
    state.turnNumber += 1;
    next = current;
  }
  state.activePlayer = next;
  beginTurn(state, events);
}

function beginTurn(state: GameState, events: GameEvent[]): void {
  const active = state.activePlayer;
  if (!active) return;
  const player = state.players[active];
  player.activeUsedThisTurn = false;

  for (const card of player.field) {
    card.actedThisTurn = state.turnNumber < card.exhaustedUntilTurn;
  }
  tickCooldowns(player);

  for (const card of player.field) {
    for (const effect of card.definition.passive?.effects ?? []) {
      if (effect.type !== 'regen' || card.currentHp <= 0) continue;
      const healed = healCard(card, effect.amount);
      if (healed > 0) {
        events.push({ type: 'heal', playerId: active, instanceId: card.instanceId, amount: healed });
        appendLog(state, 'heal', `${card.definition.name} regenera ${healed} de VID.`, {
          playerId: active,
          cardName: card.definition.name,
          value: healed,
        });
      }
    }
  }

  events.push({ type: 'turn', turn: state.turnNumber, playerId: active });
  appendLog(state, 'turn', `Turno ${state.turnNumber}: ${player.name}.`, { playerId: active });
}

/** Habilidad activa de soporte: gratuita, una por turno, sujeta a CD 3. */
export function activateActiveAbility(
  input: GameState,
  playerId: PlayerId,
  instanceId: string,
  target: AbilityTarget,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PLAY', 'Las habilidades activas solo se usan durante la partida.');
  assert(!state.pendingAttack, 'Termina el ataque antes de usar una habilidad.');
  assert(state.activePlayer === playerId, 'No es tu turno.');

  const player = state.players[playerId];
  assert(!player.activeUsedThisTurn, 'Ya has usado una habilidad activa este turno.');

  const card = findCardInField(player, instanceId);
  assert(card && card.currentHp > 0, 'La carta no está en tu mesa.');
  assert(!isFrozen(card, state.turnNumber), 'La carta está congelada y no puede actuar.');
  const ability = getActiveAbility(card);
  assert(ability, 'La habilidad no está disponible.');

  const opponent = state.players[opponentOf(playerId)];

  for (const effect of ability.effects) {
    switch (effect.type) {
      case 'heal': {
        const healTarget =
          effect.target === 'self' || target.kind === 'self'
            ? card
            : findCardInField(player, target.instanceId);
        assert(healTarget && healTarget.currentHp > 0, 'El objetivo de curación no es válido.');
        const healed = healCard(healTarget, effect.amount);
        if (healed > 0) {
          events.push({
            type: 'heal',
            playerId,
            instanceId: healTarget.instanceId,
            amount: healed,
          });
          appendLog(
            state,
            'heal',
            `${ability.name}: ${healTarget.definition.name} recupera ${healed} de VID.`,
            { playerId, cardName: healTarget.definition.name, value: healed },
          );
        }
        break;
      }
      case 'modifyAtk': {
        const atkTarget =
          effect.target === 'self'
            ? card
            : target.kind === 'card'
              ? findCardInField(opponent, target.instanceId)
              : undefined;
        assert(atkTarget && atkTarget.currentHp > 0, 'El objetivo del modificador no es válido.');
        atkTarget.atkModifier += effect.amount;
        appendLog(
          state,
          'ability',
          `${ability.name}: ${atkTarget.definition.name} recibe ${effect.amount > 0 ? '+' : ''}${effect.amount} de ATQ hasta el final del turno.`,
          { playerId, cardName: atkTarget.definition.name, value: effect.amount },
        );
        break;
      }
      case 'directCardDamage': {
        assert(target.kind === 'card', 'Debes elegir una carta rival.');
        const victim = findCardInField(opponent, target.instanceId);
        assert(victim && victim.currentHp > 0, 'La carta objetivo no es válida.');
        victim.currentHp -= effect.amount;
        events.push({
          type: 'damage',
          target: 'card',
          playerId: opponent.id,
          instanceId: victim.instanceId,
          amount: effect.amount,
          blocked: 0,
        });
        appendLog(
          state,
          'damage',
          `${ability.name} inflige ${effect.amount} de daño a ${victim.definition.name}.`,
          { playerId, cardName: victim.definition.name, value: effect.amount },
        );
        if (victim.currentHp <= 0) {
          handleCardDeath(state, events, opponent.id, victim);
          if ((state.phase as string) === 'GAME_OVER') {
            markAbilityUsed(card);
            player.activeUsedThisTurn = true;
            return { state, events };
          }
        }
        break;
      }
      case 'skipOpponentTurn': {
        if (!opponent.skipNextTurn) {
          opponent.skipNextTurn = true;
          appendLog(
            state,
            'ability',
            `${ability.name}: ${opponent.name} perderá su próximo turno.`,
            { playerId },
          );
        }
        break;
      }
      case 'freezeCard': {
        assert(target.kind === 'card', 'Debes elegir una carta rival.');
        const victim = findCardInField(opponent, target.instanceId);
        assert(victim && victim.currentHp > 0, 'La carta a congelar no es válida.');
        const untilTurn = state.turnNumber + effect.durationTurns + 1;
        victim.frozenUntilTurn = untilTurn;
        events.push({
          type: 'freeze',
          playerId: opponent.id,
          instanceId: victim.instanceId,
          untilTurn,
          cardName: victim.definition.name,
        });
        appendLog(
          state,
          'ability',
          `${ability.name}: ${victim.definition.name} queda congelada durante su próximo turno.`,
          { playerId, cardName: victim.definition.name },
        );
        break;
      }
      case 'teamHeal': {
        for (const ally of player.field) {
          if (ally.currentHp <= 0) continue;
          const healed = healCard(ally, effect.amount);
          if (healed <= 0) continue;
          events.push({
            type: 'heal',
            playerId,
            instanceId: ally.instanceId,
            amount: healed,
          });
          appendLog(
            state,
            'heal',
            `${ability.name}: ${ally.definition.name} recupera ${healed} de VID.`,
            { playerId, cardName: ally.definition.name, value: healed },
          );
        }
        break;
      }
      case 'chainAttack': {
        card.chainReady = true;
        appendLog(
          state,
          'ability',
          `${ability.name}: el próximo ataque de ${card.definition.name} encadenará a tres cartas.`,
          { playerId, cardName: card.definition.name },
        );
        break;
      }
      default:
        break;
    }
  }

  markAbilityUsed(card);
  player.activeUsedThisTurn = true;
  events.push({ type: 'ability', playerId, instanceId: card.instanceId, abilityName: ability.name });
  appendLog(state, 'ability', `${player.name} activa ${ability.name} con ${card.definition.name}.`, {
    playerId,
    cardName: card.definition.name,
  });

  if (ability.endsTurn) {
    endTurn(state, events);
  }

  return { state, events };
}

/** Utilidad para la UI: cartas vivas que aún pueden atacar. */
export function canCardAttack(card: CardInstance): boolean {
  return card.currentHp > 0 && !card.actedThisTurn;
}

export function playerCanAct(player: PlayerState): boolean {
  return player.field.some(canCardAttack);
}

export function otherPlayerId(playerId: PlayerId): PlayerId {
  return opponentOf(playerId);
}

export function assertGameExists(state: GameState | null): asserts state is GameState {
  if (!state) throw new GameError('No hay ninguna partida en curso.');
}

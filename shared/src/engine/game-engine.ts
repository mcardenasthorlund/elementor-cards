import { getCardDefinition } from '../data/cards.catalog';
import type { CardInstance } from '../models/card.model';
import type {
  AbilityTarget,
  ActionResult,
  GameEvent,
  GameState,
  NewGameConfig,
  PlayerId,
  PlayerState,
} from '../models/game-state.model';
import {
  getActiveAbility,
  healCard,
  healPlayer,
  markAbilityUsed,
} from './abilities';
import {
  createPlayerDeck,
  drawUpTo,
  moveFieldToUsed,
  resetPlayerRoundState,
  returnCardsToActiveDeck,
  shuffleDeck,
  tickActiveDeckCooldowns,
} from './deck-manager';
import { rollD6 } from './rng';
import {
  appendLog,
  assert,
  cloneState,
  findCardInField,
  findCardInHand,
  GameError,
  opponentOf,
} from './state-utils';

const STARTING_HP = 30;
const HAND_SIZE = 3;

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
    hp: STARTING_HP,
    hand: [],
    activeDeck: [],
    usedDeck: [],
    field: [],
    ready: false,
    mulliganUsed: false,
    attacksThisRound: 0,
  };
}

function initializeDeck(state: GameState, player: PlayerState): void {
  player.activeDeck = createPlayerDeck(player.id);
  shuffleDeck(state, player.activeDeck);
  drawUpTo(state, player, HAND_SIZE);
}

export function createGame(config: NewGameConfig = {}): GameState {
  const seed = config.seed ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const state: GameState = {
    gameId: config.gameId ?? createId(),
    round: 1,
    phase: 'PREPARE',
    players: {
      P1: createPlayer('P1', config.p1Name?.trim() || 'Jugador 1'),
      P2: createPlayer('P2', config.p2Name?.trim() || 'Jugador 2'),
    },
    currentAttacker: null,
    initiativeWinner: null,
    valSums: null,
    pendingAttack: null,
    rngState: seed >>> 0,
    winner: null,
    log: [],
    nextLogId: 1,
  };

  initializeDeck(state, state.players.P1);
  initializeDeck(state, state.players.P2);

  appendLog(state, 'system', `Comienza la partida: ${state.players.P1.name} vs ${state.players.P2.name}.`);
  appendLog(state, 'system', 'Cada jugador roba 3 cartas y dispone de 30 puntos de vida.');
  return state;
}

export function mulligan(
  input: GameState,
  playerId: PlayerId,
  instanceIds: string[],
): ActionResult {
  const state = cloneState(input);
  assert(state.phase === 'PREPARE', 'Solo se puede cambiar cartas en la fase de preparación.');
  const player = state.players[playerId];
  assert(!player.ready, 'Ya has confirmado tu jugada.');
  assert(!player.mulliganUsed, 'Solo se puede cambiar cartas una vez por ronda.');
  assert(new Set(instanceIds).size === instanceIds.length, 'Hay cartas repetidas en el cambio.');

  const cards = instanceIds.map((id) => {
    const card = findCardInHand(player, id);
    assert(card, 'La carta seleccionada no está en la mano.');
    return card;
  });

  if (cards.length > 0) {
    returnCardsToActiveDeck(state, player, cards);
    drawUpTo(state, player, HAND_SIZE);
  }

  player.mulliganUsed = true;
  appendLog(
    state,
    'system',
    cards.length === 0
      ? `${player.name} decide no cambiar cartas.`
      : `${player.name} cambia ${cards.length} carta${cards.length === 1 ? '' : 's'} y roba de nuevo.`,
  );

  return { state, events: [] };
}

export function deploy(input: GameState, playerId: PlayerId, instanceIds: string[]): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PREPARE', 'Solo se puede desplegar en la fase de preparación.');
  const player = state.players[playerId];
  assert(!player.ready, 'Ya has confirmado tu jugada.');
  assert(instanceIds.length >= 1 && instanceIds.length <= 3, 'Debes desplegar entre 1 y 3 cartas.');
  assert(new Set(instanceIds).size === instanceIds.length, 'Hay cartas repetidas en el despliegue.');

  const cards = instanceIds.map((id) => {
    const card = findCardInHand(player, id);
    assert(card, 'La carta seleccionada no está en la mano.');
    return card;
  });

  const ids = new Set(instanceIds);
  player.hand = player.hand.filter((card) => !ids.has(card.instanceId));
  for (const card of cards) {
    card.revealed = false;
    card.attackedThisRound = false;
    card.attacksReceivedThisRound = 0;
    card.abilityUsedThisRound = false;
    card.survivedAttackThisRound = false;
    player.field.push(card);
  }
  player.ready = true;

  appendLog(
    state,
    'system',
    `${player.name} despliega ${cards.length} carta${cards.length === 1 ? '' : 's'} boca abajo.`,
  );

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

  const p1Sum = state.players.P1.field.reduce(
    (total, card) => total + getCardDefinition(card.cardId).val,
    0,
  );
  const p2Sum = state.players.P2.field.reduce(
    (total, card) => total + getCardDefinition(card.cardId).val,
    0,
  );
  state.valSums = { P1: p1Sum, P2: p2Sum };

  const describe = (playerId: PlayerId): string =>
    state.players[playerId].field
      .map((card) => `${getCardDefinition(card.cardId).name} (Val ${getCardDefinition(card.cardId).val})`)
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
  startCombat(state, winner);
  appendLog(
    state,
    'initiative',
    `${state.players[winner].name} gana la iniciativa (menor Valoración: ${Math.min(p1Sum, p2Sum)}).`,
  );
}

function startCombat(state: GameState, winner: PlayerId): void {
  state.phase = 'COMBAT';
  state.initiativeWinner = winner;
  state.currentAttacker = winner;
  state.pendingAttack = null;
  for (const player of Object.values(state.players)) {
    for (const card of player.field) {
      card.attackedThisRound = false;
      card.attacksReceivedThisRound = 0;
      card.abilityUsedThisRound = false;
      card.survivedAttackThisRound = false;
    }
  }
}

export function rollInitiative(input: GameState, d6?: number): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'INITIATIVE_TIE', 'No hay desempate de iniciativa pendiente.');
  assert(!state.pendingAttack, 'Hay un ataque pendiente.');

  const value = d6 ?? rollD6(state);
  assert(value >= 1 && value <= 6, 'El dado debe estar entre 1 y 6.');
  const winner: PlayerId = value % 2 === 0 ? 'P1' : 'P2';
  startCombat(state, winner);

  events.push({ type: 'dice', purpose: 'initiative', value });
  appendLog(
    state,
    'dice',
    `Desempate de iniciativa: d6 = ${value} (${value % 2 === 0 ? 'par' : 'impar'}). ${state.players[winner].name} ataca primero.`,
    { playerId: winner, value },
  );

  return { state, events };
}

export function nextRound(input: GameState): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'ROUND_END', 'La ronda todavía no ha terminado.');

  moveFieldToUsed(state.players.P1);
  moveFieldToUsed(state.players.P2);
  tickActiveDeckCooldowns(state.players.P1);
  tickActiveDeckCooldowns(state.players.P2);

  resetPlayerRoundState(state.players.P1);
  resetPlayerRoundState(state.players.P2);

  state.round += 1;
  drawUpTo(state, state.players.P1, HAND_SIZE);
  drawUpTo(state, state.players.P2, HAND_SIZE);

  state.phase = 'PREPARE';
  state.currentAttacker = null;
  state.initiativeWinner = null;
  state.valSums = null;
  state.pendingAttack = null;

  events.push({ type: 'round', round: state.round });
  appendLog(state, 'round', `Comienza la ronda ${state.round}. Ambos jugadores roban hasta 3 cartas.`);

  return { state, events };
}

export function activateActiveAbility(
  input: GameState,
  instanceId: string,
  target: AbilityTarget,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'COMBAT', 'Las habilidades activas solo se pueden usar durante el combate.');
  assert(!state.pendingAttack, 'Termina la resolución del ataque antes de usar una habilidad activa.');

  const ownerEntry = (Object.entries(state.players) as [PlayerId, PlayerState][]).find(([, player]) =>
    player.field.some((card) => card.instanceId === instanceId),
  );
  assert(ownerEntry, 'La carta no está en el campo.');
  const [ownerId, owner] = ownerEntry;
  const card = findCardInField(owner, instanceId);
  assert(card, 'La carta no está en el campo.');
  assert(card.currentHp > 0, 'La carta está derrotada.');

  const ability = getActiveAbility(card);
  assert(ability, 'La habilidad no está disponible.');

  const definitions = ability.effects.filter((effect) => effect.type === 'heal');
  assert(definitions.length > 0, 'La habilidad no tiene un efecto activo implementado.');

  for (const effect of definitions) {
    if (effect.type !== 'heal') continue;
    if (target.kind === 'player') {
      assert(
        effect.target === 'player' || effect.target === 'allyOrPlayer',
        'Esta habilidad no puede curar al jugador.',
      );
      const healed = healPlayer(owner, effect.amount);
      if (healed > 0) {
        events.push({ type: 'heal', playerId: ownerId, amount: healed });
        appendLog(state, 'heal', `${ability.name}: ${owner.name} recupera ${healed} de vida.`, {
          playerId: ownerId,
          cardName: getCardDefinition(card.cardId).name,
          value: healed,
        });
      }
    } else {
      assert(
        effect.target === 'ally' || effect.target === 'allyOrPlayer',
        'Esta habilidad no puede curar a una carta.',
      );
      assert(target.kind === 'card', 'Debes elegir una carta aliada como objetivo.');
      assert(target.instanceId !== card.instanceId, 'Debes elegir otra carta aliada.');
      const ally = findCardInField(owner, target.instanceId);
      assert(ally && ally.currentHp > 0, 'La carta objetivo no es válida.');
      const healed = healCard(ally, effect.amount);
      if (healed > 0) {
        events.push({ type: 'heal', playerId: ownerId, instanceId: ally.instanceId, amount: healed });
        appendLog(
          state,
          'heal',
          `${ability.name}: ${getCardDefinition(card.cardId).name} cura ${healed} de VID a ${getCardDefinition(ally.cardId).name}.`,
          {
            playerId: ownerId,
            cardName: getCardDefinition(ally.cardId).name,
            value: healed,
          },
        );
      }
    }
  }

  markAbilityUsed(card);
  events.push({
    type: 'ability',
    playerId: ownerId,
    instanceId: card.instanceId,
    abilityName: ability.name,
  });
  appendLog(state, 'ability', `${owner.name} activa ${ability.name} con ${getCardDefinition(card.cardId).name}.`, {
    playerId: ownerId,
    cardName: getCardDefinition(card.cardId).name,
  });

  return { state, events };
}

/** Utilidad para la UI: cartas vivas que aun pueden atacar. */
export function canCardAttack(card: CardInstance): boolean {
  return card.currentHp > 0 && !card.attackedThisRound;
}

export function playerCanAct(player: PlayerState): boolean {
  return player.field.some(canCardAttack);
}

export function otherPlayerId(playerId: PlayerId): PlayerId {
  return opponentOf(playerId);
}

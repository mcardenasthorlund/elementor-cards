import { createElementCard, createSpecialCard } from '../data/card-factory';
import type { CardInstance, Element } from '../models/card.model';
import {
  MAX_PLAYER_HP,
  type ActionResult,
  type GameEvent,
  type GameState,
  type PlayerId,
  type PlayerState,
} from '../models/game-state.model';
import { resetCardForDeck, resetCardForField, shuffleDeck } from './deck-manager';
import { handleCardDeath, swapCardsWith } from './game-engine';
import { appendLog, applyGameOverIfNeeded, assert, cloneState } from './state-utils';

/**
 * Herramientas de superadmin para probar la partida. Todas las funciones son
 * puras: clonan el estado, emiten eventos normales (para que las animaciones y
 * el registro funcionen) y solo se permiten con la partida en juego y sin un
 * ataque pendiente.
 */
function assertDebugAllowed(state: GameState): void {
  assert(state.phase === 'PLAY', 'Superadmin solo funciona durante la partida.');
  assert(!state.pendingAttack, 'Termina el ataque pendiente antes de usar Superadmin.');
}

function slotOf(instanceId: string): number {
  const slot = Number(instanceId.split('-')[1]);
  return Number.isFinite(slot) ? slot : 0;
}

/** Deja a ambos jugadores con la misma vida (4 por defecto). */
export function debugSetBothLife(input: GameState, hp = 4): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assertDebugAllowed(state);

  const target = Math.max(1, Math.min(MAX_PLAYER_HP, Math.floor(hp)));
  for (const playerId of ['P1', 'P2'] as const) {
    const player = state.players[playerId];
    const amount = target - player.hp;
    player.hp = target;
    if (amount !== 0) events.push({ type: 'life', playerId, amount });
  }

  appendLog(state, 'system', `Superadmin: ambos jugadores quedan a ${target} de vida.`);
  return { state, events };
}

/**
 * Pone dos cartas normales del elemento elegido en los dos primeros huecos de
 * la mesa, sin gastar el turno. Sirve para preparar una fusión de prueba.
 */
export function debugSetTwoOfElement(
  input: GameState,
  playerId: PlayerId,
  element: Element,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assertDebugAllowed(state);
  assert(element !== 'arcoiris', 'Ese elemento no se puede fusionar.');

  const player = state.players[playerId];
  const count = Math.min(2, player.field.length);
  assert(count === 2, 'La mesa necesita dos huecos para preparar la fusión.');

  for (let index = 0; index < count; index += 1) {
    const slot = slotOf(player.field[index]!.instanceId);
    const card = createElementCard(state, playerId, slot, element);
    card.currentHp = card.maxHp;
    resetCardForField(card, state.turnNumber);
    player.field[index] = card;
    events.push({
      type: 'replace',
      playerId,
      instanceId: card.instanceId,
      cardName: card.definition.name,
    });
  }

  appendLog(
    state,
    'system',
    `Superadmin: dos cartas de ${element} preparadas para ${player.name}.`,
    { playerId },
  );
  return { state, events };
}

/** Elimina una carta de la mesa con la misma resolución que una muerte real. */
export function debugKillCard(
  input: GameState,
  playerId: PlayerId,
  instanceId: string,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assertDebugAllowed(state);

  const player = state.players[playerId];
  const card = player.field.find((candidate) => candidate.instanceId === instanceId);
  assert(card, 'Esa carta no está en la mesa.');

  appendLog(state, 'system', `Superadmin: elimina ${card.definition.name} de ${player.name}.`);
  handleCardDeath(state, events, playerId, card);
  return { state, events };
}

/**
 * Reemplaza una carta de la mesa por el Prisma Arcoíris, que aparece al
 * instante. Si el arcoíris ya estaba en el mazo se intercambia; si no existía,
 * la carta reemplazada se descarta para que el jugador siga teniendo 20 cartas.
 */
export function debugForceSpecial(
  input: GameState,
  playerId: PlayerId,
  replaceInstanceId: string,
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assertDebugAllowed(state);

  const player = state.players[playerId];
  const index = player.field.findIndex((card) => card.instanceId === replaceInstanceId);
  assert(index >= 0, 'Esa carta no está en la mesa.');

  const replaced = player.field[index]!;
  assert(
    replaced.definition.element !== 'arcoiris',
    'La carta elegida ya es el Prisma Arcoíris.',
  );

  const fieldSpecial = player.field.find((card) => card.definition.element === 'arcoiris');
  const deckSpecial = player.deck.find((card) => card.definition.element === 'arcoiris');
  let special = fieldSpecial ?? deckSpecial ?? null;

  if (fieldSpecial) {
    // Ya está en la mesa: se intercambia de posición con la carta elegida.
    const specialIndex = player.field.indexOf(fieldSpecial);
    player.field[specialIndex] = replaced;
    player.field[index] = fieldSpecial;
    special = fieldSpecial;
  } else {
    if (deckSpecial) {
      player.deck = player.deck.filter((card) => card !== deckSpecial);
    }
    if (deckSpecial) {
      resetCardForDeck(replaced, false);
      player.deck.push(replaced);
      shuffleDeck(state, player.deck);
    }
    if (!special) {
      special = createSpecialCard(playerId, slotOf(replaced.instanceId));
    }
    special.currentHp = special.maxHp;
    special.cooldownRemaining = 0;
    resetCardForField(special, state.turnNumber);
    player.field[index] = special;
  }

  events.push({
    type: 'replace',
    playerId,
    instanceId: special.instanceId,
    cardName: special.definition.name,
  });
  appendLog(
    state,
    'system',
    `Superadmin: ${special.definition.name} reemplaza a ${replaced.definition.name} en la mesa de ${player.name}.`,
    { playerId, cardName: special.definition.name },
  );
  return { state, events };
}

function nextFreeSlot(player: PlayerState): number {
  const used = new Set(
    [...player.field, ...player.deck].map((card) => slotOf(card.instanceId)),
  );
  let slot = 1;
  while (used.has(slot)) slot += 1;
  return slot;
}

/**
 * Cambia una carta de la mesa por otra del elemento elegido, aplicando la
 * penalización normal y terminando el turno. Si el mazo ya tiene una carta de
 * ese elemento la reutiliza; si no, genera una y descarta otra para mantener
 * las 20 cartas por jugador.
 */
export function debugSwapWithElement(
  input: GameState,
  playerId: PlayerId,
  instanceId: string,
  element: Element,
): ActionResult {
  assert(element !== 'arcoiris', 'Usa la herramienta Arcoíris para esa carta.');

  const pickIncoming = (state: GameState, player: PlayerState): CardInstance => {
    const existing = player.deck.find((card) => card.definition.element === element);
    if (existing) {
      player.deck = player.deck.filter((card) => card !== existing);
      return existing;
    }

    const discardable =
      player.deck.find((card) => card.definition.element !== 'arcoiris') ?? player.deck[0];
    if (discardable) {
      player.deck = player.deck.filter((card) => card !== discardable);
    }
    const slot = nextFreeSlot(player);
    return createElementCard(state, playerId, slot, element);
  };

  const result = swapCardsWith(input, playerId, [instanceId], pickIncoming);
  appendLog(
    result.state,
    'system',
    `Superadmin: cambio forzado a ${element} para ${result.state.players[playerId].name}.`,
    { playerId },
  );
  return result;
}

/** Deja a un jugador a 0 de vida y resuelve el final de la partida. */
export function debugLose(input: GameState, playerId: PlayerId): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assertDebugAllowed(state);

  const player = state.players[playerId];
  const amount = -player.hp;
  player.hp = 0;
  if (amount !== 0) events.push({ type: 'life', playerId, amount });
  appendLog(state, 'system', `Superadmin: ${player.name} pierde la partida.`, { playerId });
  applyGameOverIfNeeded(state, events);
  return { state, events };
}

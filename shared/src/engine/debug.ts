import { createSpecialCard } from '../data/card-factory';
import {
  MAX_PLAYER_HP,
  type ActionResult,
  type GameEvent,
  type GameState,
  type PlayerId,
} from '../models/game-state.model';
import { resetCardForDeck, resetCardForField, shuffleDeck } from './deck-manager';
import { handleCardDeath } from './game-engine';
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

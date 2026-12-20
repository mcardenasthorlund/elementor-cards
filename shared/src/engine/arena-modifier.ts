import {
  createFusedCard,
  isFusionBase,
  type FusionElement,
} from '../data/card-factory';
import type { CardInstance } from '../models/card.model';
import {
  ARENA_MODIFIER_IDS,
  type ArenaModifierId,
} from '../models/arena-modifier.model';
import type { GameEvent, GameState } from '../models/game-state.model';
import { randomInt } from './rng';

function slotOf(card: CardInstance, fallback: number): number {
  const slot = Number(card.instanceId.split('-')[1]);
  return Number.isFinite(slot) ? slot : fallback;
}

/** Convierte una carta Nv.1 en su forma fusionada conservando su identidad. */
function ascendCard(
  state: GameState,
  playerId: GameState['playerOrder'][number],
  card: CardInstance,
  index: number,
): CardInstance {
  if (!isFusionBase(card)) return card;

  const upgraded = createFusedCard(
    state,
    playerId,
    slotOf(card, index),
    card.definition.element as FusionElement,
    card.definition.passive,
  );
  // Conserva el id para que la UI y las selecciones sigan apuntando a la carta.
  upgraded.instanceId = card.instanceId;
  upgraded.currentHp = upgraded.maxHp;
  upgraded.actedThisTurn = card.actedThisTurn;
  upgraded.exhaustedUntilTurn = card.exhaustedUntilTurn;
  upgraded.frozenUntilTurn = card.frozenUntilTurn;
  upgraded.revealed = card.revealed;
  return upgraded;
}

function ascendSurvivors(state: GameState): void {
  for (const playerId of state.playerOrder) {
    const player = state.players[playerId];
    if (!player || player.eliminated || player.hp <= 0) continue;
    player.field = player.field.map((card, index) => ascendCard(state, playerId, card, index));
    player.deck = player.deck.map((card, index) => ascendCard(state, playerId, card, index));
  }
}

function liftExhaustion(state: GameState): void {
  for (const playerId of state.playerOrder) {
    const player = state.players[playerId];
    if (!player || player.eliminated || player.hp <= 0) continue;
    for (const card of player.field) {
      // Si atacó en este mismo turno, conserva actedThisTurn para no regalar
      // otro ataque ahora, pero pierde el agotamiento de los próximos turnos.
      const attackedThisTurn =
        card.actedThisTurn && card.exhaustedUntilTurn === state.turnNumber + 3;
      if (card.actedThisTurn && !attackedThisTurn) {
        card.actedThisTurn = false;
      }
      card.exhaustedUntilTurn = 0;
    }
  }
}

/** Aplica el efecto del modificador indicado. No consume aleatoriedad. */
export function applyArenaModifierEffect(state: GameState, modifier: ArenaModifierId): void {
  state.modifier = modifier;
  if (modifier === 'ascension') {
    ascendSurvivors(state);
  } else if (modifier === 'relentless') {
    liftExhaustion(state);
  }
}

/**
 * Activa un modificador aleatorio cuando una partida de 3+ jugadores se queda
 * con exactamente dos supervivientes. Solo se ejecuta una vez por partida.
 */
export function activateArenaModifierIfNeeded(state: GameState, events: GameEvent[]): void {
  if (state.modifier) return;
  if (state.playerOrder.length < 3) return;

  const alive = state.playerOrder.filter((playerId) => {
    const player = state.players[playerId];
    return Boolean(player) && !player!.eliminated && player!.hp > 0;
  });
  if (alive.length !== 2) return;

  const modifier = ARENA_MODIFIER_IDS[randomInt(state, ARENA_MODIFIER_IDS.length)]!;
  applyArenaModifierEffect(state, modifier);
  events.push({ type: 'modifier', modifier });
}

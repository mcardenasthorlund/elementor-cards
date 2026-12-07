import {
  createFusedCard,
  isFusionBase,
  type FusionElement,
} from '../data/card-factory';
import type { CardInstance } from '../models/card.model';
import type {
  ActionResult,
  GameEvent,
  GameState,
  PlayerId,
} from '../models/game-state.model';
import { drawOne, resetCardForField } from './deck-manager';
import { endTurn } from './game-engine';
import { appendLog, assert, cloneState } from './state-utils';

function slotOf(instanceId: string): number {
  const slot = Number(instanceId.split('-')[1]);
  return Number.isFinite(slot) ? slot : 0;
}

/**
 * Fusiona dos cartas del mismo elemento fusionable (Fuego, Gravedad, Hielo,
 * Viento, Rayo, Agua u Oscuridad): consume ambas, coloca la carta fusionada en
 * el hueco de la primera, roba un reemplazo para el segundo hueco y termina el
 * turno.
 */
export function fuseCards(
  input: GameState,
  playerId: PlayerId,
  instanceIds: [string, string],
): ActionResult {
  const state = cloneState(input);
  const events: GameEvent[] = [];
  assert(state.phase === 'PLAY', 'La partida no está en curso.');
  assert(!state.pendingAttack, 'Termina el ataque antes de fusionar.');
  assert(state.activePlayer === playerId, 'No es tu turno.');
  assert(instanceIds[0] !== instanceIds[1], 'Debes elegir dos cartas distintas.');

  const player = state.players[playerId];
  const firstIndex = player.field.findIndex((card) => card.instanceId === instanceIds[0]);
  const secondIndex = player.field.findIndex((card) => card.instanceId === instanceIds[1]);
  assert(firstIndex >= 0 && secondIndex >= 0, 'Las cartas deben estar en tu mesa.');

  const first = player.field[firstIndex]!;
  const second = player.field[secondIndex]!;
  assert(first.currentHp > 0 && second.currentHp > 0, 'No puedes fusionar cartas derrotadas.');
  assert(
    isFusionBase(first) && isFusionBase(second),
    'Solo puedes fusionar dos cartas de Fuego, Gravedad, Hielo, Viento, Rayo, Agua u Oscuridad sin fusionar.',
  );
  assert(
    first.definition.element === second.definition.element,
    'Las dos cartas deben ser del mismo elemento.',
  );

  const element = first.definition.element as FusionElement;
  const fused = createFusedCard(
    state,
    playerId,
    slotOf(first.instanceId),
    element,
    first.definition.passive,
  );
  fused.currentHp = fused.maxHp;
  resetCardForField(fused, state.turnNumber);

  const drawn = drawOne(player);
  assert(drawn, 'No quedan cartas en el mazo para completar la mesa.');
  resetCardForField(drawn, state.turnNumber);

  const sourceInstanceIds: [string, string] = [first.instanceId, second.instanceId];
  const sources: [CardInstance, CardInstance] = [first, second];

  player.field[firstIndex] = fused;
  player.field[secondIndex] = drawn;

  events.push({
    type: 'fusion',
    playerId,
    sourceInstanceIds,
    sources,
    fused,
    drawn,
  });
  events.push({
    type: 'replace',
    playerId,
    instanceId: fused.instanceId,
    cardName: fused.definition.name,
  });
  events.push({
    type: 'replace',
    playerId,
    instanceId: drawn.instanceId,
    cardName: drawn.definition.name,
  });

  appendLog(
    state,
    'ability',
    `${first.definition.name} y ${second.definition.name} se fusionan en ${fused.definition.name}.`,
    { playerId, cardName: fused.definition.name },
  );
  appendLog(state, 'system', `Entra ${drawn.definition.name} para completar la mesa.`, {
    playerId,
    cardName: drawn.definition.name,
  });

  endTurn(state, events);
  return { state, events };
}

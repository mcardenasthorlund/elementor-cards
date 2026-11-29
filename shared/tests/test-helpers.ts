import { expect } from 'vitest';
import type { CardInstance } from '../src/models/card.model';
import type { GameState, PlayerId } from '../src/models/game-state.model';
import {
  createCardInstance,
  createGame,
  declareAttack,
  respondPreAttack,
  rollAttack,
  type ActionResult,
} from '../src/index';

export function makeCard(cardId: string, playerId: PlayerId): CardInstance {
  const card = createCardInstance(cardId, playerId);
  card.revealed = true;
  return card;
}

export function setupCombat(
  p1Cards: string[],
  p2Cards: string[],
  first: PlayerId = 'P1',
): GameState {
  const state = createGame({ seed: 1, p1Name: 'Jugador 1', p2Name: 'Jugador 2' });
  state.phase = 'COMBAT';
  state.round = 1;
  state.currentAttacker = first;
  state.initiativeWinner = first;
  state.players.P1.hand = [];
  state.players.P2.hand = [];
  state.players.P1.activeDeck = [];
  state.players.P2.activeDeck = [];
  state.players.P1.usedDeck = [];
  state.players.P2.usedDeck = [];
  state.players.P1.field = p1Cards.map((cardId) => makeCard(cardId, 'P1'));
  state.players.P2.field = p2Cards.map((cardId) => makeCard(cardId, 'P2'));
  state.pendingAttack = null;
  return state;
}

export function attackAndRoll(
  state: GameState,
  attackerId: string,
  targetId: string | null,
  roll: number,
): ActionResult {
  let result = declareAttack(state, attackerId, targetId);
  if (result.state.pendingAttack?.stage === 'PRE_ATTACK') {
    result = respondPreAttack(result.state, false);
  }
  expect(result.state.pendingAttack?.stage).toBe('ROLL');
  return rollAttack(result.state, roll);
}

export function fieldId(state: GameState, playerId: PlayerId, index = 0): string {
  const card = state.players[playerId].field[index];
  expect(card).toBeDefined();
  return card!.instanceId;
}

import { describe, expect, it } from 'vitest';
import {
  createFusedCard,
  createGame,
  declareAttack,
  prepare,
  rollAttack,
  rollCounter,
  rollInitiative,
  rollWeightedD6,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 31): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  state.activePlayer = 'P1';
  state.turnNumber = 1;
  return state;
}

function makeGalaxia(state: GameState, playerId: 'P1' | 'P2'): ReturnType<typeof createFusedCard> {
  const card = createFusedCard(state, playerId, 30, 'gravedad', null);
  card.definition.atk = 2;
  card.definition.damage = [1, 1, 1, 1, 1, 1];
  card.currentHp = card.maxHp;
  card.actedThisTurn = false;
  card.exhaustedUntilTurn = 0;
  return card;
}

describe('habilidad especial de Galaxia', () => {
  it('reduce un 50 % el daño de los ataques recibidos', () => {
    const state = startedGame();
    const galaxia = makeGalaxia(state, 'P2');
    state.players.P2.field[0] = galaxia;
    const attacker = state.players.P1.field[0]!;
    attacker.definition.atk = 6;
    attacker.definition.damage = [3, 4, 4, 5, 6, 6];
    attacker.definition.passive = null;
    attacker.definition.active = null;
    attacker.currentHp = 10;
    const before = galaxia.currentHp;

    const declared = declareAttack(state, attacker.instanceId, galaxia.instanceId);
    const result = rollAttack(declared.state, 6);
    const dealt = before - result.state.players.P2.field[0]!.currentHp;

    expect(dealt).toBe(3);
  });

  it('multiplica por 1,5 el contraataque que recibe', () => {
    const state = startedGame();
    const galaxia = makeGalaxia(state, 'P1');
    state.players.P1.field[0] = galaxia;
    const defender = state.players.P2.field[0]!;
    defender.definition.atk = 5;
    defender.definition.ca = 3;
    defender.definition.passive = null;
    defender.definition.active = null;
    defender.currentHp = 20;
    defender.maxHp = 20;
    galaxia.currentHp = 11;

    const declared = declareAttack(state, galaxia.instanceId, defender.instanceId);
    const attacked = rollAttack(declared.state, 1);
    expect(attacked.state.pendingAttack?.stage).toBe('COUNTER');

    const countered = rollCounter(attacked.state, 6);
    const dealt = 11 - countered.state.players.P1.field[0]!.currentHp;

    expect(dealt).toBe(5);
  });

  it('sesga el dado del contraataque hacia valores altos', () => {
    const state = createGame({ seed: 99 });
    const counts = [0, 0, 0, 0, 0, 0];
    for (let index = 0; index < 600; index += 1) {
      counts[rollWeightedD6(state, [1, 1, 1, 2, 3, 4]) - 1]! += 1;
    }

    const low = counts[0]! + counts[1]! + counts[2]!;
    const high = counts[3]! + counts[4]! + counts[5]!;
    expect(high).toBeGreaterThan(low);
    expect(counts[5]).toBeGreaterThan(counts[0]!);
    expect(counts[5]).toBeGreaterThan(counts[1]!);
    expect(counts[5]).toBeGreaterThan(counts[2]!);
  });

  it('declara los tres efectos en la pasiva de fusión', () => {
    const state = startedGame();
    const galaxia = makeGalaxia(state, 'P1');
    const types = galaxia.definition.fusionPassive?.effects.map((effect) => effect.type) ?? [];

    expect(types).toEqual([
      'incomingAttackMultiplier',
      'incomingCounterMultiplier',
      'counterRollBias',
    ]);
  });
});

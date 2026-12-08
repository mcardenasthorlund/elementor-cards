import { describe, expect, it } from 'vitest';
import {
  createFusedCard,
  createGame,
  declareAttack,
  getAttackPrompt,
  prepare,
  resolveAttackCurse,
  rollAttack,
  rollCounter,
  rollInitiative,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 41): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  state.activePlayer = 'P1';
  state.turnNumber = 1;
  return state;
}

function makeMuerte(state: GameState, playerId: 'P1' | 'P2') {
  const card = createFusedCard(state, playerId, 30, 'oscuridad', null);
  card.definition.atk = 0;
  card.definition.damage = [0, 0, 0, 0, 0, 0];
  card.currentHp = card.maxHp;
  return card;
}

function makeAttacker(state: GameState, hp = 10) {
  const card = state.players.P1.field[0]!;
  card.definition.atk = 2;
  card.definition.damage = [1, 1, 1, 1, 1, 1];
  card.definition.passive = null;
  card.definition.active = null;
  card.currentHp = hp;
  card.maxHp = Math.max(hp, card.maxHp);
  return card;
}

function makeTarget(state: GameState, index: number, atk = 0) {
  const card = state.players.P2.field[index]!;
  card.definition.atk = atk;
  card.definition.passive = null;
  card.definition.active = null;
  card.currentHp = 20;
  card.maxHp = 20;
  return card;
}

describe('Aura de muerte', () => {
  it('drena 1 de VID al atacante rival, además del contraataque', () => {
    const state = startedGame();
    const muerte = makeMuerte(state, 'P2');
    state.players.P2.field[0] = muerte;
    const target = makeTarget(state, 1, 4);
    const attacker = makeAttacker(state);

    const declared = declareAttack(state, attacker.instanceId, target.instanceId);
    const attacked = rollAttack(declared.state, 1);
    expect(attacked.state.pendingAttack?.stage).toBe('COUNTER');

    const countered = rollCounter(attacked.state, 6);
    // El contraataque se aplica primero y el aura queda pendiente.
    expect(countered.state.pendingAttack?.stage).toBe('CURSE');
    expect(countered.state.players.P1.field[0]!.currentHp).toBe(8);
    expect(countered.events.some((event) => event.type === 'curse')).toBe(false);
    const prompt = getAttackPrompt(countered.state);
    expect(prompt?.kind).toBe('curse');

    const cursed = resolveAttackCurse(countered.state);
    const finalAttacker = cursed.state.players.P1.field[0]!;
    const aura = cursed.events.find((event) => event.type === 'curse');

    expect(aura?.type).toBe('curse');
    // CA 2 del contraataque + 1 del aura.
    expect(finalAttacker.currentHp).toBe(7);
    expect(cursed.state.pendingAttack).toBeNull();
  });

  it('no drena si La Muerte está derrotada', () => {
    const state = startedGame();
    const muerte = makeMuerte(state, 'P2');
    muerte.currentHp = 0;
    state.players.P2.field[0] = muerte;
    const target = makeTarget(state, 1, 0);
    const attacker = makeAttacker(state);

    const declared = declareAttack(state, attacker.instanceId, target.instanceId);
    const attacked = rollAttack(declared.state, 1);
    const countered = rollCounter(attacked.state, 6);

    expect(countered.state.players.P1.field[0]!.currentHp).toBe(10);
    expect(countered.state.pendingAttack).toBeNull();
    expect(countered.events.some((event) => event.type === 'curse')).toBe(false);
  });

  it('no castiga los ataques del propio dueño de La Muerte', () => {
    const state = startedGame();
    const attacker = makeAttacker(state);
    const muerte = makeMuerte(state, 'P1');
    state.players.P1.field[0] = muerte;
    // El atacante propio ocupa otro hueco para que La Muerte siga viva.
    state.players.P1.field[1] = attacker;
    const target = makeTarget(state, 0, 0);

    const declared = declareAttack(state, attacker.instanceId, target.instanceId);
    const attacked = rollAttack(declared.state, 1);
    const countered = rollCounter(attacked.state, 6);

    expect(countered.state.players.P1.field[1]!.currentHp).toBe(10);
  });

  it('puede matar al atacante y resolver su reemplazo', () => {
    const state = startedGame();
    const muerte = makeMuerte(state, 'P2');
    state.players.P2.field[0] = muerte;
    const target = makeTarget(state, 1, 0);
    const attacker = makeAttacker(state, 1);

    const declared = declareAttack(state, attacker.instanceId, target.instanceId);
    const attacked = rollAttack(declared.state, 1);
    const countered = rollCounter(attacked.state, 6);
    expect(countered.state.pendingAttack?.stage).toBe('CURSE');
    expect(countered.state.players.P1.field[0]!.currentHp).toBe(1);

    const cursed = resolveAttackCurse(countered.state);

    expect(cursed.state.players.P1.hp).toBe(9);
    expect(cursed.state.players.P1.field).toHaveLength(3);
    expect(cursed.events.some((event) => event.type === 'death')).toBe(true);
  });

  it('La Muerte conserva el ataque dividido y el aura', () => {
    const state = startedGame();
    const muerte = makeMuerte(state, 'P1');

    expect(muerte.definition.name).toBe('La Muerte');
    expect(muerte.definition.splitAttack).toBe(true);
    expect(muerte.definition.fusionPassive?.effects).toContainEqual({
      type: 'punishRivalAttackers',
      amount: 1,
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  activateActiveAbility,
  createFusedCard,
  createGame,
  declareAttack,
  getAttackPrompt,
  passTurn,
  prepare,
  resolveAttackCurse,
  rollAttack,
  rollCounter,
  rollInitiative,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 73): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  state.activePlayer = 'P1';
  state.turnNumber = 1;
  return state;
}

function placeFused(
  state: GameState,
  playerId: 'P1' | 'P2',
  element: 'luz' | 'oscuridad',
  hp: number,
): ReturnType<typeof createFusedCard> {
  const card = createFusedCard(state, playerId, 0, element, null);
  card.currentHp = hp;
  card.maxHp = Math.max(hp, card.maxHp);
  card.definition.passive = null;
  state.players[playerId].field[0] = card;
  return card;
}

function placeTarget(state: GameState, index: number, atk = 0): ReturnType<typeof createFusedCard> {
  const card = state.players.P2.field[index]!;
  card.definition.atk = atk;
  card.definition.passive = null;
  card.definition.active = null;
  card.currentHp = 30;
  card.maxHp = 30;
  return card;
}

describe('Arcángel y La Muerte', () => {
  it('crea a Arcángel con Castigo Divino (CD 4)', () => {
    const state = startedGame();
    const angel = placeFused(state, 'P1', 'luz', 11);

    expect(angel.definition.name).toBe('Arcángel');
    expect(angel.definition.splitAttack).toBe(true);
    expect(angel.definition.active).toMatchObject({
      name: 'Castigo Divino',
      timing: 'active',
      cooldown: 4,
      effects: [{ type: 'skipOpponentTurn' }],
    });
  });

  it('Castigo Divino permite seguir atacando y salta el próximo turno rival', () => {
    const state = startedGame();
    const angel = placeFused(state, 'P1', 'luz', 11);
    const target = placeTarget(state, 1, 0);
    angel.actedThisTurn = false;
    angel.exhaustedUntilTurn = 0;

    const used = activateActiveAbility(state, 'P1', angel.instanceId, { kind: 'self' });

    expect(used.state.activePlayer).toBe('P1');
    expect(used.state.players.P2.skipNextTurn).toBe(true);
    expect(used.state.players.P1.activeUsedThisTurn).toBe(true);
    expect(used.state.players.P1.field[0]!.cooldownRemaining).toBe(4);

    // Puede seguir atacando tras usar la habilidad.
    expect(() =>
      declareAttack(used.state, angel.instanceId, target.instanceId),
    ).not.toThrow();

    const passed = passTurn(used.state);
    expect(passed.state.activePlayer).toBe('P1');
    expect(passed.state.turnNumber).toBe(3);
    expect(passed.state.players.P2.skipNextTurn).toBe(false);
    expect(passed.events.some((event) => event.type === 'skipTurn')).toBe(true);
  });

  it('Arcángel hace un 50 % más de daño a La Muerte', () => {
    const state = startedGame();
    const angel = placeFused(state, 'P1', 'luz', 11);
    angel.definition.atk = 10;
    angel.definition.damage = [1, 1, 1, 1, 1, 10];
    const muerte = placeFused(state, 'P2', 'oscuridad', 30);

    const declared = declareAttack(state, angel.instanceId, muerte.instanceId);
    const result = rollAttack(declared.state, 6);
    const damage = result.events.find(
      (event): event is Extract<typeof event, { type: 'damage' }> => event.type === 'damage',
    );

    expect(damage?.amount).toBe(15);
  });

  it('el aura de La Muerte hace 2 cuando contraataca con éxito a Arcángel', () => {
    const state = startedGame();
    const angel = placeFused(state, 'P1', 'luz', 20);
    angel.definition.atk = 1;
    angel.definition.damage = [1, 1, 1, 1, 1, 1];
    const muerte = placeFused(state, 'P2', 'oscuridad', 30);
    muerte.definition.atk = 4;

    const declared = declareAttack(state, angel.instanceId, muerte.instanceId);
    const attacked = rollAttack(declared.state, 1);
    expect(attacked.state.pendingAttack?.stage).toBe('COUNTER');

    const countered = rollCounter(attacked.state, 6);
    expect(countered.state.pendingAttack?.stage).toBe('CURSE');
    expect(countered.state.players.P1.field[0]!.currentHp).toBe(18);
    const prompt = getAttackPrompt(countered.state);
    expect(prompt?.kind).toBe('curse');
    if (prompt?.kind !== 'curse') return;
    expect(prompt.amount).toBe(2);

    const cursed = resolveAttackCurse(countered.state);
    const curse = cursed.events.find((event) => event.type === 'curse');
    expect(curse?.type).toBe('curse');
    if (curse?.type !== 'curse') return;
    expect(curse.amount).toBe(2);
    expect(cursed.state.players.P1.field[0]!.currentHp).toBe(16);
  });

  it('el aura de La Muerte hace 1 si el contraataque falla', () => {
    const state = startedGame();
    const angel = placeFused(state, 'P1', 'luz', 20);
    angel.definition.atk = 1;
    angel.definition.damage = [1, 1, 1, 1, 1, 1];
    const muerte = placeFused(state, 'P2', 'oscuridad', 30);
    muerte.definition.atk = 4;

    const declared = declareAttack(state, angel.instanceId, muerte.instanceId);
    const attacked = rollAttack(declared.state, 1);
    const countered = rollCounter(attacked.state, 1);

    expect(countered.state.pendingAttack?.stage).toBe('CURSE');
    const cursed = resolveAttackCurse(countered.state);
    const curse = cursed.events.find((event) => event.type === 'curse');
    expect(curse?.type).toBe('curse');
    if (curse?.type !== 'curse') return;
    expect(curse.amount).toBe(1);
  });

  it('el aura normal de La Muerte sigue siendo 1 contra un atacante que no es Arcángel', () => {
    const state = startedGame();
    const attacker = state.players.P1.field[0]!;
    attacker.definition.atk = 1;
    attacker.definition.damage = [1, 1, 1, 1, 1, 1];
    attacker.definition.passive = null;
    attacker.definition.active = null;
    attacker.currentHp = 20;
    attacker.maxHp = 20;
    const muerte = placeFused(state, 'P2', 'oscuridad', 30);
    muerte.definition.atk = 4;

    const declared = declareAttack(state, attacker.instanceId, muerte.instanceId);
    const attacked = rollAttack(declared.state, 1);
    const countered = rollCounter(attacked.state, 6);
    const cursed = resolveAttackCurse(countered.state);
    const curse = cursed.events.find((event) => event.type === 'curse');

    expect(curse?.type).toBe('curse');
    if (curse?.type !== 'curse') return;
    expect(curse.amount).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import {
  createFusedFireCard,
  createGame,
  declareAttack,
  fuseCards,
  prepare,
  rollAttack,
  rollInitiative,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 21): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  state.activePlayer = 'P1';
  return state;
}

function makeFire(state: GameState, index: number): void {
  const card = state.players.P1.field[index]!;
  card.definition.element = 'fuego';
  card.definition.name = 'Fuego';
  card.definition.tier = 1;
  card.currentHp = card.maxHp;
}

function makeGravity(state: GameState, index: number): void {
  const card = state.players.P1.field[index]!;
  card.definition.element = 'gravedad';
  card.definition.name = 'Gravedad';
  card.definition.tier = 1;
  card.currentHp = card.maxHp;
}

describe('fusión de cartas', () => {
  it('fusiona dos cartas de fuego en Magma y completa la mesa', () => {
    const state = startedGame();
    makeFire(state, 0);
    makeFire(state, 1);
    const first = state.players.P1.field[0]!;
    const second = state.players.P1.field[1]!;
    const inherited = first.definition.passive;

    const result = fuseCards(state, 'P1', [first.instanceId, second.instanceId]);
    const player = result.state.players.P1;
    const fused = player.field[0]!;
    const fusion = result.events.find((event) => event.type === 'fusion');

    expect(fused.definition.name).toBe('Magma');
    expect(fused.definition.tier).toBe(2);
    expect(fused.maxHp).toBe(11);
    expect(fused.currentHp).toBe(11);
    expect(fused.definition.splitAttack).toBe(true);
    expect(fused.definition.passive).toEqual(inherited);
    expect(fused.definition.atk).toBeGreaterThanOrEqual(2);
    expect(fused.definition.atk).toBeLessThanOrEqual(7);
    expect(player.field).toHaveLength(3);
    // La fusión consume dos cartas y produce una: el total baja en 1.
    expect(player.field.length + player.deck.length).toBe(19);
    expect(result.state.activePlayer).toBe('P2');
    expect(fusion?.type).toBe('fusion');
    if (fusion?.type !== 'fusion') throw new Error('Sin evento de fusión');
    expect(fusion.sources).toHaveLength(2);
    expect(fusion.fused.instanceId).toBe(fused.instanceId);
    expect(player.field[1]!.instanceId).toBe(fusion.drawn?.instanceId);
  });

  it('fusiona dos cartas de gravedad en Galaxia y completa la mesa', () => {
    const state = startedGame();
    makeGravity(state, 0);
    makeGravity(state, 1);
    const first = state.players.P1.field[0]!;
    const second = state.players.P1.field[1]!;
    const inherited = first.definition.passive;

    const result = fuseCards(state, 'P1', [first.instanceId, second.instanceId]);
    const player = result.state.players.P1;
    const fused = player.field[0]!;
    const fusion = result.events.find((event) => event.type === 'fusion');

    expect(fused.definition.name).toBe('Galaxia');
    expect(fused.definition.element).toBe('gravedad');
    expect(fused.definition.tier).toBe(2);
    expect(fused.maxHp).toBe(11);
    expect(fused.currentHp).toBe(11);
    expect(fused.definition.splitAttack).toBe(true);
    expect(fused.definition.passive).toEqual(inherited);
    expect(player.field).toHaveLength(3);
    expect(player.field.length + player.deck.length).toBe(19);
    expect(result.state.activePlayer).toBe('P2');
    expect(fusion?.type).toBe('fusion');
    if (fusion?.type !== 'fusion') throw new Error('Sin evento de fusión');
    expect(fusion.fused.instanceId).toBe(fused.instanceId);
    expect(player.field[1]!.instanceId).toBe(fusion.drawn?.instanceId);
  });

  it.each([
    ['hielo', 'Hielo', 'Permafrost', 'permafrost'],
    ['viento', 'Viento', 'Tornado', 'tornado'],
    ['rayo', 'Rayo', 'Tormenta', 'tormenta'],
    ['agua', 'Agua', 'Tsunami', 'tsunami'],
    ['oscuridad', 'Oscuridad', 'La Muerte', 'muerte'],
    ['luz', 'Luz', 'Arcángel', 'arcangel'],
    ['tierra', 'Tierra', 'Isla', 'isla'],
  ] as const)(
    'fusiona dos cartas del mismo elemento en su Nv.2',
    (element, label, fusedName, suffix) => {
      const state = startedGame();
      for (const index of [0, 1]) {
        const card = state.players.P1.field[index]!;
        card.definition.element = element;
        card.definition.name = label;
        card.definition.tier = 1;
        card.currentHp = card.maxHp;
      }
      const first = state.players.P1.field[0]!;
      const second = state.players.P1.field[1]!;
      const inherited = first.definition.passive;

      const result = fuseCards(state, 'P1', [first.instanceId, second.instanceId]);
      const player = result.state.players.P1;
      const fused = player.field[0]!;
      const fusion = result.events.find((event) => event.type === 'fusion');

      expect(fused.definition.name).toBe(fusedName);
      expect(fused.definition.element).toBe(element);
      expect(fused.definition.tier).toBe(2);
      expect(fused.definition.splitAttack).toBe(true);
      expect(fused.definition.passive).toEqual(inherited);
      expect(fused.instanceId).toContain(suffix);
      expect(fused.maxHp).toBe(11);
      expect(player.field.length + player.deck.length).toBe(19);
      expect(result.state.activePlayer).toBe('P2');
      expect(fusion?.type).toBe('fusion');
    },
  );

  it('rechaza elementos distintos o cartas ya fusionadas', () => {
    const state = startedGame();
    const first = state.players.P1.field[0]!;
    const second = state.players.P1.field[1]!;
    first.definition.element = 'agua';
    second.definition.element = 'tierra';
    expect(() => fuseCards(state, 'P1', [first.instanceId, second.instanceId])).toThrow(
      'mismo elemento',
    );

    makeFire(state, 0);
    makeFire(state, 1);
    state.players.P1.field[1]!.definition.tier = 2;
    expect(() =>
      fuseCards(state, 'P1', [
        state.players.P1.field[0]!.instanceId,
        state.players.P1.field[1]!.instanceId,
      ]),
    ).toThrow('Fuego');
  });

  it('rechaza fusionar elementos distintos', () => {
    const state = startedGame();
    makeFire(state, 0);
    makeGravity(state, 1);
    const first = state.players.P1.field[0]!;
    const second = state.players.P1.field[1]!;
    expect(() => fuseCards(state, 'P1', [first.instanceId, second.instanceId])).toThrow(
      'mismo elemento',
    );
  });

  it('rechaza fusionar la misma carta', () => {
    const state = startedGame();
    makeFire(state, 0);
    makeFire(state, 1);
    const id = state.players.P1.field[0]!.instanceId;
    expect(() => fuseCards(state, 'P1', [id, id])).toThrow('distintas');
  });
});

describe('ataque repartido de Magma', () => {
  function splitState(): GameState {
    const state = startedGame();
    const slot = Number(state.players.P1.field[0]!.instanceId.split('-')[1]);
    const fused = createFusedFireCard(state, 'P1', slot, null);
    fused.definition.atk = 6;
    fused.definition.damage = [3, 4, 4, 5, 6, 6];
    fused.currentHp = fused.maxHp;
    state.players.P1.field[0] = fused;
    state.turnNumber = 1;
    state.players.P1.field[0]!.actedThisTurn = false;
    state.players.P1.field[0]!.exhaustedUntilTurn = 0;
    return state;
  }

  it('reparte el daño entre dos cartas y termina el turno', () => {
    const state = splitState();
    const attacker = state.players.P1.field[0]!;
    const target1 = state.players.P2.field[0]!;
    const target2 = state.players.P2.field[1]!;
    target1.currentHp = 10;
    target1.maxHp = 10;
    target2.currentHp = 10;
    target2.maxHp = 10;
    target1.definition.passive = null;
    target2.definition.passive = null;
    target1.definition.active = null;
    target2.definition.active = null;

    const declared = declareAttack(
      state,
      attacker.instanceId,
      target1.instanceId,
      target2.instanceId,
    );
    expect(declared.state.pendingAttack?.split).toBe(true);

    const result = rollAttack(declared.state, 6);
    const damageEvents = result.events.filter((event) => event.type === 'damage');
    const total = damageEvents.reduce(
      (sum, event) => sum + (event.type === 'damage' ? event.amount : 0),
      0,
    );

    const base = attacker.definition.damage[5];
    const amounts = damageEvents
      .map((event) => (event.type === 'damage' ? event.amount : 0))
      .sort((a, b) => a - b);

    expect(damageEvents).toHaveLength(2);
    expect(total).toBe(Math.round(base * 1.5));
    expect(amounts).toEqual([Math.round(base * 0.5), base]);
    expect(result.state.pendingAttack).toBeNull();
    expect(result.state.activePlayer).toBe('P2');
    expect(result.events.some((event) => event.type === 'dice' && event.purpose === 'counter')).toBe(
      false,
    );
  });

  it('rechaza el reparto con una carta normal', () => {
    const state = startedGame();
    const attacker = state.players.P1.field[0]!;
    const target1 = state.players.P2.field[0]!;
    const target2 = state.players.P2.field[1]!;
    expect(() =>
      declareAttack(state, attacker.instanceId, target1.instanceId, target2.instanceId),
    ).toThrow('repartir');
  });
});

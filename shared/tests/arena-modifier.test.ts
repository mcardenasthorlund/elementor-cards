import { describe, expect, it } from 'vitest';
import {
  ARENA_MODIFIER_IDS,
  applyArenaModifierEffect,
  applyGameOverIfNeeded,
  caForAtk,
  createGame,
  debugLose,
  declareAttack,
  passTurn,
  rollAttack,
  rollCounter,
  resolveReroll,
  toGameView,
  type ArenaModifierId,
  type GameEvent,
  type GameState,
} from '../src/index';
import { makeCard, passive } from './test-helpers';

function threePlayers(seed = 71): GameState {
  return createGame({
    seed,
    players: [{ name: 'Alfa' }, { name: 'Bravo' }, { name: 'Charlie' }],
  });
}

function playableThree(seed = 71): GameState {
  const state = threePlayers(seed);
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  state.initiativeWinner = 'P1';
  state.turnNumber = 1;
  state.pendingAttack = null;
  state.players.P1.field = [
    makeCard({ playerId: 'P1', instanceId: 'P1-0', atk: 4, hp: 12 }),
    makeCard({ playerId: 'P1', instanceId: 'P1-1', atk: 4, hp: 12 }),
    makeCard({ playerId: 'P1', instanceId: 'P1-2', atk: 4, hp: 12 }),
  ];
  state.players.P2.field = [
    makeCard({ playerId: 'P2', instanceId: 'P2-0', hp: 12 }),
    makeCard({ playerId: 'P2', instanceId: 'P2-1', hp: 12 }),
    makeCard({ playerId: 'P2', instanceId: 'P2-2', hp: 12 }),
  ];
  state.players.P3.field = [
    makeCard({ playerId: 'P3', instanceId: 'P3-0', hp: 12 }),
    makeCard({ playerId: 'P3', instanceId: 'P3-1', hp: 12 }),
    makeCard({ playerId: 'P3', instanceId: 'P3-2', hp: 12 }),
  ];
  return state;
}

function useModifier(state: GameState, modifier: ArenaModifierId): GameState {
  const next = structuredClone(state);
  applyArenaModifierEffect(next, modifier);
  return next;
}

describe('Modificadores de arena', () => {
  it('se activa una sola vez al quedar dos vivos en una partida de 3', () => {
    const state = playableThree();
    const first = debugLose(state, 'P2');
    expect(first.state.phase).toBe('PLAY');
    expect(first.state.modifier).not.toBeNull();
    expect(ARENA_MODIFIER_IDS).toContain(first.state.modifier);
    expect(first.events.some((event) => event.type === 'modifier')).toBe(true);

    const chosen = first.state.modifier;
    const second = debugLose(first.state, 'P1');
    expect(second.state.phase).toBe('GAME_OVER');
    expect(second.state.modifier).toBe(chosen);
  });

  it('no se activa en 1v1 ni cuando la partida termina con un solo superviviente', () => {
    const duel = createGame({ seed: 12 });
    duel.phase = 'PLAY';
    duel.activePlayer = 'P1';
    const ended = debugLose(duel, 'P2').state;
    expect(ended.phase).toBe('GAME_OVER');
    expect(ended.modifier).toBeNull();

    const state = playableThree();
    state.players.P2.hp = 0;
    state.players.P3.hp = 0;
    const events: GameEvent[] = [];
    applyGameOverIfNeeded(state, events);
    expect(state.phase).toBe('GAME_OVER');
    expect(state.modifier).toBeNull();
    expect(events.some((event) => event.type === 'modifier')).toBe(false);
  });

  it('el sorteo puede elegir los cuatro modificadores', () => {
    const seen = new Set<ArenaModifierId>();
    for (let seed = 1; seed <= 120; seed += 1) {
      const result = debugLose(playableThree(seed), 'P2').state;
      if (result.modifier) seen.add(result.modifier);
      if (seen.size === ARENA_MODIFIER_IDS.length) break;
    }
    expect([...seen].sort()).toEqual([...ARENA_MODIFIER_IDS].sort());
  });

  it('Furia elemental aumenta un 50 % los ataques, redondeando hacia arriba', () => {
    const base = playableThree();
    const attackBase = rollAttack(declareAttack(base, 'P1-0', 'P3-0').state, 6).state;
    const baseDamage = base.players.P3.field[0]!.currentHp - attackBase.players.P3.field[0]!.currentHp;
    expect(baseDamage).toBeGreaterThan(0);

    const furious = useModifier(base, 'fury');
    const boosted = rollAttack(declareAttack(furious, 'P1-0', 'P3-0').state, 6).state;
    const furyDamage =
      furious.players.P3.field[0]!.currentHp - boosted.players.P3.field[0]!.currentHp;
    expect(furyDamage).toBe(Math.ceil(baseDamage * 1.5));
  });

  it('Furia elemental también aumenta el daño del contraataque', () => {
    const base = playableThree();
    const declared = declareAttack(base, 'P1-0', 'P3-0').state;
    const afterAttack = rollAttack(declared, 1).state;
    const beforeCounter = afterAttack.players.P1.field[0]!.currentHp;
    const countered = rollCounter(afterAttack, 6).state;
    const baseCounter = beforeCounter - countered.players.P1.field[0]!.currentHp;
    expect(baseCounter).toBe(caForAtk(4));

    const furious = useModifier(base, 'fury');
    const furyDeclared = declareAttack(furious, 'P1-0', 'P3-0').state;
    const furyAfterAttack = rollAttack(furyDeclared, 1).state;
    const furyBeforeCounter = furyAfterAttack.players.P1.field[0]!.currentHp;
    const furyCountered = rollCounter(furyAfterAttack, 6).state;
    expect(furyBeforeCounter - furyCountered.players.P1.field[0]!.currentHp).toBe(
      Math.ceil(caForAtk(4) * 1.5),
    );
  });

  it('Dados ardientes convierte los resultados 1 y 2 en 3 al atacar y repetir', () => {
    const state = useModifier(playableThree(), 'burning-dice');
    const declared = declareAttack(state, 'P1-0', 'P3-0').state;
    const attacked = rollAttack(declared, 1);
    expect(attacked.state.pendingAttack?.roll).toBe(3);
    expect(attacked.events.find((event) => event.type === 'dice')?.value).toBe(3);

    const rerollState = rollAttack(declared, 1).state;
    rerollState.pendingAttack!.stage = 'REROLL';
    const rerolled = resolveReroll(rerollState, 2);
    expect(rerolled.state.pendingAttack?.roll).toBe(3);
  });

  it('Sin descanso quita el agotamiento sin regalar ataques del turno en curso', () => {
    const state = playableThree();
    state.turnNumber = 4;
    const current = state.players.P1.field[0]!;
    current.actedThisTurn = true;
    current.exhaustedUntilTurn = state.turnNumber + 3;
    const old = state.players.P1.field[1]!;
    old.actedThisTurn = true;
    old.exhaustedUntilTurn = state.turnNumber + 2;
    state.players.P1.field[2]!.exhaustedUntilTurn = state.turnNumber + 1;

    applyArenaModifierEffect(state, 'relentless');
    // El ataque de este turno sigue bloqueado, pero ya no arrastra agotamiento.
    expect(current.actedThisTurn).toBe(true);
    expect(current.exhaustedUntilTurn).toBe(0);
    expect(old.actedThisTurn).toBe(false);
    expect(old.exhaustedUntilTurn).toBe(0);
    expect(state.players.P1.field[2]!.exhaustedUntilTurn).toBe(0);

    const declared = declareAttack(state, 'P1-2', 'P3-0').state;
    const attacked = rollAttack(declared, 6).state;
    // El contraataque fallido cierra el ataque y pasa el turno.
    const finished = rollCounter(attacked, 1).state;
    const attacker = finished.players.P1.field[2]!;
    expect(attacker.actedThisTurn).toBe(true);
    expect(attacker.exhaustedUntilTurn).toBe(0);

    let next = passTurn(finished).state;
    next = passTurn(next).state;
    expect(next.activePlayer).toBe('P1');
    expect(next.players.P1.field[2]!.actedThisTurn).toBe(false);
  });

  it('Ascensión convierte campo y mazo de los supervivientes a Nv.2', () => {
    const state = playableThree();
    state.modifier = null;
    state.players.P2.eliminated = true;
    state.players.P2.hp = 0;
    state.players.P2.field[0]!.definition.tier = 1;

    const inherited = passive([{ type: 'bonusDamageIfRoll', rolls: [6], amount: 1 }], 'Heredada');
    const fire = makeCard({
      playerId: 'P1',
      instanceId: 'P1-0',
      element: 'fuego',
      hp: 8,
      atk: 4,
      passive: inherited,
    });
    fire.currentHp = 2;
    fire.actedThisTurn = true;
    fire.exhaustedUntilTurn = 7;
    const alreadyFused = makeCard({
      playerId: 'P1',
      instanceId: 'P1-1',
      element: 'fuego',
      hp: 11,
      atk: 6,
    });
    alreadyFused.definition.tier = 2;
    alreadyFused.currentHp = 4;
    const special = makeCard({
      playerId: 'P1',
      instanceId: 'P1-2',
      element: 'arcoiris',
      hp: 11,
      atk: 10,
    });
    state.players.P1.field = [fire, alreadyFused, special];

    const deckBase = makeCard({
      playerId: 'P1',
      instanceId: 'P1-3',
      element: 'hielo',
      hp: 7,
    });
    const deckSpecial = makeCard({
      playerId: 'P1',
      instanceId: 'P1-4',
      element: 'arcoiris',
      hp: 11,
    });
    state.players.P1.deck = [deckBase, deckSpecial];

    const rngBefore = state.rngState;
    applyArenaModifierEffect(state, 'ascension');
    expect(state.rngState).not.toBe(rngBefore);
    expect(state.modifier).toBe('ascension');

    const upgraded = state.players.P1.field[0]!;
    expect(upgraded.instanceId).toBe('P1-0');
    expect(upgraded.definition.tier).toBe(2);
    expect(upgraded.definition.element).toBe('fuego');
    expect(upgraded.definition.passive).toEqual(inherited);
    expect(upgraded.definition.fusionPassive?.nameKey).toBe('ability.fusion.fuego.name');
    expect(upgraded.currentHp).toBe(11);
    expect(upgraded.maxHp).toBe(11);
    expect(upgraded.cooldownRemaining).toBe(0);
    expect(upgraded.actedThisTurn).toBe(true);
    expect(upgraded.exhaustedUntilTurn).toBe(7);

    // Las cartas que ya eran Nv.2 y el Prisma Arcoíris no cambian.
    expect(state.players.P1.field[1]).toBe(alreadyFused);
    expect(state.players.P1.field[1]!.currentHp).toBe(4);
    expect(state.players.P1.field[2]).toBe(special);
    expect(state.players.P2.field[0]!.definition.tier).toBe(1);

    expect(state.players.P1.deck[0]!.instanceId).toBe('P1-3');
    expect(state.players.P1.deck[0]!.definition.tier).toBe(2);
    expect(state.players.P1.deck[0]!.definition.element).toBe('hielo');
    expect(state.players.P1.deck[1]).toBe(deckSpecial);
  });

  it('la vista online expone el modificador activo', () => {
    const state = debugLose(playableThree(), 'P2').state;
    expect(state.modifier).not.toBeNull();

    const view = toGameView(state, 'P1');
    expect(view.modifier).toBe(state.modifier);
    expect(view.players.P2.eliminated).toBe(true);
    expect(view.phase).toBe('PLAY');
  });
});

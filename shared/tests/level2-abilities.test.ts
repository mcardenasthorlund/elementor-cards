import { describe, expect, it } from 'vitest';
import {
  activateActiveAbility,
  createFusedCard,
  createGame,
  declareAttack,
  prepare,
  respondDefense,
  rollAttack,
  rollInitiative,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 61): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  state.activePlayer = 'P1';
  state.turnNumber = 1;
  return state;
}

function fusion(state: GameState, playerId: 'P1' | 'P2', element: 'hielo' | 'viento' | 'rayo' | 'agua' | 'tierra') {
  const card = createFusedCard(state, playerId, 30, element, null);
  card.currentHp = card.maxHp;
  return card;
}

function clearCard(card: GameState['players']['P1']['field'][number]): void {
  card.definition.passive = null;
  card.definition.active = null;
  card.currentHp = 20;
  card.maxHp = 20;
  card.actedThisTurn = false;
  card.exhaustedUntilTurn = 0;
}

describe('habilidades fijas de nivel 2', () => {
  it('Permafrost congela una carta rival y le impide atacar', () => {
    const state = startedGame();
    const permafrost = fusion(state, 'P1', 'hielo');
    state.players.P1.field[0] = permafrost;
    const victim = state.players.P2.field[0]!;
    clearCard(victim);

    const frozen = activateActiveAbility(state, 'P1', permafrost.instanceId, {
      kind: 'card',
      instanceId: victim.instanceId,
    });
    expect(frozen.state.players.P2.field[0]!.frozenUntilTurn).toBe(3);
    expect(frozen.events.some((event) => event.type === 'freeze')).toBe(true);

    const frozenState = frozen.state;
    frozenState.activePlayer = 'P2';
    frozenState.turnNumber = 2;
    frozenState.players.P2.field[0]!.actedThisTurn = false;
    expect(() =>
      declareAttack(
        frozenState,
        victim.instanceId,
        frozenState.players.P1.field[0]!.instanceId,
      ),
    ).toThrow('congelada');

    const thawed = structuredClone(frozenState);
    thawed.turnNumber = 3;
    thawed.players.P2.field[0]!.actedThisTurn = false;
    expect(() =>
      declareAttack(
        thawed,
        victim.instanceId,
        thawed.players.P1.field[0]!.instanceId,
      ),
    ).not.toThrow();
  });

  it('una carta congelada no contraataca', () => {
    const state = startedGame();
    const permafrost = fusion(state, 'P1', 'hielo');
    state.players.P1.field[0] = permafrost;
    const victim = state.players.P2.field[0]!;
    clearCard(victim);
    const attacker = state.players.P1.field[1]!;
    attacker.definition.passive = null;
    attacker.definition.active = null;
    attacker.definition.damage = [1, 1, 1, 1, 1, 1];
    attacker.currentHp = 10;
    attacker.actedThisTurn = false;
    attacker.exhaustedUntilTurn = 0;

    const frozen = activateActiveAbility(state, 'P1', permafrost.instanceId, {
      kind: 'card',
      instanceId: victim.instanceId,
    });
    const declared = declareAttack(
      frozen.state,
      attacker.instanceId,
      victim.instanceId,
    );
    const attacked = rollAttack(declared.state, 1);

    expect(attacked.state.pendingAttack).toBeNull();
    expect(
      attacked.events.some(
        (event) => event.type === 'dice' && event.purpose === 'counter',
      ),
    ).toBe(false);
  });

  it('Tornado refleja el daño del ataque al atacante', () => {
    const state = startedGame();
    const tornado = fusion(state, 'P2', 'viento');
    state.players.P2.field[0] = tornado;
    const attacker = state.players.P1.field[0]!;
    attacker.definition.passive = null;
    attacker.definition.active = null;
    attacker.definition.atk = 2;
    attacker.definition.damage = [2, 2, 2, 2, 2, 2];
    attacker.currentHp = 10;

    const declared = declareAttack(state, attacker.instanceId, tornado.instanceId);
    const attacked = rollAttack(declared.state, 1);
    expect(attacked.state.pendingAttack?.stage).toBe('DEFENSE');

    const reflected = respondDefense(attacked.state, true);
    expect(reflected.state.players.P2.field[0]!.currentHp).toBe(11);
    expect(reflected.state.players.P1.field[0]!.currentHp).toBe(8);
    expect(reflected.state.pendingAttack).toBeNull();
  });

  it('Tormenta encadena 100 / 75 / 50 a las tres cartas rivales', () => {
    const state = startedGame();
    const tormenta = fusion(state, 'P1', 'rayo');
    tormenta.definition.atk = 2;
    tormenta.definition.damage = [2, 2, 2, 2, 2, 2];
    state.players.P1.field[0] = tormenta;
    for (const card of state.players.P2.field) clearCard(card);

    const activated = activateActiveAbility(state, 'P1', tormenta.instanceId, {
      kind: 'self',
    });
    const ready = activated.state.players.P1.field[0]!;
    expect(ready.chainReady).toBe(true);

    const declared = declareAttack(
      activated.state,
      ready.instanceId,
      activated.state.players.P2.field[0]!.instanceId,
    );
    expect(declared.state.pendingAttack?.chain).toBe(true);

    const result = rollAttack(declared.state, 1);
    const damages = result.events
      .filter((event) => event.type === 'damage')
      .map((event) => (event.type === 'damage' ? event.amount : 0));

    expect(damages).toEqual([2, 2, 1]);
    expect(result.state.pendingAttack).toBeNull();
    expect(result.state.activePlayer).toBe('P2');
  });

  it('Tormenta encadena desde la esquina derecha hacia el centro y la izquierda', () => {
    const state = startedGame();
    const tormenta = fusion(state, 'P1', 'rayo');
    tormenta.definition.atk = 4;
    tormenta.definition.damage = [4, 4, 4, 4, 4, 4];
    state.players.P1.field[0] = tormenta;
    for (const card of state.players.P2.field) clearCard(card);

    const activated = activateActiveAbility(state, 'P1', tormenta.instanceId, {
      kind: 'self',
    });
    const ready = activated.state.players.P1.field[0]!;
    const fieldIds = activated.state.players.P2.field.map((card) => card.instanceId);

    const declared = declareAttack(activated.state, ready.instanceId, fieldIds[2]!);
    expect(declared.state.pendingAttack?.chain).toBe(true);

    const result = rollAttack(declared.state, 1);
    const damageEvents = result.events.flatMap((event) =>
      event.type === 'damage' ? [event] : [],
    );

    expect(damageEvents.map((event) => event.instanceId)).toEqual([
      fieldIds[2],
      fieldIds[1],
      fieldIds[0],
    ]);
    expect(damageEvents.map((event) => event.amount)).toEqual([4, 3, 2]);
  });

  it('Tsunami cura 3 a todo el equipo y gasta el turno', () => {
    const state = startedGame();
    const tsunami = fusion(state, 'P1', 'agua');
    state.players.P1.field[0] = tsunami;
    for (const card of state.players.P1.field) {
      card.currentHp = Math.max(1, card.maxHp - 3);
    }

    const healed = activateActiveAbility(state, 'P1', tsunami.instanceId, {
      kind: 'self',
    });
    const healEvents = healed.events.filter((event) => event.type === 'heal');

    expect(healEvents).toHaveLength(3);
    for (const card of healed.state.players.P1.field) {
      expect(card.currentHp).toBe(card.maxHp);
    }
    expect(healed.state.activePlayer).toBe('P2');
  });

  it('Isla ejecuta Colapso, sacrifica la carta y deja una sustituta al 50 %', () => {
    const state = startedGame();
    const isla = fusion(state, 'P1', 'tierra');
    isla.definition.atk = 2;
    isla.definition.damage = [2, 2, 2, 2, 2, 2];
    state.players.P1.field[0] = isla;
    for (const card of state.players.P2.field) clearCard(card);
    const playerHp = state.players.P1.hp;

    const declared = declareAttack(
      state,
      isla.instanceId,
      state.players.P2.field[0]!.instanceId,
      undefined,
      'collapse',
    );
    expect(declared.state.pendingAttack?.collapse).toBe(true);

    const result = rollAttack(declared.state, 1);
    const damageEvents = result.events.filter((event) => event.type === 'damage');
    const player = result.state.players.P1;
    const replacement = player.field[0]!;

    expect(damageEvents).toHaveLength(3);
    expect(player.hp).toBe(playerHp);
    expect(player.field).toHaveLength(3);
    expect(replacement.instanceId).not.toBe(isla.instanceId);
    expect(replacement.currentHp).toBe(Math.ceil(replacement.maxHp * 0.5));
    expect(
      result.events.some(
        (event) => event.type === 'death' && event.instanceId === isla.instanceId,
      ),
    ).toBe(true);
    expect(result.state.activePlayer).toBe('P2');
  });
});

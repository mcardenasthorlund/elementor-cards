import { describe, expect, it } from 'vitest';
import type { GameState } from '../src/models/game-state.model';
import {
  activateActiveAbility,
  createGame,
  declareAttack,
  debugLose,
  passTurn,
  prepare,
  rollAttack,
  SUDDEN_DEATH_TURN_MS,
  toGameView,
  TURN_MS,
  turnDurationForState,
} from '../src/index';
import { active, makeCard } from './test-helpers';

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
    makeCard({ playerId: 'P1', instanceId: 'P1-0', atk: 4, hp: 8 }),
    makeCard({ playerId: 'P1', instanceId: 'P1-1', atk: 4, hp: 8 }),
    makeCard({ playerId: 'P1', instanceId: 'P1-2', atk: 4, hp: 8 }),
  ];
  state.players.P2.field = [
    makeCard({ playerId: 'P2', instanceId: 'P2-0', hp: 8 }),
    makeCard({ playerId: 'P2', instanceId: 'P2-1', hp: 8 }),
    makeCard({ playerId: 'P2', instanceId: 'P2-2', hp: 8 }),
  ];
  state.players.P3.field = [
    makeCard({ playerId: 'P3', instanceId: 'P3-0', hp: 8 }),
    makeCard({ playerId: 'P3', instanceId: 'P3-1', hp: 8 }),
    makeCard({ playerId: 'P3', instanceId: 'P3-2', hp: 8 }),
  ];
  return state;
}

describe('Battle Royale: motor de 3 jugadores', () => {
  it('crea tres asientos, mazos y un orden de turno', () => {
    const state = threePlayers();
    expect(state.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(Object.keys(state.players).sort()).toEqual(['P1', 'P2', 'P3']);
    for (const playerId of state.playerOrder) {
      expect(state.players[playerId]!.field).toHaveLength(3);
      expect(state.players[playerId]!.deck).toHaveLength(17);
      expect(state.players[playerId]!.eliminated).toBe(false);
    }
  });

  it('espera a que los tres confirmen antes de revelar', () => {
    const state = threePlayers();
    const first = prepare(state, 'P1', []).state;
    const second = prepare(first, 'P2', []).state;
    expect(second.phase).toBe('PREPARE');

    const third = prepare(second, 'P3', []).state;
    expect(third.phase).toBe('PLAY');
    expect(third.activePlayer).not.toBeNull();
    expect(third.activePlayer === 'P1' || third.activePlayer === 'P2' || third.activePlayer === 'P3').toBe(
      true,
    );
  });

  it('rota P1 -> P2 -> P3 -> P1', () => {
    const state = playableThree();
    const second = passTurn(state).state;
    expect(second.activePlayer).toBe('P2');
    const third = passTurn(second).state;
    expect(third.activePlayer).toBe('P3');
    const back = passTurn(third).state;
    expect(back.activePlayer).toBe('P1');
  });

  it('puede atacar a cualquiera de los otros dos jugadores', () => {
    const state = playableThree();
    const declared = declareAttack(state, 'P1-0', 'P3-0');
    expect(declared.state.pendingAttack?.attackerPlayerId).toBe('P1');
    expect(declared.state.pendingAttack?.targetPlayerId).toBe('P3');
    expect(declared.state.pendingAttack?.targetInstanceId).toBe('P3-0');

    const resolved = rollAttack(declared.state, 6).state;
    expect(resolved.players.P3.field[0]!.currentHp).toBeLessThan(8);
    expect(resolved.players.P2.field[0]!.currentHp).toBe(8);
  });

  it('permite que una habilidad de daño elija a cualquiera de los rivales', () => {
    const state = playableThree();
    state.players.P1.field[0]!.definition.active = active([
      { type: 'directCardDamage', amount: 2 },
    ]);

    const result = activateActiveAbility(state, 'P1', 'P1-0', {
      kind: 'card',
      instanceId: 'P3-1',
    }).state;

    expect(result.players.P3.field[1]!.currentHp).toBe(6);
    expect(result.players.P2.field[1]!.currentHp).toBe(8);
  });

  it('salta a un jugador con Castigo Divino sin devolver el turno al actual', () => {
    const state = playableThree();
    const withSkip = structuredClone(state);
    withSkip.players.P2.skipNextTurn = true;
    const result = passTurn(withSkip);
    expect(result.state.activePlayer).toBe('P3');
    expect(result.events.some((event) => event.type === 'skipTurn' && event.playerId === 'P2')).toBe(
      true,
    );
  });

  it('elimina a un jugador sin terminar la partida y gana el último vivo', () => {
    const state = playableThree();
    const afterP2 = debugLose(state, 'P2').state;
    expect(afterP2.phase).toBe('PLAY');
    expect(afterP2.players.P2.eliminated).toBe(true);
    expect(afterP2.players.P2.placement).toBe(3);
    expect(afterP2.winner).toBeNull();

    const afterP3 = debugLose(afterP2, 'P3').state;
    expect(afterP3.phase).toBe('GAME_OVER');
    expect(afterP3.players.P3.placement).toBe(2);
    expect(afterP3.players.P1.placement).toBe(1);
    expect(afterP3.winner).toBe('P1');
  });

  it('activa la muerte súbita con los tres vivos a 5 o menos y también con dos', () => {
    const state = playableThree();
    state.players.P1.hp = 5;
    state.players.P2.hp = 5;
    state.players.P3.hp = 5;
    expect(turnDurationForState(state)).toBe(SUDDEN_DEATH_TURN_MS);

    state.players.P3.hp = 6;
    expect(turnDurationForState(state)).toBe(TURN_MS);
    state.players.P3.hp = 5;

    const eliminated = debugLose(state, 'P3').state;
    expect(turnDurationForState(eliminated)).toBe(SUDDEN_DEATH_TURN_MS);
    expect(eliminated.modifier).not.toBeNull();

    eliminated.players.P2.hp = 6;
    expect(turnDurationForState(eliminated)).toBe(TURN_MS);
  });

  it('expone los tres jugadores y oculta los campos rivales en preparación', () => {
    const state = threePlayers();
    const view = toGameView(state, 'P1');
    expect(view.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(view.players.P1.field).toHaveLength(3);
    expect(view.players.P2.field).toHaveLength(0);
    expect(view.players.P2.fieldCount).toBe(3);
    expect(view.players.P3.field).toHaveLength(0);
    expect(view.modifier).toBeNull();
  });
});

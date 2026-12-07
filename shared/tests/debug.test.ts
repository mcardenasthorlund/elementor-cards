import { describe, expect, it } from 'vitest';
import {
  createGame,
  debugForceSpecial,
  debugKillCard,
  debugLose,
  debugSetBothLife,
  debugSetTwoOfElement,
  debugSwapWithElement,
  fuseCards,
  prepare,
  rollInitiative,
} from '../src/index';
import type { GameState } from '../src/models/game-state.model';

function startedGame(seed = 11): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  return state;
}

describe('herramientas de superadmin', () => {
  it('deja a ambos jugadores a 4 de vida sin cambiar el turno', () => {
    const state = startedGame();
    const turn = state.turnNumber;
    const active = state.activePlayer;
    const result = debugSetBothLife(state);

    expect(result.state.players.P1.hp).toBe(4);
    expect(result.state.players.P2.hp).toBe(4);
    expect(result.state.turnNumber).toBe(turn);
    expect(result.state.activePlayer).toBe(active);
    expect(result.events.filter((event) => event.type === 'life')).toHaveLength(2);
  });

  it('elimina una carta con muerte, -1 de vida y reemplazo', () => {
    const state = startedGame();
    const victim = state.players.P1.field[0]!;
    const result = debugKillCard(state, 'P1', victim.instanceId);

    expect(result.events.some((event) => event.type === 'death')).toBe(true);
    expect(result.events.some((event) => event.type === 'life' && event.amount === -1)).toBe(true);
    expect(result.events.some((event) => event.type === 'replace')).toBe(true);
    expect(result.state.players.P1.hp).toBe(9);
    expect(result.state.players.P1.field).toHaveLength(3);
    expect(result.state.players.P1.field.length + result.state.players.P1.deck.length).toBe(20);
  });

  it('coloca el reemplazo en el hueco de la carta eliminada', () => {
    const state = startedGame();
    const victim = state.players.P1.field[1]!;
    const beforeIds = state.players.P1.field.map((card) => card.instanceId);
    const result = debugKillCard(state, 'P1', victim.instanceId);
    const replacement = result.events.find((event) => event.type === 'replace');
    if (replacement?.type !== 'replace') throw new Error('No hubo reemplazo');

    expect(result.state.players.P1.field[1]!.instanceId).toBe(replacement.instanceId);
    expect(result.state.players.P1.field[0]!.instanceId).toBe(beforeIds[0]);
    expect(result.state.players.P1.field[2]!.instanceId).toBe(beforeIds[2]);
  });

  it('coloca el Prisma Arcoíris al instante manteniendo 20 cartas', () => {
    const state = startedGame();
    const target = state.players.P1.field[1]!;
    const result = debugForceSpecial(state, 'P1', target.instanceId);
    const player = result.state.players.P1;

    expect(player.field).toHaveLength(3);
    expect(player.field.length + player.deck.length).toBe(20);
    expect(player.field[1]!.definition.element).toBe('arcoiris');
    expect(
      [...player.field, ...player.deck].filter(
        (card) => card.definition.element === 'arcoiris',
      ),
    ).toHaveLength(1);
    expect(result.events.some((event) => event.type === 'replace')).toBe(true);
  });

  it('no duplica el arcoíris al forzarlo dos veces', () => {
    const state = startedGame();
    const first = debugForceSpecial(state, 'P1', state.players.P1.field[0]!.instanceId);
    const special = first.state.players.P1.field[0]!;
    const other = first.state.players.P1.field[2]!;
    const second = debugForceSpecial(first.state, 'P1', other.instanceId);
    const player = second.state.players.P1;

    expect(player.field).toHaveLength(3);
    expect(player.field.length + player.deck.length).toBe(20);
    expect(player.field[2]!.instanceId).toBe(special.instanceId);
    expect(
      [...player.field, ...player.deck].filter(
        (card) => card.definition.element === 'arcoiris',
      ),
    ).toHaveLength(1);
  });

  it('cambia una carta por el elemento elegido y pasa el turno', () => {
    const state = startedGame();
    state.activePlayer = 'P1';
    const outgoing = state.players.P1.field[0]!;
    const result = debugSwapWithElement(state, 'P1', outgoing.instanceId, 'agua');
    const player = result.state.players.P1;

    expect(player.field.some((card) => card.definition.element === 'agua')).toBe(true);
    expect(player.field).toHaveLength(3);
    expect(player.field.length + player.deck.length).toBe(20);
    expect(result.state.activePlayer).not.toBe('P1');
    expect(result.events.some((event) => event.type === 'swap')).toBe(true);
  });

  it('genera la carta si el elemento no está en el mazo', () => {
    const state = startedGame();
    state.activePlayer = 'P1';
    const outgoing = state.players.P1.field[0]!;
    const target = outgoing.definition.element === 'viento' ? 'agua' : 'viento';
    // Quita el elemento del mazo sin reducir el total de cartas del jugador.
    const replacementElement = target === 'agua' ? 'tierra' : 'rayo';
    for (const card of state.players.P1.deck) {
      if (card.definition.element === target) {
        card.definition.element = replacementElement;
      }
    }

    const result = debugSwapWithElement(state, 'P1', outgoing.instanceId, target);
    const player = result.state.players.P1;

    expect(player.field.some((card) => card.definition.element === target)).toBe(true);
    expect(player.field.length + player.deck.length).toBe(20);
  });

  it('rechaza forzar el arcoíris por el cambio controlado', () => {
    const state = startedGame();
    state.activePlayer = 'P1';
    const outgoing = state.players.P1.field[0]!;
    expect(() =>
      debugSwapWithElement(state, 'P1', outgoing.instanceId, 'arcoiris'),
    ).toThrow('Arcoíris');
  });

  it('prepara dos cartas del mismo elemento para probar una fusión', () => {
    const state = startedGame();
    state.activePlayer = 'P1';
    const turn = state.turnNumber;

    const prepared = debugSetTwoOfElement(state, 'P1', 'hielo');
    const field = prepared.state.players.P1.field;

    expect(field[0]!.definition.element).toBe('hielo');
    expect(field[1]!.definition.element).toBe('hielo');
    expect(field[0]!.definition.tier ?? 1).toBe(1);
    expect(field[1]!.definition.tier ?? 1).toBe(1);
    expect(field).toHaveLength(3);
    expect(field.length + prepared.state.players.P1.deck.length).toBe(20);
    expect(prepared.state.activePlayer).toBe('P1');
    expect(prepared.state.turnNumber).toBe(turn);

    const fused = fuseCards(prepared.state, 'P1', [
      field[0]!.instanceId,
      field[1]!.instanceId,
    ]);
    expect(
      fused.state.players.P1.field.some((card) => card.definition.name === 'Permafrost'),
    ).toBe(true);
  });

  it('hace perder a un jugador y cierra la partida', () => {
    const state = startedGame();
    const result = debugLose(state, 'P2');

    expect(result.state.players.P2.hp).toBe(0);
    expect(result.state.phase).toBe('GAME_OVER');
    expect(result.state.winner).toBe('P1');
    expect(result.events.some((event) => event.type === 'gameover')).toBe(true);
  });

  it('rechaza las herramientas con un ataque pendiente', () => {
    const state = startedGame();
    state.pendingAttack = {
      attackerInstanceId: state.players.P1.field[0]!.instanceId,
      targetInstanceId: state.players.P2.field[0]!.instanceId,
      stage: 'ROLL',
      roll: null,
      damage: 0,
      blocked: 0,
      counterRoll: null,
      rerolled: false,
    };
    expect(() => debugSetBothLife(state)).toThrow('ataque pendiente');
  });
});

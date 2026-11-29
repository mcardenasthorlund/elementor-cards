import { describe, expect, it } from 'vitest';
import { createGame, prepare, rollInitiative, toGameView, type GameState } from '../src/index';

function reveal(state: GameState): GameState {
  let next = prepare(state, 'P1', []).state;
  next = prepare(next, 'P2', []).state;
  if (next.phase === 'INITIATIVE_TIE') next = rollInitiative(next, 2).state;
  return next;
}

describe('saneado online', () => {
  it('oculta el campo rival durante la preparación', () => {
    const state = createGame({ seed: 3 });
    const view = toGameView(state, 'P1');
    expect(view.players.P1.field).toHaveLength(3);
    expect(view.players.P2.field).toHaveLength(0);
    expect(view.players.P2.fieldCount).toBe(3);
    expect(view.players.P1.deckCount).toBe(17);
    expect('deck' in view.players.P1).toBe(false);
    expect('hand' in view.players.P1).toBe(false);
  });

  it('revela el campo rival cuando empieza la partida', () => {
    const state = reveal(createGame({ seed: 3 }));
    const view = toGameView(state, 'P1');
    expect(view.players.P1.field).toHaveLength(3);
    expect(view.players.P2.field).toHaveLength(3);
    expect(view.phase).toBe('PLAY');
    expect(view.activePlayer).not.toBeNull();
  });

  it('solo expone el contador del mazo', () => {
    const state = reveal(createGame({ seed: 8 }));
    const view = toGameView(state, 'P2');
    expect(view.players.P2.deckCount).toBe(17);
    expect(JSON.stringify(view.players.P1)).not.toContain('"deck"');
  });
});

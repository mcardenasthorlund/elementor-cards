import { describe, expect, it } from 'vitest';
import { createCardInstance, createGame, toGameView } from '../src/index';

describe('toGameView', () => {
  it('oculta la mano y el campo del rival durante la preparacion', () => {
    const state = createGame({ seed: 21, p1Name: 'Ana', p2Name: 'Luis' });
    state.phase = 'PREPARE';
    state.players.P1.hand = [createCardInstance('chispa_de_tormenta', 'P1')];
    state.players.P2.hand = [createCardInstance('sombra_susurrante', 'P2')];
    state.players.P1.field = [createCardInstance('gota_de_manantial', 'P1')];
    state.players.P2.field = [createCardInstance('marea_creciente', 'P2')];
    state.players.P1.activeDeck = [];
    state.players.P2.activeDeck = [];

    const view = toGameView(state, 'P1');

    expect(view.viewerId).toBe('P1');
    expect(view.players.P1.hand).toHaveLength(1);
    expect(view.players.P1.handCount).toBe(1);
    expect(view.players.P1.field).toHaveLength(1);

    expect(view.players.P2.hand).toHaveLength(0);
    expect(view.players.P2.handCount).toBe(1);
    expect(view.players.P2.field).toHaveLength(0);
    expect(view.players.P2.fieldCount).toBe(1);
    expect(view.players.P2.activeDeckCount).toBe(0);

    expect(JSON.stringify(view.players.P2)).not.toContain('P2:sombra_susurrante');
    expect(JSON.stringify(view.players.P2)).not.toContain('P2:marea_creciente');
  });

  it('revela el campo rival desde la fase de combate', () => {
    const state = createGame({ seed: 22 });
    state.phase = 'COMBAT';
    state.players.P1.field = [createCardInstance('chispa_de_tormenta', 'P1')];
    state.players.P2.field = [createCardInstance('marea_creciente', 'P2')];
    state.currentAttacker = 'P1';
    state.initiativeWinner = 'P1';

    const view = toGameView(state, 'P2');

    expect(view.players.P2.hand).toHaveLength(3);
    expect(view.players.P1.field).toHaveLength(1);
    expect(view.players.P1.field[0]!.cardId).toBe('chispa_de_tormenta');
    expect(view.players.P2.field[0]!.cardId).toBe('marea_creciente');
    expect(view.players.P1.hand).toHaveLength(0);
    expect(view.players.P1.handCount).toBe(3);
  });

  it('mantiene los contadores de mazos sin enviar su contenido', () => {
    const state = createGame({ seed: 23 });
    const view = toGameView(state, 'P1');

    for (const playerId of ['P1', 'P2'] as const) {
      expect(view.players[playerId].activeDeckCount).toBe(17);
      expect(view.players[playerId].usedDeckCount).toBe(0);
      expect('activeDeck' in view.players[playerId]).toBe(false);
      expect('usedDeck' in view.players[playerId]).toBe(false);
    }
  });
});

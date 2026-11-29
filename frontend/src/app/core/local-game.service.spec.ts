import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '@shared/models/game-state.model';
import { createCardInstance, createGame } from '@shared/index';
import { LocalGameService } from './local-game.service';

function combatState(targetCardId = 'marea_creciente'): GameState {
  const state = createGame({ seed: 1 });
  const attacker = createCardInstance('chispa_de_tormenta', 'P1');
  const defender = createCardInstance(targetCardId, 'P2');
  state.phase = 'COMBAT';
  state.currentAttacker = 'P1';
  state.initiativeWinner = 'P1';
  state.players.P1.field = [attacker];
  state.players.P2.field = [defender];
  state.players.P1.hand = [];
  state.players.P2.hand = [];
  state.pendingAttack = {
    attackerInstanceId: attacker.instanceId,
    targetInstanceId: defender.instanceId,
    stage: 'ROLL',
    roll: null,
    damage: 0,
    blocked: 0,
    preventOverflow: false,
    directDamage: 0,
    counterRoll: null,
    rerolled: false,
  };
  return state;
}

describe('LocalGameService: animacion de impacto', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retrasa la actualizacion del estado hasta que termina el impacto', () => {
    const service = new LocalGameService();
    const state = combatState();
    service.state.set(state);

    service.rollCurrent();

    expect(service.animating()).toBe(true);
    expect(service.fx()?.kind).toBe('attack');
    expect(service.state()).toBe(state);

    vi.advanceTimersByTime(1000);
    expect(service.animating()).toBe(false);
    expect(service.state()).not.toBe(state);
    expect(service.state()?.pendingAttack?.stage).not.toBe('ROLL');
  });

  it('no anima cuando el ataque abre una ventana de defensa', () => {
    const service = new LocalGameService();
    const state = combatState('guijarro_firme');
    service.state.set(state);

    service.rollCurrent();

    expect(service.animating()).toBe(false);
    expect(service.fx()).toBeNull();
    expect(service.state()?.pendingAttack?.stage).toBe('DEFENSE');
  });

  it('cancela la animacion al reiniciar', () => {
    const service = new LocalGameService();
    service.state.set(combatState());
    service.rollCurrent();
    expect(service.animating()).toBe(true);

    service.reset();
    expect(service.animating()).toBe(false);
    expect(service.fx()).toBeNull();

    vi.advanceTimersByTime(2000);
    expect(service.state()).toBeNull();
  });
});

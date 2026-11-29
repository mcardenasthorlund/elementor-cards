import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '@shared/models/game-state.model';
import { createGame } from '@shared/index';
import { LocalGameService } from './local-game.service';

function playableState(): { state: GameState; attackerId: string; targetId: string } {
  const state = createGame({ seed: 1 });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  state.initiativeWinner = 'P1';
  const attacker = state.players.P1.field[0]!;
  const target = state.players.P2.field[0]!;
  // Evita que la defensa aleatoria abra una ventana antes del impacto.
  target.definition.active = null;
  target.currentHp = 10;
  target.maxHp = 10;
  return { state, attackerId: attacker.instanceId, targetId: target.instanceId };
}

describe('LocalGameService: animación de impacto', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retrasa la actualización del estado hasta que termina el impacto', () => {
    const service = new LocalGameService();
    const { state, attackerId, targetId } = playableState();
    service.state.set(state);
    service.attack(attackerId, targetId);
    const pendingState = service.state();

    service.rollCurrent();

    expect(service.animating()).toBe(true);
    expect(service.fx()?.kind).toBe('attack');
    expect(service.state()).toBe(pendingState);

    vi.advanceTimersByTime(1000);
    expect(service.animating()).toBe(false);
    expect(service.state()).not.toBe(pendingState);
    expect(service.state()?.pendingAttack?.stage).not.toBe('ROLL');
  });

  it('cancela la animación al reiniciar', () => {
    const service = new LocalGameService();
    const { state, attackerId, targetId } = playableState();
    service.state.set(state);
    service.attack(attackerId, targetId);
    service.rollCurrent();
    expect(service.animating()).toBe(true);

    service.reset();
    expect(service.animating()).toBe(false);
    expect(service.fx()).toBeNull();

    vi.advanceTimersByTime(2000);
    expect(service.state()).toBeNull();
  });
});

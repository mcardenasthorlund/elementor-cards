import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '@shared/models/game-state.model';
import { createGame } from '@shared/index';
import { buildBattleFx } from './battle-fx';

function makeState(): { state: GameState; attackerId: string; targetId: string } {
  const state = createGame({ seed: 5 });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  const attacker = state.players.P1.field[0]!;
  const target = state.players.P2.field[0]!;
  state.pendingAttack = {
    attackerInstanceId: attacker.instanceId,
    targetInstanceId: target.instanceId,
    stage: 'ROLL',
    roll: 6,
    damage: 3,
    blocked: 0,
    counterRoll: null,
    rerolled: false,
  };
  return { state, attackerId: attacker.instanceId, targetId: target.instanceId };
}

const dice = (value: number, purpose: 'attack' | 'counter' = 'attack'): GameEvent => ({
  type: 'dice',
  purpose,
  value,
});

const cardDamage = (
  playerId: 'P1' | 'P2',
  instanceId: string,
  amount: number,
  blocked = 0,
): GameEvent => ({
  type: 'damage',
  target: 'card',
  playerId,
  instanceId,
  amount,
  blocked,
});

describe('buildBattleFx', () => {
  it('describe un impacto normal', () => {
    const { state, targetId } = makeState();
    const fx = buildBattleFx(state, [dice(6), cardDamage('P2', targetId, 3)], 'attack', 1);

    expect(fx).toMatchObject({
      outcome: 'hit',
      kind: 'attack',
      damage: 3,
      targetInstanceId: targetId,
      roll: 6,
    });
  });

  it('marca un fallo cuando el daño es 0', () => {
    const { state, targetId } = makeState();
    const fx = buildBattleFx(state, [dice(1), cardDamage('P2', targetId, 0)], 'attack', 2);
    expect(fx?.outcome).toBe('miss');
    expect(fx?.damage).toBe(0);
  });

  it('el dado 1 puede impactar y hacer daño', () => {
    const { state, targetId } = makeState();
    const fx = buildBattleFx(state, [dice(1), cardDamage('P2', targetId, 2)], 'attack', 3);
    expect(fx?.outcome).toBe('hit');
    expect(fx?.damage).toBe(2);
  });

  it('marca un bloqueo total', () => {
    const { state, targetId } = makeState();
    const fx = buildBattleFx(state, [dice(5), cardDamage('P2', targetId, 0, 2)], 'attack', 3);
    expect(fx?.outcome).toBe('blocked');
    expect(fx?.blocked).toBe(2);
  });

  it('describe un contraataque exitoso', () => {
    const { state, attackerId, targetId } = makeState();
    const fx = buildBattleFx(
      state,
      [dice(5, 'counter'), cardDamage('P1', attackerId, 3)],
      'counter',
      4,
    );
    expect(fx).toMatchObject({
      outcome: 'counter-hit',
      kind: 'counter',
      damage: 3,
      sourceInstanceId: targetId,
      targetInstanceId: attackerId,
    });
  });

  it('describe un contraataque fallido', () => {
    const { state } = makeState();
    const fx = buildBattleFx(state, [dice(2, 'counter')], 'counter', 5);
    expect(fx?.outcome).toBe('counter-miss');
    expect(fx?.damage).toBe(0);
  });
});

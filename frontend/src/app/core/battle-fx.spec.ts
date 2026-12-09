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

function makeChainState(targetIndex: number): {
  state: GameState;
  attackerId: string;
  targetId: string;
  rivalField: string[];
} {
  const state = createGame({ seed: 5 });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  const attacker = state.players.P1.field[0]!;
  const target = state.players.P2.field[targetIndex]!;
  state.pendingAttack = {
    attackerInstanceId: attacker.instanceId,
    targetInstanceId: target.instanceId,
    stage: 'ROLL',
    roll: 6,
    damage: 4,
    blocked: 0,
    counterRoll: null,
    rerolled: false,
    chain: true,
  };
  return {
    state,
    attackerId: attacker.instanceId,
    targetId: target.instanceId,
    rivalField: state.players.P2.field.map((card) => card.instanceId),
  };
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

  it('encadena desde la esquina izquierda hacia la anexa y la siguiente', () => {
    const { state, rivalField } = makeChainState(0);
    const fx = buildBattleFx(
      state,
      [
        dice(6),
        cardDamage('P2', rivalField[0]!, 4),
        cardDamage('P2', rivalField[1]!, 3),
        cardDamage('P2', rivalField[2]!, 2),
      ],
      'attack',
      6,
    );

    expect(fx?.extraTargets.map((extra) => extra.targetInstanceId)).toEqual([
      rivalField[1],
      rivalField[2],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.sourceInstanceId)).toEqual([
      rivalField[0],
      rivalField[1],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.delayMs)).toEqual([140, 280]);
  });

  it('encadena desde la esquina derecha hacia el centro y la izquierda', () => {
    const { state, rivalField } = makeChainState(2);
    const fx = buildBattleFx(
      state,
      [
        dice(6),
        cardDamage('P2', rivalField[2]!, 4),
        cardDamage('P2', rivalField[1]!, 3),
        cardDamage('P2', rivalField[0]!, 2),
      ],
      'attack',
      7,
    );

    expect(fx?.extraTargets.map((extra) => extra.targetInstanceId)).toEqual([
      rivalField[1],
      rivalField[0],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.sourceInstanceId)).toEqual([
      rivalField[2],
      rivalField[1],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.delayMs)).toEqual([140, 280]);
  });

  it('desde el centro lanza un rayo hacia cada lado', () => {
    const { state, rivalField } = makeChainState(1);
    const fx = buildBattleFx(
      state,
      [
        dice(6),
        cardDamage('P2', rivalField[1]!, 4),
        cardDamage('P2', rivalField[2]!, 3),
        cardDamage('P2', rivalField[0]!, 2),
      ],
      'attack',
      8,
    );

    expect(fx?.extraTargets.map((extra) => extra.targetInstanceId)).toEqual([
      rivalField[2],
      rivalField[0],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.sourceInstanceId)).toEqual([
      rivalField[1],
      rivalField[1],
    ]);
    expect(fx?.extraTargets.map((extra) => extra.delayMs)).toEqual([140, 140]);
  });

  it('mantiene la fuente principal en ataques sin cadena', () => {
    const { state, targetId } = makeState();
    const other = state.players.P2.field[1]!;
    const fx = buildBattleFx(
      state,
      [dice(6), cardDamage('P2', targetId, 3), cardDamage('P2', other.instanceId, 2)],
      'attack',
      9,
    );

    expect(fx?.extraTargets[0]?.sourceInstanceId).toBeUndefined();
    expect(fx?.extraTargets[0]?.delayMs).toBeUndefined();
  });
});

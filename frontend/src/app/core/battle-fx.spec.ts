import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '@shared/models/game-state.model';
import { createCardInstance, createGame } from '@shared/index';
import { buildBattleFx } from './battle-fx';

function makeState(attacker = 'chispa_de_tormenta', target = 'marea_creciente'): GameState {
  const state = createGame({ seed: 1 });
  const attackerCard = createCardInstance(attacker, 'P1');
  const targetCard = createCardInstance(target, 'P2');
  state.phase = 'COMBAT';
  state.currentAttacker = 'P1';
  state.players.P1.field = [attackerCard];
  state.players.P2.field = [targetCard];
  state.pendingAttack = {
    attackerInstanceId: attackerCard.instanceId,
    targetInstanceId: targetCard.instanceId,
    stage: 'ROLL',
    roll: 6,
    damage: 3,
    blocked: 0,
    preventOverflow: false,
    directDamage: 0,
    counterRoll: null,
    rerolled: false,
  };
  return state;
}

const dice = (value: number): GameEvent => ({ type: 'dice', purpose: 'attack', value });

const cardDamage = (
  playerId: 'P1' | 'P2',
  instanceId: string,
  amount: number,
  blocked = 0,
  overflow = 0,
): GameEvent => ({
  type: 'damage',
  target: 'card',
  playerId,
  instanceId,
  amount,
  blocked,
  overflow,
});

const playerDamage = (playerId: 'P1' | 'P2', amount: number): GameEvent => ({
  type: 'damage',
  target: 'player',
  playerId,
  amount,
  blocked: 0,
  overflow: 0,
});

describe('buildBattleFx', () => {
  it('describe un impacto normal', () => {
    const state = makeState();
    const fx = buildBattleFx(
      state,
      [dice(6), cardDamage('P2', 'P2:marea_creciente', 3)],
      'attack',
      1,
    );

    expect(fx).toMatchObject({
      outcome: 'hit',
      kind: 'attack',
      damage: 3,
      sourceElement: 'rayo',
      targetInstanceId: 'P2:marea_creciente',
      roll: 6,
    });
  });

  it('marca un fallo cuando el dado es 1', () => {
    const state = makeState();
    const fx = buildBattleFx(
      state,
      [dice(1), cardDamage('P2', 'P2:marea_creciente', 0)],
      'attack',
      2,
    );
    expect(fx?.outcome).toBe('miss');
    expect(fx?.damage).toBe(0);
  });

  it('marca un bloqueo total', () => {
    const state = makeState();
    const fx = buildBattleFx(
      state,
      [dice(5), cardDamage('P2', 'P2:marea_creciente', 0, 2)],
      'attack',
      3,
    );
    expect(fx?.outcome).toBe('blocked');
    expect(fx?.blocked).toBe(2);
  });

  it('incluye el dano excedente y el directo adicional', () => {
    const state = makeState('eclipse_profundo', 'gota_de_manantial');
    const fx = buildBattleFx(
      state,
      [
        dice(6),
        cardDamage('P2', 'P2:gota_de_manantial', 8, 0, 3),
        playerDamage('P2', 3),
        playerDamage('P2', 2),
      ],
      'attack',
      4,
    );
    expect(fx).toMatchObject({ outcome: 'hit', overflow: 3, direct: 2, damage: 8 });
  });

  it('describe un contraataque exitoso', () => {
    const state = makeState();
    const fx = buildBattleFx(
      state,
      [{ type: 'dice', purpose: 'counter', value: 5 }, cardDamage('P1', 'P1:chispa_de_tormenta', 3)],
      'counter',
      5,
    );
    expect(fx).toMatchObject({
      outcome: 'counter-hit',
      kind: 'counter',
      damage: 3,
      sourceInstanceId: 'P2:marea_creciente',
      targetInstanceId: 'P1:chispa_de_tormenta',
    });
  });

  it('describe un contraataque fallido', () => {
    const state = makeState();
    const fx = buildBattleFx(
      state,
      [{ type: 'dice', purpose: 'counter', value: 2 }],
      'counter',
      6,
    );
    expect(fx?.outcome).toBe('counter-miss');
    expect(fx?.damage).toBe(0);
  });

  it('describe el dano directo de una habilidad', () => {
    const state = makeState();
    const fx = buildBattleFx(state, [playerDamage('P2', 2)], 'direct', 7);
    expect(fx).toMatchObject({ outcome: 'direct', direct: 2, targetInstanceId: null });
  });
});

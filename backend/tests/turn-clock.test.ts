import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, type GameState } from '../../shared/src/index';
import { RoomManager, type Room } from '../src/room-manager';
import { TurnClock } from '../src/turn-clock';

function playableRoom(): Room & { state: GameState } {
  const manager = new RoomManager();
  const { room } = manager.create('Ana');
  room.status = 'IN_PROGRESS';
  room.state = createGame({ seed: 5 });
  room.state.phase = 'PLAY';
  room.state.activePlayer = 'P1';
  room.state.turnNumber = 1;
  return room as Room & { state: GameState };
}

describe('TurnClock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cierra el turno a los 30 segundos', () => {
    const room = playableRoom();
    const onTimeout = vi.fn();
    const clock = new TurnClock(room, onTimeout);

    clock.sync(room.state, 30_000);
    expect(room.turnDeadline).not.toBeNull();
    expect(room.turnDurationMs).toBe(30_000);

    vi.advanceTimersByTime(29_999);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
    clock.stop();
  });

  it('se pausa cuando el ataque ya tiró el dado y arranca en el turno siguiente', () => {
    const room = playableRoom();
    const onTimeout = vi.fn();
    const clock = new TurnClock(room, onTimeout);

    clock.sync(room.state, 30_000);
    room.state.pendingAttack = {
      attackerInstanceId: 'a',
      targetInstanceId: 'b',
      stage: 'ROLL',
      roll: null,
      damage: 0,
      blocked: 0,
      counterRoll: null,
      rerolled: false,
    };
    clock.sync(room.state, 30_000);
    expect(room.turnDeadline).not.toBeNull();

    room.state.pendingAttack.stage = 'COUNTER';
    room.state.pendingAttack.roll = 5;
    clock.sync(room.state, 30_000);
    expect(room.turnDeadline).toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(onTimeout).not.toHaveBeenCalled();

    room.state.turnNumber = 2;
    room.state.activePlayer = 'P2';
    room.state.pendingAttack = null;
    clock.sync(room.state, 30_000);
    expect(room.turnDeadline).not.toBeNull();
    clock.stop();
  });

  it('aplica 15 segundos en modo crítico', () => {
    const room = playableRoom();
    room.state.players.P1.hp = 5;
    room.state.players.P2.hp = 5;
    const clock = new TurnClock(room, vi.fn());

    clock.sync(room.state, 15_000);

    expect(room.turnDurationMs).toBe(15_000);
    expect(room.turnDeadline).toBe(Date.now() + 15_000);
    clock.stop();
  });
});

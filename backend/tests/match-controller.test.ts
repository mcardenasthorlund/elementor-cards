import { describe, expect, it } from 'vitest';
import { MatchController } from '../src/match-controller';
import { RoomManager } from '../src/room-manager';

function startedRoom() {
  const rooms = new RoomManager();
  const created = rooms.create('Ana');
  const joined = rooms.join(created.room.code, 'Luis');
  const controller = new MatchController(rooms);
  return { rooms, room: joined.room, controller };
}

describe('MatchController', () => {
  it('permite avanzar de ronda al primero que pulse', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'ROUND_END';

    const result = controller.handle(room, 'P1', { type: 'nextRound' });

    expect(result.events).toEqual([{ type: 'round', round: 2 }]);
    expect(room.state.phase).toBe('PREPARE');
    expect(room.version).toBeGreaterThan(1);
  });

  it('inicia la revancha cuando votan los dos jugadores', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'GAME_OVER';
    room.state.winner = 'P1';
    room.status = 'FINISHED';

    const first = controller.handle(room, 'P1', { type: 'rematch' });
    expect(first.rematchVote).toBe(true);
    expect(room.status).toBe('FINISHED');
    expect(room.rematchVotes.has('P1')).toBe(true);

    const second = controller.handle(room, 'P2', { type: 'rematch' });
    expect(second.rematchStarted).toBe(true);
    expect(room.status).toBe('IN_PROGRESS');
    expect(room.state.phase).toBe('PREPARE');
    expect(room.rematchVotes.size).toBe(0);
  });

  it('bloquea acciones mientras dura la animación', () => {
    const { room, controller } = startedRoom();
    room.actionLockUntil = Date.now() + 5000;

    expect(() =>
      controller.handle(room, 'P1', { type: 'mulligan', instanceIds: [] }),
    ).toThrow('Espera a que termine la animación');
  });

  it('rechaza una revancha antes de terminar la partida', () => {
    const { room, controller } = startedRoom();
    expect(() => controller.handle(room, 'P1', { type: 'rematch' })).toThrow(
      'todavía no ha terminado',
    );
  });
});

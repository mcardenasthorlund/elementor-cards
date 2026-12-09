import { describe, expect, it } from 'vitest';
import { normalizeRoomCode, RoomManager } from '../src/room-manager';

describe('RoomManager', () => {
  it('crea una sala con código legible y jugador P1', () => {
    const manager = new RoomManager();
    const { room, player } = manager.create('Ana');

    expect(room.code).toMatch(/^ELM-[A-HJ-NP-Z2-9]{3}$/);
    expect(player.id).toBe('P1');
    expect(player.name).toBe('Ana');
    expect(room.status).toBe('WAITING');
    expect(manager.toRoomView(room).players).toHaveLength(1);
  });

  it('une a P2 e inicia la partida', () => {
    const manager = new RoomManager();
    const created = manager.create('Ana');
    const joined = manager.join(created.room.code, 'Luis');

    expect(joined.player.id).toBe('P2');
    expect(joined.room.status).toBe('IN_PROGRESS');
    expect(joined.room.state?.players.P1.name).toBe('Ana');
    expect(joined.room.state?.players.P2.name).toBe('Luis');
    expect(joined.room.state?.phase).toBe('PREPARE');
    expect(manager.toRoomView(joined.room).players).toHaveLength(2);
  });

  it('rechaza una tercera persona y una sala inexistente', () => {
    const manager = new RoomManager();
    const { room } = manager.create('Ana');
    manager.join(room.code, 'Luis');

    expect(() => manager.join(room.code, 'Eva')).toThrow('ya está completa');
    expect(() => manager.join('ELM-ZZZ', 'Eva')).toThrow('no existe');
  });

  it('recupera una sesión con el token correcto', () => {
    const manager = new RoomManager();
    const { room, player } = manager.create('Ana');

    expect(manager.reconnect(room.code, player.token).player.id).toBe('P1');
    expect(() => manager.reconnect(room.code, 'token-invalido')).toThrow('no es válida');
  });

  it('normaliza el código de sala', () => {
    expect(normalizeRoomCode('elm49k')).toBe('ELM-49K');
    expect(normalizeRoomCode('ELM-49K')).toBe('ELM-49K');
    expect(normalizeRoomCode(' 49k ')).toBe('ELM-49K');
  });

  it('solo limpia salas sin jugadores conectados', () => {
    const manager = new RoomManager({ ttlMs: 1000 });
    const { room } = manager.create('Ana');
    manager.attach(room, room.players.P1!, 'socket-1');

    expect(manager.cleanup(Date.now() + 2000)).toHaveLength(0);
    room.players.P1!.connected = false;
    expect(manager.cleanup(Date.now() + 2000)).toHaveLength(1);
  });

  it('elimina la sala al salir', () => {
    const manager = new RoomManager();
    const { room } = manager.create('Ana');
    expect(manager.leave(room.code)?.code).toBe(room.code);
    expect(manager.get(room.code)).toBeUndefined();
  });

  it('crea una sala Royale de tres asientos sin autoiniciar', () => {
    const manager = new RoomManager();
    const { room } = manager.create('Ana', { mode: 'royale', maxPlayers: 3 });
    const second = manager.join(room.code, 'Luis');
    const third = manager.join(room.code, 'Eva');

    expect(room.mode).toBe('royale');
    expect(room.maxPlayers).toBe(3);
    expect(second.room.status).toBe('WAITING');
    expect(third.player.id).toBe('P3');
    expect(Object.keys(room.players).sort()).toEqual(['P1', 'P2', 'P3']);
    expect(room.state).toBeNull();
  });

  it('solo permite iniciar la Royale con los tres conectados', () => {
    const manager = new RoomManager();
    const { room } = manager.create('Ana', { mode: 'royale', maxPlayers: 3 });
    manager.join(room.code, 'Luis');
    const third = manager.join(room.code, 'Eva');

    expect(manager.toRoomView(room).canStart).toBe(false);

    manager.attach(room, room.players.P1!, 'socket-1');
    manager.attach(room, room.players.P2!, 'socket-2');
    manager.attach(room, third.player, 'socket-3');
    expect(manager.toRoomView(room).canStart).toBe(true);

    manager.startGame(room);
    expect(room.status).toBe('IN_PROGRESS');
    expect(room.state?.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(room.state?.players.P3?.name).toBe('Eva');
    expect(room.state?.phase).toBe('PREPARE');
  });

  it('rechaza un cuarto jugador en Royale de tres', () => {
    const manager = new RoomManager();
    const { room } = manager.create('Ana', { mode: 'royale', maxPlayers: 3 });
    manager.join(room.code, 'Luis');
    manager.join(room.code, 'Eva');

    expect(() => manager.join(room.code, 'Marta')).toThrow('completa');
  });
});

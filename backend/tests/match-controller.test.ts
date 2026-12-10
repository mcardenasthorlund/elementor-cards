import { describe, expect, it } from 'vitest';
import {
  BATTLE_INTRO_MS,
  declareAttack,
  PLAYER_DEFEAT_LOCK_MS,
  rollAttack,
} from '../../shared/src/index';
import { MatchController } from '../src/match-controller';
import { RoomManager } from '../src/room-manager';

function startedRoom() {
  const rooms = new RoomManager();
  const created = rooms.create('Ana');
  const joined = rooms.join(created.room.code, 'Luis');
  const controller = new MatchController(rooms);
  return { rooms, room: joined.room, controller };
}

describe('RoomManager: herramientas de superadmin', () => {
  it('están activas por defecto y se pueden desactivar', () => {
    const enabled = new RoomManager();
    const room = enabled.create('Ana').room;
    expect(enabled.toRoomView(room).debugTools).toBe(true);

    const disabled = new RoomManager({ debugTools: false });
    const other = disabled.create('Ana').room;
    expect(disabled.toRoomView(other).debugTools).toBe(false);
  });
});

describe('MatchController', () => {
  it('procesa la preparación y empieza la partida', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');

    controller.handle(room, 'P1', { type: 'prepare', instanceIds: [] });
    expect(room.state.players.P1.ready).toBe(true);

    controller.handle(room, 'P2', { type: 'prepare', instanceIds: [] });
    expect(room.state.phase).toBe('PLAY');
    expect(room.state.activePlayer).toBeTruthy();
    expect(room.version).toBeGreaterThan(1);

    // La intro de batalla bloquea acciones y retrasa el reloj del turno.
    const lockRemaining = room.actionLockUntil - Date.now();
    expect(lockRemaining).toBeGreaterThan(0);
    expect(lockRemaining).toBeLessThanOrEqual(BATTLE_INTRO_MS);
  });

  it('bloquea la mesa al eliminar a un jugador', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;

    const result = controller.handle(room, 'P1', {
      type: 'debug',
      operation: 'lose',
      playerId: 'P2',
    });

    expect(result.events.some((event) => event.type === 'elimination')).toBe(true);
    const remaining = room.actionLockUntil - Date.now();
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(PLAYER_DEFEAT_LOCK_MS);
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

  it('cierra el turno por tiempo agotado', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;

    const result = controller.handleTimeout(room);
    expect(result).toBeTruthy();
    expect(result?.events.some((event) => event.type === 'timeout')).toBe(true);
    expect(room.state.activePlayer).toBe('P2');
    expect(room.state.turnNumber).toBe(2);
  });

  it('cancela un ataque declarado pero sin tirada al agotarse el tiempo', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    room.state.players.P2.field[0]!.definition.passive = null;
    const declared = declareAttack(
      room.state,
      room.state.players.P1.field[0]!.instanceId,
      room.state.players.P2.field[0]!.instanceId,
    );
    room.state = declared.state;
    expect(room.state.pendingAttack?.stage).toBe('ROLL');

    controller.handleTimeout(room);

    expect(room.state.pendingAttack).toBeNull();
    expect(room.state.activePlayer).toBe('P2');
  });

  it('no cierra el turno después de tirar el dado ni durante un bloqueo', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const attacker = room.state.players.P1.field[0]!;
    const target = room.state.players.P2.field[0]!;
    attacker.definition.atk = 2;
    attacker.definition.damage = [0, 1, 1, 1, 2, 2];
    attacker.definition.ca = 1;
    attacker.definition.passive = null;
    attacker.definition.active = null;
    target.definition.passive = null;
    target.definition.active = null;
    target.currentHp = 20;
    target.maxHp = 20;
    const declared = declareAttack(
      room.state,
      attacker.instanceId,
      target.instanceId,
    );
    const rolled = rollAttack(declared.state, 6);
    room.state = rolled.state;
    expect(controller.handleTimeout(room)).toBeNull();

    room.state = { ...rolled.state, pendingAttack: null };
    room.actionLockUntil = Date.now() + 5000;
    expect(controller.handleTimeout(room)).toBeNull();
  });

  it('aplica las herramientas de superadmin desde el servidor', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;

    controller.handle(room, 'P1', { type: 'debug', operation: 'setLife' });
    expect(room.state.players.P1.hp).toBe(4);
    expect(room.state.players.P2.hp).toBe(4);

    const victim = room.state.players.P1.field[0]!;
    const killed = controller.handle(room, 'P1', {
      type: 'debug',
      operation: 'killCard',
      playerId: 'P1',
      instanceId: victim.instanceId,
    });
    expect(killed.events.some((event) => event.type === 'death')).toBe(true);
    expect(room.state.players.P1.field).toHaveLength(3);

    room.actionLockUntil = 0;
    const target = room.state.players.P1.field[0]!;
    controller.handle(room, 'P1', {
      type: 'debug',
      operation: 'forceSpecial',
      playerId: 'P1',
      instanceId: target.instanceId,
    });
    expect(room.state.players.P1.field[0]!.definition.element).toBe('arcoiris');

    controller.handle(room, 'P2', { type: 'debug', operation: 'lose', playerId: 'P2' });
    expect(room.state.phase).toBe('GAME_OVER');
    expect(room.status).toBe('FINISHED');
  });

  it('aplica un cambio controlado con el elemento elegido', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const outgoing = room.state.players.P1.field[0]!;

    const result = controller.handle(room, 'P1', {
      type: 'debug',
      operation: 'swapWithElement',
      playerId: 'P1',
      instanceId: outgoing.instanceId,
      element: 'agua',
    });

    expect(result.events.some((event) => event.type === 'swap')).toBe(true);
    expect(room.state.players.P1.field.some((card) => card.definition.element === 'agua')).toBe(
      true,
    );
    expect(room.state.activePlayer).toBe('P2');
  });

  it('fusiona cartas de fuego y bloquea la animación', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const [first, second] = room.state.players.P1.field;
    for (const card of [first!, second!]) {
      card.definition.element = 'fuego';
      card.definition.name = 'Fuego';
      card.definition.tier = 1;
    }

    const result = controller.handle(room, 'P1', {
      type: 'fusion',
      instanceIds: [first!.instanceId, second!.instanceId],
    });

    expect(result.events.some((event) => event.type === 'fusion')).toBe(true);
    expect(
      room.state.players.P1.field.some((card) => card.definition.name === 'Magma'),
    ).toBe(true);
    expect(room.state.activePlayer).toBe('P2');
    expect(room.actionLockUntil).toBeGreaterThan(Date.now() + 5000);
  });

  it('prepara dos cartas del mismo elemento desde el servidor', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;

    controller.handle(room, 'P1', {
      type: 'debug',
      operation: 'twoOfElement',
      playerId: 'P1',
      element: 'viento',
    });

    expect(room.state.players.P1.field[0]!.definition.element).toBe('viento');
    expect(room.state.players.P1.field[1]!.definition.element).toBe('viento');
    expect(room.state.activePlayer).toBe('P1');
  });

  it('rechaza debug con un ataque pendiente o una carta ajena', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const attacker = room.state.players.P1.field[0]!;
    const target = room.state.players.P2.field[0]!;
    attacker.definition.passive = null;
    attacker.definition.active = null;
    target.definition.passive = null;
    target.definition.active = null;
    const declared = declareAttack(room.state, attacker.instanceId, target.instanceId);
    room.state = declared.state;

    expect(() => controller.handle(room, 'P1', { type: 'debug', operation: 'setLife' })).toThrow(
      'ataque pendiente',
    );

    room.state = startedRoom().room.state!;
    room.state.phase = 'PLAY';
    expect(() =>
      controller.handle(room, 'P1', {
        type: 'debug',
        operation: 'killCard',
        playerId: 'P1',
        instanceId: 'no-existe',
      }),
    ).toThrow('mesa');
  });

  it('bloquea acciones durante la animación de una penalización', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const outgoing = room.state.players.P1.field[0]!;
    outgoing.currentHp = 1;

    controller.handle(room, 'P1', { type: 'swap', instanceIds: [outgoing.instanceId] });
    expect(room.actionLockUntil).toBeGreaterThan(Date.now());
  });

  it('no bloquea un cambio sin penalización', () => {
    const { room, controller } = startedRoom();
    if (!room.state) throw new Error('Sin estado');
    room.state.phase = 'PLAY';
    room.state.activePlayer = 'P1';
    room.state.turnNumber = 1;
    const outgoing = room.state.players.P1.field[0]!;
    outgoing.currentHp = outgoing.maxHp;

    controller.handle(room, 'P1', { type: 'swap', instanceIds: [outgoing.instanceId] });
    expect(room.actionLockUntil).toBe(0);
  });

  it('bloquea acciones mientras dura la animación', () => {
    const { room, controller } = startedRoom();
    room.actionLockUntil = Date.now() + 5000;

    expect(() =>
      controller.handle(room, 'P1', { type: 'prepare', instanceIds: [] }),
    ).toThrow('Espera a que termine la animación');
  });

  it('rechaza una revancha antes de terminar la partida', () => {
    const { room, controller } = startedRoom();
    expect(() => controller.handle(room, 'P1', { type: 'rematch' })).toThrow(
      'todavía no ha terminado',
    );
  });
});

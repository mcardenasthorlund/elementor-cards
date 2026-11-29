import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  GameActionAck,
  GameUpdate,
  RoomAck,
  RoomView,
  ServerToClientEvents,
} from '../../shared/src/index';
import { createElementalServer, type ElementalServer } from '../src/create-server';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type RoomSuccess = Extract<RoomAck, { ok: true }>;

let server: ElementalServer;
let url = '';
let clients: ClientSocket[] = [];

beforeAll(async () => {
  server = createElementalServer({ startCleanup: false, publicDir: null });
  await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
  const address = server.httpServer.address() as AddressInfo;
  url = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  for (const client of clients) client.close();
  clients = [];
  await server.close();
});

afterEach(() => {
  for (const client of clients) client.close();
  clients = [];
});

async function connect(): Promise<ClientSocket> {
  const client: ClientSocket = ioClient(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('connect', () => resolve());
    client.once('connect_error', (error) => reject(error));
  });
  return client;
}

function request<T>(register: (callback: (response: T) => void) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout esperando respuesta')), 4000);
    register((response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function nextGame(socket: ClientSocket): Promise<GameUpdate> {
  return new Promise<GameUpdate>((resolve) => socket.once('game:update', resolve));
}

function nextRoom(socket: ClientSocket): Promise<RoomView> {
  return new Promise<RoomView>((resolve) => socket.once('room:update', resolve));
}

async function createRoom(name = 'Ana'): Promise<{ socket: ClientSocket; ack: RoomSuccess }> {
  const socket = await connect();
  const ack = await request<RoomAck>((callback) =>
    socket.emit('room:create', { name }, callback),
  );
  if (!ack.ok) throw new Error(ack.error.message);
  return { socket, ack };
}

async function createAndJoin(): Promise<{
  a: ClientSocket;
  b: ClientSocket;
  created: RoomSuccess;
  joined: RoomSuccess;
  gameForA: GameUpdate;
  gameForB: GameUpdate;
}> {
  const { socket: a, ack: created } = await createRoom('Ana');
  const b = await connect();
  const gameForA = nextGame(a);
  const gameForB = nextGame(b);
  const joined = await request<RoomAck>((callback) =>
    b.emit('room:join', { code: created.code, name: 'Luis' }, callback),
  );
  if (!joined.ok) throw new Error(joined.error.message);
  const [updateA, updateB] = await Promise.all([gameForA, gameForB]);
  return { a, b, created, joined, gameForA: updateA, gameForB: updateB };
}

describe('online sockets', () => {
  it('crea una sala, se une P2 y mantiene la mano rival oculta', async () => {
    const { created, joined, gameForA, gameForB } = await createAndJoin();
    expect(created.room.status).toBe('WAITING');
    expect(joined.room.status).toBe('IN_PROGRESS');
    expect(joined.playerId).toBe('P2');
    expect(joined.room.code).toMatch(/^ELM-/);

    const viewA = gameForA.view;
    expect(viewA.viewerId).toBe('P1');
    expect(viewA.phase).toBe('PREPARE');
    expect(viewA.players.P1.hand).toHaveLength(3);
    expect(viewA.players.P2.hand).toHaveLength(0);
    expect(viewA.players.P2.handCount).toBe(3);
    expect(viewA.players.P2.field).toHaveLength(0);

    const viewB = gameForB.view;
    expect(viewB.viewerId).toBe('P2');
    expect(viewB.players.P2.hand).toHaveLength(3);
    expect(viewB.players.P1.hand).toHaveLength(0);
    expect(viewB.players.P1.handCount).toBe(3);
  });

  it('oculta el campo rival hasta que ambos despliegan', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();

    const p1Card = gameForA.view.players.P1.hand[0]!.instanceId;
    const updateA1 = nextGame(a);
    const updateB1 = nextGame(b);
    const deployA = await request<GameActionAck>((callback) =>
      a.emit('game:action', { type: 'deploy', instanceIds: [p1Card] }, callback),
    );
    expect(deployA.ok).toBe(true);
    const [viewA1, viewB1] = await Promise.all([updateA1, updateB1]);

    expect(viewA1.view.phase).toBe('PREPARE');
    expect(viewA1.view.players.P1.field).toHaveLength(1);
    expect(viewA1.view.players.P2.field).toHaveLength(0);
    expect(viewB1.view.players.P1.field).toHaveLength(0);
    expect(viewB1.view.players.P1.fieldCount).toBe(1);
    expect(viewB1.view.players.P2.field).toHaveLength(0);

    const p2Card = gameForB.view.players.P2.hand[0]!.instanceId;
    const updateA2 = nextGame(a);
    const updateB2 = nextGame(b);
    const deployB = await request<GameActionAck>((callback) =>
      b.emit('game:action', { type: 'deploy', instanceIds: [p2Card] }, callback),
    );
    expect(deployB.ok).toBe(true);
    const [viewA2, viewB2] = await Promise.all([updateA2, updateB2]);

    expect(viewA2.view.phase).toBe('COMBAT');
    expect(viewA2.view.players.P1.field).toHaveLength(1);
    expect(viewA2.view.players.P2.field).toHaveLength(1);
    expect(viewA2.view.initiativeWinner).toBeTruthy();
    expect(viewB2.view.currentAttacker).toBe(viewA2.view.currentAttacker);
  });

  it('rechaza acciones fuera de turno y no acepta dados del cliente', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const p1Card = gameForA.view.players.P1.hand[0]!.instanceId;
    const p2Card = gameForB.view.players.P2.hand[0]!.instanceId;

    const updateA1 = nextGame(a);
    const updateB1 = nextGame(b);
    await request<GameActionAck>((callback) =>
      a.emit('game:action', { type: 'deploy', instanceIds: [p1Card] }, callback),
    );
    await Promise.all([updateA1, updateB1]);

    const updateA2 = nextGame(a);
    const updateB2 = nextGame(b);
    await request<GameActionAck>((callback) =>
      b.emit('game:action', { type: 'deploy', instanceIds: [p2Card] }, callback),
    );
    const [viewA, viewB] = await Promise.all([updateA2, updateB2]);

    const current = viewA.view.currentAttacker;
    expect(current).toBeTruthy();
    const currentId = current === 'P1' ? 'P1' : 'P2';
    const nonCurrentId = currentId === 'P1' ? 'P2' : 'P1';
    const currentSocket = currentId === 'P1' ? a : b;
    const nonCurrentSocket = nonCurrentId === 'P1' ? a : b;
    const currentView = currentId === 'P1' ? viewA : viewB;

    const attacker = currentView.view.players[currentId].field[0]!;
    const target = currentView.view.players[nonCurrentId].field[0]!;

    const illegalAttack = await request<GameActionAck>((callback) =>
      nonCurrentSocket.emit(
        'game:action',
        {
          type: 'attack',
          attackerInstanceId: currentView.view.players[nonCurrentId].field[0]!.instanceId,
          targetInstanceId: attacker.instanceId,
        },
        callback,
      ),
    );
    expect(illegalAttack.ok).toBe(false);

    const attackUpdateA = nextGame(a);
    const attackUpdateB = nextGame(b);
    const attack = await request<GameActionAck>((callback) =>
      currentSocket.emit(
        'game:action',
        {
          type: 'attack',
          attackerInstanceId: attacker.instanceId,
          targetInstanceId: target.instanceId,
        },
        callback,
      ),
    );
    expect(attack.ok).toBe(true);
    await Promise.all([attackUpdateA, attackUpdateB]);

    const illegalRoll = await request<GameActionAck>((callback) =>
      nonCurrentSocket.emit('game:action', { type: 'roll' }, callback),
    );
    expect(illegalRoll.ok).toBe(false);
  });

  it('reconecta con el token y recupera la vista', async () => {
    const { a, b, created, joined, gameForA } = await createAndJoin();
    const token = joined.ok ? joined.playerToken : '';
    expect(token).not.toBe('');

    const roomUpdate = nextRoom(a);
    b.close();
    const room = await roomUpdate;
    const p2 = room.players.find((player) => player.id === 'P2');
    expect(p2?.connected).toBe(false);

    const b2 = await connect();
    const gameUpdate = nextGame(b2);
    const reconnected = await request<RoomAck>((callback) =>
      b2.emit('room:reconnect', { code: created.code, token }, callback),
    );
    expect(reconnected.ok).toBe(true);
    const game = await gameUpdate;
    expect(game.view.viewerId).toBe('P2');
    expect(game.view.players.P2.hand).toHaveLength(3);
    expect(gameForA.view.players.P2.hand).toHaveLength(0);
  });

  it('rechaza payloads inválidos', async () => {
    const { socket } = await createRoom('Ana');
    const response = await request<GameActionAck>((callback) =>
      socket.emit(
        'game:action',
        { type: 'deploy', instanceIds: [] } as never,
        callback,
      ),
    );
    expect(response.ok).toBe(false);
    expect(response.error?.code).toBe('INVALID_PAYLOAD');
  });
});

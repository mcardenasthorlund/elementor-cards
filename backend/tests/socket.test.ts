import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  GameActionAck,
  GameUpdate,
  IntentUpdate,
  RoomAck,
  RoomView,
  ServerToClientEvents,
  StickerReceived,
} from '../../shared/src/index';
import { createElementalServer, type ElementalServer } from '../src/create-server';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type RoomSuccess = Extract<RoomAck, { ok: true }>;

let server: ElementalServer;
let url = '';
let clients: ClientSocket[] = [];

beforeAll(async () => {
  server = createElementalServer({ startCleanup: false, publicDir: null, battleIntroMs: 0 });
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

async function prepareBoth(
  a: ClientSocket,
  b: ClientSocket,
  gameForA: GameUpdate,
  gameForB: GameUpdate,
): Promise<{ viewA: GameUpdate; viewB: GameUpdate }> {
  const p1Ids = gameForA.view.players.P1.field.map((card) => card.instanceId);
  const p2Ids = gameForB.view.players.P2.field.map((card) => card.instanceId);

  const updateA1 = nextGame(a);
  const updateB1 = nextGame(b);
  const first = await request<GameActionAck>((callback) =>
    a.emit('game:action', { type: 'prepare', instanceIds: p1Ids.slice(0, 1) }, callback),
  );
  expect(first.ok).toBe(true);
  await Promise.all([updateA1, updateB1]);

  const updateA2 = nextGame(a);
  const updateB2 = nextGame(b);
  const second = await request<GameActionAck>((callback) =>
    b.emit('game:action', { type: 'prepare', instanceIds: p2Ids.slice(0, 1) }, callback),
  );
  expect(second.ok).toBe(true);
  const [viewA, viewB] = await Promise.all([updateA2, updateB2]);
  return { viewA, viewB };
}

describe('online sockets', () => {
  it('crea una sala, se une P2 y oculta el campo rival', async () => {
    const { created, joined, gameForA, gameForB } = await createAndJoin();
    expect(created.room.status).toBe('WAITING');
    expect(joined.room.status).toBe('IN_PROGRESS');
    expect(joined.playerId).toBe('P2');
    expect(joined.room.code).toMatch(/^ELM-/);

    const viewA = gameForA.view;
    expect(viewA.viewerId).toBe('P1');
    expect(viewA.phase).toBe('PREPARE');
    expect(viewA.players.P1.field).toHaveLength(3);
    expect(viewA.players.P2.field).toHaveLength(0);
    expect(viewA.players.P2.fieldCount).toBe(3);
    expect(viewA.players.P1.deckCount).toBe(17);
    expect('hand' in viewA.players.P1).toBe(false);

    const viewB = gameForB.view;
    expect(viewB.viewerId).toBe('P2');
    expect(viewB.players.P2.field).toHaveLength(3);
    expect(viewB.players.P1.field).toHaveLength(0);
  });

  it('revela el campo cuando ambos confirman y empieza el turno', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const { viewA, viewB } = await prepareBoth(a, b, gameForA, gameForB);

    expect(viewA.view.phase).toBe('PLAY');
    expect(viewA.view.players.P1.field).toHaveLength(3);
    expect(viewA.view.players.P2.field).toHaveLength(3);
    expect(viewA.view.activePlayer).toBeTruthy();
    expect(viewB.view.activePlayer).toBe(viewA.view.activePlayer);
  });

  it('retransmite la intención de selección al rival y no al emisor', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const { viewA, viewB } = await prepareBoth(a, b, gameForA, gameForB);

    const currentId = viewA.view.activePlayer!;
    const currentSocket = currentId === 'P1' ? a : b;
    const rivalSocket = currentId === 'P1' ? b : a;
    const currentView = currentId === 'P1' ? viewA : viewB;
    const rivalId = currentId === 'P1' ? 'P2' : 'P1';
    const attacker = currentView.view.players[currentId].field[0]!;
    const rivalField = currentView.view.players[rivalId].field;
    const alive = rivalField.filter((card) => card.currentHp > 0);
    const target = alive[0]!;
    const intent = {
      type: 'attack' as const,
      attackerId: attacker.instanceId,
      targetId: target.instanceId,
    };

    let senderReceived = false;
    const senderListener = (update: IntentUpdate): void => {
      if (update.intent.type === 'attack') senderReceived = true;
    };
    currentSocket.on('game:intent', senderListener);
    const received = new Promise<IntentUpdate>((resolve) => {
      const handler = (update: IntentUpdate): void => {
        if (update.intent.type !== 'attack') return;
        rivalSocket.off('game:intent', handler);
        resolve(update);
      };
      rivalSocket.on('game:intent', handler);
    });

    const ack = await request<GameActionAck>((callback) =>
      currentSocket.emit('game:intent', intent, callback),
    );
    expect(ack.ok).toBe(true);
    const update = await received;
    expect(update.playerId).toBe(currentId);
    expect(update.intent).toEqual(intent);
    expect(senderReceived).toBe(false);

    const illegal = await request<GameActionAck>((callback) =>
      rivalSocket.emit('game:intent', { type: 'idle' }, callback),
    );
    expect(illegal.ok).toBe(false);
    currentSocket.off('game:intent', senderListener);
  });

  it('rechaza acciones fuera de turno y acepta el ataque del jugador activo', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const { viewA, viewB } = await prepareBoth(a, b, gameForA, gameForB);

    const currentId = viewA.view.activePlayer;
    expect(currentId).toBeTruthy();
    const currentSocket = currentId === 'P1' ? a : b;
    const nonCurrentSocket = currentId === 'P1' ? b : a;
    const currentView = currentId === 'P1' ? viewA : viewB;
    const rivalId = currentId === 'P1' ? 'P2' : 'P1';

    const attacker = currentView.view.players[currentId!].field[0]!;
    const rivalField = currentView.view.players[rivalId].field;
    const alive = rivalField.filter((card) => card.currentHp > 0);
    const target = alive[0]!;

    const illegalAttack = await request<GameActionAck>((callback) =>
      nonCurrentSocket.emit(
        'game:action',
        {
          type: 'attack',
          attackerInstanceId: currentView.view.players[rivalId].field[0]!.instanceId,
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

  it('permite cambiar cartas y pasa el turno', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const { viewA, viewB } = await prepareBoth(a, b, gameForA, gameForB);

    const currentId = viewA.view.activePlayer!;
    const currentSocket = currentId === 'P1' ? a : b;
    const currentView = currentId === 'P1' ? viewA : viewB;
    const cardId = currentView.view.players[currentId].field[0]!.instanceId;

    const updateA = nextGame(a);
    const updateB = nextGame(b);
    const swap = await request<GameActionAck>((callback) =>
      currentSocket.emit('game:action', { type: 'swap', instanceIds: [cardId] }, callback),
    );
    expect(swap.ok).toBe(true);
    const [afterA, afterB] = await Promise.all([updateA, updateB]);
    expect(afterA.view.activePlayer).not.toBe(currentId);
    expect(afterA.view.turnNumber).toBe(2);
    expect(afterB.view.players[currentId].field).toHaveLength(3);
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
    expect(game.view.players.P2.field).toHaveLength(3);
    expect(gameForA.view.players.P2.field).toHaveLength(0);
  });

  it('entrega stickers solo al rival y limita el spam', async () => {
    const { a, b, gameForA, gameForB } = await createAndJoin();
    const { viewA } = await prepareBoth(a, b, gameForA, gameForB);

    const senderId = viewA.view.activePlayer!;
    const sender = senderId === 'P1' ? a : b;
    const rival = senderId === 'P1' ? b : a;

    let senderReceived = false;
    const senderListener = (): void => {
      senderReceived = true;
    };
    sender.on('sticker:received', senderListener);

    const received = new Promise<StickerReceived>((resolve) =>
      rival.once('sticker:received', resolve),
    );
    const ack = await request<GameActionAck>((callback) =>
      sender.emit('sticker:send', { stickerId: 'gg' }, callback),
    );
    expect(ack.ok).toBe(true);

    const sticker = await received;
    expect(sticker.from).toBe(senderId);
    expect(sticker.stickerId).toBe('gg');

    const spam = await request<GameActionAck>((callback) =>
      sender.emit('sticker:send', { stickerId: 'gg' }, callback),
    );
    expect(spam.ok).toBe(false);
    expect(spam.error?.code).toBe('STICKER_RATE_LIMIT');
    expect(senderReceived).toBe(false);

    sender.off('sticker:received', senderListener);
  });

  it('rechaza stickers desconocidos y antes de empezar la partida', async () => {
    const { socket } = await createRoom('Ana');
    const waiting = await request<GameActionAck>((callback) =>
      socket.emit('sticker:send', { stickerId: 'gg' }, callback),
    );
    expect(waiting.ok).toBe(false);
    expect(waiting.error?.code).toBe('ROOM_NOT_ACTIVE');

    const { a, b, gameForA, gameForB } = await createAndJoin();
    await prepareBoth(a, b, gameForA, gameForB);

    const invalid = await request<GameActionAck>((callback) =>
      a.emit('sticker:send', { stickerId: 'no-existe' } as never, callback),
    );
    expect(invalid.ok).toBe(false);
    expect(invalid.error?.code).toBe('INVALID_PAYLOAD');
  });

  it('permite al host iniciar una sala Royale de tres jugadores', async () => {
    const a = await connect();
    const created = await request<RoomAck>((callback) =>
      a.emit('room:create', { name: 'Ana', mode: 'royale', maxPlayers: 3 }, callback),
    );
    if (!created.ok) throw new Error(created.error.message);
    expect(created.room.mode).toBe('royale');
    expect(created.room.maxPlayers).toBe(3);

    const b = await connect();
    const c = await connect();
    const joinedB = await request<RoomAck>((callback) =>
      b.emit('room:join', { code: created.code, name: 'Luis' }, callback),
    );
    const joinedC = await request<RoomAck>((callback) =>
      c.emit('room:join', { code: created.code, name: 'Eva' }, callback),
    );
    if (!joinedB.ok || !joinedC.ok) throw new Error('No se pudo unir la sala');
    expect(joinedB.room.status).toBe('WAITING');
    expect(joinedC.room.canStart).toBe(true);

    const updates = [nextGame(a), nextGame(b), nextGame(c)];
    const start = await request<GameActionAck>((callback) =>
      a.emit('room:start', callback),
    );
    expect(start.ok).toBe(true);

    const [gameA, gameB, gameC] = await Promise.all(updates);
    expect(gameA.view.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(gameA.view.players.P2.fieldCount).toBe(3);
    expect(gameA.view.players.P3.fieldCount).toBe(3);
    expect(gameB.view.viewerId).toBe('P2');
    expect(gameC.view.viewerId).toBe('P3');
  });

  it('rechaza payloads inválidos', async () => {
    const { socket } = await createRoom('Ana');
    const response = await request<GameActionAck>((callback) =>
      socket.emit(
        'game:action',
        { type: 'swap', instanceIds: [] } as never,
        callback,
      ),
    );
    expect(response.ok).toBe(false);
    expect(response.error?.code).toBe('INVALID_PAYLOAD');
  });
});

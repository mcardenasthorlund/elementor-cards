import type { AddressInfo } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  RoomAck,
  ServerStatus,
  ServerToClientEvents,
  SocketError,
} from '../../shared/src/index';
import { createElementalServer, type ElementalServer } from '../src/create-server';
import { AccountStore } from '../src/account-store';
import { RoomManager } from '../src/room-manager';
import { SettingsStore } from '../src/settings-store';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let dataDir = '';

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), 'elemental-admin-'));
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

async function startServer(
  options: Partial<Parameters<typeof createElementalServer>[0]> = {},
): Promise<{ server: ElementalServer; url: string }> {
  const server = createElementalServer({
    startCleanup: false,
    publicDir: null,
    battleIntroMs: 0,
    dataDir,
    adminUsername: 'root',
    adminPassword: 'secreto-admin',
    ...options,
  });
  await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
  const address = server.httpServer.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${address.port}` };
}

async function loginAdmin(url: string): Promise<string> {
  const response = await fetch(`${url}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'root', password: 'secreto-admin' }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie');
  expect(cookie).toContain('elemental_admin=');
  return cookie!.split(';')[0]!;
}

function connect(url: string): Promise<ClientSocket> {
  const client: ClientSocket = ioClient(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

function ack<T>(register: (callback: (response: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout esperando ack')), 4000);
    register((response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

describe('AccountStore: administración de usuarios', () => {
  it('crea, actualiza contraseña, desactiva, reactiva y elimina cuentas', async () => {
    const store = new AccountStore(dataDir);
    const regular = await store.register('Ana', 'secreto123');
    const created = await store.adminCreate('Nuevo', 'clave123');
    expect(created.disabled).toBe(false);
    expect(created.activeSessions).toBe(0);
    expect((await store.login('Nuevo', 'clave123')).user.username).toBe('Nuevo');

    const updated = await store.adminUpdate(created.id, { password: 'nueva123' });
    expect(updated.activeSessions).toBe(0);
    await expect(store.login('Nuevo', 'clave123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    const relogin = await store.login('Nuevo', 'nueva123');
    expect(relogin.user.id).toBe(created.id);

    await store.saveProgress(created.id, { completed: ['fuego'], current: 'agua' });
    const listed = await store.listUsers();
    expect(listed.find((user) => user.id === created.id)?.progress).toEqual({
      completed: ['fuego'],
      current: 'agua',
    });

    const disabled = await store.adminUpdate(created.id, { disabled: true });
    expect(disabled.disabled).toBe(true);
    expect(await store.userForToken(relogin.token)).toBeNull();
    await expect(store.login('Nuevo', 'nueva123')).rejects.toMatchObject({
      code: 'ACCOUNT_DISABLED',
      status: 403,
    });

    const enabled = await store.adminUpdate(created.id, { disabled: false });
    expect(enabled.disabled).toBe(false);
    expect((await store.login('Nuevo', 'nueva123')).user.id).toBe(created.id);

    const before = await store.accountStats();
    expect(before).toEqual({ total: 2, active: 2, disabled: 0 });
    await store.adminDelete(created.id);
    expect((await store.listUsers()).map((user) => user.id)).toEqual([regular.user.id]);
    expect(await store.accountStats()).toEqual({ total: 1, active: 1, disabled: 0 });
    await expect(store.adminDelete('../../fuera')).rejects.toMatchObject({
      code: 'ACCOUNT_NOT_FOUND',
    });
  });
});

describe('SettingsStore y aforo de salas', () => {
  it('persiste los ajustes y los recupera al reiniciar', async () => {
    const store = new SettingsStore(dataDir, { maxRooms: 7, maintenance: false });
    expect(store.get()).toEqual({ maxRooms: 7, maintenance: false });
    await store.update({ maxRooms: 3, maintenance: true });
    expect(store.get()).toEqual({ maxRooms: 3, maintenance: true });

    const reloaded = new SettingsStore(dataDir);
    expect(reloaded.get()).toEqual({ maxRooms: 3, maintenance: true });
  });

  it('solo cuenta como activas las salas en espera o en partida', () => {
    const manager = new RoomManager();
    const first = manager.create('Ana');
    const second = manager.create('Luis');
    expect(manager.activeCount()).toBe(2);
    second.room.status = 'FINISHED';
    expect(manager.activeCount()).toBe(1);
    expect(manager.list()).toHaveLength(2);
    expect(first.room.code).not.toBe(second.room.code);
  });
});

describe('API de administración', () => {
  it('protege el panel, gestiona usuarios y aplica mantenimiento', async () => {
    const { server, url } = await startServer({ maxRooms: 4 });
    try {
      const status = (await (await fetch(`${url}/api/server/status`)).json()) as ServerStatus;
      expect(status).toEqual({ maintenance: false, maxRooms: 4, activeRooms: 0, canCreateRoom: true });

      expect((await fetch(`${url}/api/admin/users`)).status).toBe(401);
      const badLogin = await fetch(`${url}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'root', password: 'mala' }),
      });
      expect(badLogin.status).toBe(401);

      const cookie = await loginAdmin(url);
      const session = await fetch(`${url}/api/admin/session`, { headers: { Cookie: cookie } });
      expect((await session.json()) as object).toMatchObject({ authenticated: true, username: 'root' });

      const create = await fetch(`${url}/api/admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ username: 'Manual', password: 'clave123' }),
      });
      expect(create.status).toBe(201);
      const created = (await create.json()) as { user: { id: string; username: string } };
      expect(created.user.username).toBe('Manual');

      const listed = (await (
        await fetch(`${url}/api/admin/users`, { headers: { Cookie: cookie } })
      ).json()) as { users: { id: string }[] };
      expect(listed.users.some((user) => user.id === created.user.id)).toBe(true);

      const disable = await fetch(`${url}/api/admin/users/${created.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ disabled: true }),
      });
      expect(disable.status).toBe(200);
      expect(((await disable.json()) as { user: { disabled: boolean } }).user.disabled).toBe(true);

      const password = await fetch(`${url}/api/admin/users/${created.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ password: 'nueva123', disabled: false }),
      });
      expect(password.status).toBe(200);

      const settings = await fetch(`${url}/api/admin/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ maxRooms: 2, maintenance: true }),
      });
      expect(settings.status).toBe(200);
      const publicAfter = (await (await fetch(`${url}/api/server/status`)).json()) as ServerStatus;
      expect(publicAfter).toEqual({
        maintenance: true,
        maxRooms: 2,
        activeRooms: 0,
        canCreateRoom: false,
      });

      const summary = (await (
        await fetch(`${url}/api/admin/status`, { headers: { Cookie: cookie } })
      ).json()) as { settings: { maintenance: boolean }; users: { total: number } };
      expect(summary.settings.maintenance).toBe(true);
      expect(summary.users.total).toBe(1);

      const remove = await fetch(`${url}/api/admin/users/${created.user.id}`, {
        method: 'DELETE',
        headers: { Cookie: cookie },
      });
      expect(remove.status).toBe(204);

      await fetch(`${url}/api/admin/logout`, { method: 'POST', headers: { Cookie: cookie } });
      expect((await fetch(`${url}/api/admin/session`, { headers: { Cookie: cookie } })).status).toBe(401);
    } finally {
      await server.close();
    }
  });

  it('deshabilita el panel si no hay contraseña de administración', async () => {
    const { server, url } = await startServer({ adminPassword: '' });
    try {
      expect((await fetch(`${url}/api/admin/session`)).status).toBe(503);
      const login = await fetch(`${url}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'root', password: 'x' }),
      });
      expect(login.status).toBe(503);
    } finally {
      await server.close();
    }
  });
});

describe('Salas online: límite y mantenimiento', () => {
  it('rechaza crear salas por encima del límite y permite unirse a una existente', async () => {
    const { server, url } = await startServer({ maxRooms: 1, maintenance: false });
    const clients: ClientSocket[] = [];
    try {
      const first = await connect(url);
      clients.push(first);
      const created = await ack<RoomAck>((callback) =>
        first.emit('room:create', { name: 'Ana', mode: 'royale', maxPlayers: 3 }, callback),
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;

      const second = await connect(url);
      clients.push(second);
      const rejected = await ack<RoomAck>((callback) =>
        second.emit('room:create', { name: 'Luis' }, callback),
      );
      expect(rejected.ok).toBe(false);
      if (rejected.ok) return;
      expect(rejected.error.code).toBe('ROOM_LIMIT_REACHED');

      const joined = await ack<RoomAck>((callback) =>
        second.emit('room:join', { code: created.code, name: 'Luis' }, callback),
      );
      expect(joined.ok).toBe(true);
    } finally {
      for (const client of clients) client.close();
      await server.close();
    }
  });

  it('bloquea nuevas partidas en mantenimiento, avisa por socket y deja terminar las abiertas', async () => {
    const { server, url } = await startServer({ maxRooms: 5, maintenance: false });
    const clients: ClientSocket[] = [];
    try {
      const host = await connect(url);
      clients.push(host);
      const created = await ack<RoomAck>((callback) =>
        host.emit('room:create', { name: 'Ana', mode: 'royale', maxPlayers: 3 }, callback),
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;

      const cookie = await loginAdmin(url);
      const statusPromise = new Promise<ServerStatus>((resolve) => {
        host.once('server:status', resolve);
      });
      const patch = await fetch(`${url}/api/admin/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ maintenance: true }),
      });
      expect(patch.status).toBe(200);
      expect((await statusPromise).maintenance).toBe(true);

      const other = await connect(url);
      clients.push(other);
      const createError = await new Promise<SocketError>((resolve) => {
        other.emit('room:create', { name: 'Luis' }, (response: RoomAck) => {
          resolve(response.ok ? { code: 'OK', message: '' } : response.error);
        });
      });
      expect(createError.code).toBe('MAINTENANCE_MODE');

      const joinError = await new Promise<SocketError>((resolve) => {
        other.emit('room:join', { code: created.code, name: 'Luis' }, (response: RoomAck) => {
          resolve(response.ok ? { code: 'OK', message: '' } : response.error);
        });
      });
      expect(joinError.code).toBe('MAINTENANCE_MODE');

      const startError = await new Promise<SocketError>((resolve) => {
        host.emit('room:start', (response) => {
          resolve(response.ok ? { code: 'OK', message: '' } : response.error!);
        });
      });
      expect(startError.code).toBe('MAINTENANCE_MODE');

      // Las salas ya creadas siguen existiendo y su estado sigue siendo visible.
      expect(server.rooms.list()).toHaveLength(1);
      expect(server.rooms.list()[0]?.status).toBe('WAITING');
    } finally {
      for (const client of clients) client.close();
      await server.close();
    }
  });
});

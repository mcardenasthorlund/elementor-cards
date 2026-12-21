import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AVATAR, type AvatarConfig } from '@shared/index';
import { AdminService, type AdminStatus, type AdminUser } from './admin.service';

function response(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeUser(id: string, username: string, overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id,
    username,
    avatar: DEFAULT_AVATAR as AvatarConfig,
    disabled: false,
    createdAt: '2026-01-01T10:00:00.000Z',
    activeSessions: 1,
    progress: { completed: ['fuego'], current: 'agua' },
    ...overrides,
  };
}

function makeStatus(overrides: Partial<AdminStatus> = {}): AdminStatus {
  return {
    server: { uptime: 125, now: Date.now(), version: '0.4.0-beta' },
    settings: { maxRooms: 10, maintenance: false },
    publicStatus: { maintenance: false, maxRooms: 10, activeRooms: 0, canCreateRoom: true },
    users: { total: 1, active: 1, disabled: 0 },
    rooms: { active: 0, total: 0, list: [] },
    ...overrides,
  };
}

describe('AdminService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('detecta panel deshabilitado y sesión no autenticada', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ code: 'ADMIN_DISABLED' }, 503))
      .mockResolvedValueOnce(response({ code: 'ADMIN_UNAUTHORIZED' }, 401));
    vi.stubGlobal('fetch', fetchMock);
    const service = TestBed.inject(AdminService);

    await service.checkSession();
    expect(service.session()).toBe('disabled');
    await service.checkSession();
    expect(service.session()).toBe('unauthenticated');
  });

  it('inicia sesión, carga estado y usuarios, y guarda ajustes', async () => {
    const user = makeUser('a'.repeat(64), 'Ana');
    let current = makeStatus({ users: { total: 1, active: 1, disabled: 0 } });
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/admin/session') return response({ authenticated: true, username: 'root' });
      if (url === '/api/admin/login') return response({ ok: true, username: 'root' });
      if (url === '/api/admin/status') return response(current);
      if (url === '/api/admin/users') return response({ users: [user] });
      if (url === '/api/admin/settings' && init?.method === 'PATCH') {
        const patch = JSON.parse(String(init.body)) as { maxRooms: number; maintenance: boolean };
        current = makeStatus({
          settings: patch,
          publicStatus: {
            maintenance: patch.maintenance,
            maxRooms: patch.maxRooms,
            activeRooms: 0,
            canCreateRoom: !patch.maintenance,
          },
        });
        return response({ settings: patch, publicStatus: current.publicStatus });
      }
      return response({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const service = TestBed.inject(AdminService);

    await service.checkSession();
    expect(service.session()).toBe('authenticated');
    const login = await service.login('root', 'secreto');
    expect(login.ok).toBe(true);
    expect(service.username()).toBe('root');

    await service.refreshAll();
    expect(service.status()?.settings.maxRooms).toBe(10);
    expect(service.users()).toHaveLength(1);
    expect(service.users()[0]?.username).toBe('Ana');

    const saved = await service.updateSettings({ maxRooms: 4, maintenance: true });
    expect(saved.ok).toBe(true);
    expect(service.status()?.settings).toEqual({ maxRooms: 4, maintenance: true });
    expect(service.status()?.publicStatus.maintenance).toBe(true);
  });

  it('crea, actualiza y elimina usuarios manteniendo la lista local', async () => {
    const existing = makeUser('a'.repeat(64), 'Ana');
    const created = makeUser('b'.repeat(64), 'Nuevo', { activeSessions: 0 });
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/admin/users' && init?.method === 'POST') return response({ user: created }, 201);
      if (url === `/api/admin/users/${created.id}` && init?.method === 'PATCH') {
        return response({ user: { ...created, disabled: true, activeSessions: 0 } });
      }
      if (url === `/api/admin/users/${created.id}` && init?.method === 'DELETE') {
        return response(null, 204);
      }
      if (url === '/api/admin/status') return response(makeStatus());
      if (url === '/api/admin/users') return response({ users: [existing] });
      return response({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const service = TestBed.inject(AdminService);
    service.users.set([existing]);

    expect((await service.createUser('Nuevo', 'clave123')).ok).toBe(true);
    expect(service.users().map((user) => user.username)).toEqual(['Nuevo', 'Ana']);

    expect((await service.updateUser(created.id, { disabled: true })).ok).toBe(true);
    expect(service.users().find((user) => user.id === created.id)?.disabled).toBe(true);

    expect((await service.deleteUser(created.id)).ok).toBe(true);
    expect(service.users().map((user) => user.username)).toEqual(['Ana']);
  });
});

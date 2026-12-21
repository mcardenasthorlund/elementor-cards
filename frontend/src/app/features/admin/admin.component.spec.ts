import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DEFAULT_AVATAR, type AvatarConfig } from '@shared/index';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminStatus, AdminUser } from '../../core/admin.service';
import { AdminService } from '../../core/admin.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { AdminComponent } from './admin.component';

function makeUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 'a'.repeat(64),
    username: 'Ana',
    avatar: DEFAULT_AVATAR as AvatarConfig,
    disabled: false,
    createdAt: '2026-01-02T10:00:00.000Z',
    lastLoginAt: '2026-02-01T10:00:00.000Z',
    activeSessions: 2,
    progress: { completed: ['fuego', 'agua'], current: 'tierra' },
    ...overrides,
  };
}

function makeStatus(overrides: Partial<AdminStatus> = {}): AdminStatus {
  return {
    server: { uptime: 3720, now: Date.now(), version: '0.4.0-beta' },
    settings: { maxRooms: 10, maintenance: false },
    publicStatus: { maintenance: false, maxRooms: 10, activeRooms: 1, canCreateRoom: true },
    users: { total: 1, active: 1, disabled: 0 },
    rooms: {
      active: 1,
      total: 1,
      list: [
        {
          code: 'ELM-ABC',
          mode: 'royale',
          status: 'IN_PROGRESS',
          maxPlayers: 3,
          createdAt: Date.now() - 60_000,
          lastActivity: Date.now(),
          players: [
            { id: 'P1', name: 'Ana', connected: true, ready: true, userId: 'a'.repeat(64) },
            { id: 'P2', name: 'Luis', connected: false, ready: true, userId: null },
          ],
          game: { phase: 'PLAY', turnNumber: 4, activePlayer: 'P1', winner: null },
        },
      ],
    },
    ...overrides,
  };
}

function createStub(session: 'authenticated' | 'unauthenticated' | 'disabled' = 'authenticated') {
  return {
    session: signal(session),
    username: signal(session === 'authenticated' ? 'root' : null),
    status: signal<AdminStatus | null>(session === 'authenticated' ? makeStatus() : null),
    users: signal<AdminUser[]>(session === 'authenticated' ? [makeUser()] : []),
    loading: signal(false),
    checkSession: vi.fn(async () => undefined),
    login: vi.fn(async () => ({ ok: true })),
    logout: vi.fn(async () => undefined),
    refreshAll: vi.fn(async () => undefined),
    refreshStatus: vi.fn(async () => undefined),
    refreshUsers: vi.fn(async () => undefined),
    createUser: vi.fn(async () => ({ ok: true })),
    updateUser: vi.fn(async () => ({ ok: true })),
    deleteUser: vi.fn(async () => ({ ok: true })),
    updateSettings: vi.fn(async () => ({ ok: true })),
  };
}

function setup(stub = createStub()) {
  TestBed.configureTestingModule({
    imports: [AdminComponent],
    providers: [provideRouter([]), { provide: AdminService, useValue: stub }],
  });
  const fixture = TestBed.createComponent(AdminComponent);
  fixture.detectChanges();
  return { fixture, stub };
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function buttonByText(root: HTMLElement, text: string): HTMLButtonElement {
  const button = [...root.querySelectorAll('button')].find((entry) =>
    (entry.textContent ?? '').toLowerCase().includes(text.toLowerCase()),
  );
  if (!button) throw new Error(`Botón no encontrado: ${text}`);
  return button as HTMLButtonElement;
}

describe('AdminComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  it('muestra métricas, salas activas y usuarios con avatar y progreso', async () => {
    const { fixture, stub } = setup();
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(stub.refreshAll).toHaveBeenCalled();
    expect(el.textContent).toContain('Administración');
    expect(el.textContent).toContain('ELM-ABC');
    expect(el.textContent).toContain('Turno 4');
    expect(el.textContent).toContain('Ana');
    expect(el.textContent).toContain('2/10 fases');
    expect(el.textContent).toContain('Tierra');
    expect(el.querySelector('app-player-avatar')).toBeTruthy();
    expect(el.textContent).toContain('root');
  });

  it('abre el alta manual y crea el usuario', async () => {
    const { fixture, stub } = setup();
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    buttonByText(el, 'Nuevo usuario').click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Crear usuario manualmente');

    const dialog = el.querySelector('.fixed.inset-0.z-50') as HTMLElement;
    const inputs = dialog.querySelectorAll('input');
    inputs[0]!.value = 'Nuevo';
    inputs[0]!.dispatchEvent(new Event('input'));
    inputs[1]!.value = 'clave123';
    inputs[1]!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    buttonByText(dialog, 'Crear usuario').click();
    await flush();
    fixture.detectChanges();

    expect(stub.createUser).toHaveBeenCalledWith('Nuevo', 'clave123');
    expect(el.textContent).not.toContain('Crear usuario manualmente');
  });

  it('guarda los ajustes de aforo y mantenimiento', async () => {
    const { fixture, stub } = setup();
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const numberInput = el.querySelector('input[type="number"]') as HTMLInputElement;
    numberInput.value = '5';
    numberInput.dispatchEvent(new Event('input'));
    const toggle = el.querySelector('button[role="switch"]') as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();

    buttonByText(el, 'Guardar ajustes').click();
    await flush();
    fixture.detectChanges();

    expect(stub.updateSettings).toHaveBeenCalledWith({ maxRooms: 5, maintenance: true });
    expect(el.textContent).toContain('Ajustes guardados');
  });

  it('muestra el formulario de acceso cuando no hay sesión', async () => {
    const { fixture, stub } = setup(createStub('unauthenticated'));
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Acceso de administrador');
    const inputs = el.querySelectorAll<HTMLInputElement>('form input');
    inputs[0]!.value = 'root';
    inputs[0]!.dispatchEvent(new Event('input'));
    inputs[1]!.value = 'secreto';
    inputs[1]!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    buttonByText(el, 'Entrar').click();
    await flush();

    expect(stub.login).toHaveBeenCalledWith('root', 'secreto');
  });

  it('informa cuando el panel no está configurado', async () => {
    const { fixture } = setup(createStub('disabled'));
    await flush();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Panel no configurado');
  });
});

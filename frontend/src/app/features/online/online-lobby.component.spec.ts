import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ServerStatus } from '@shared/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { OnlineGameService } from '../../core/online-game.service';
import { OnlineLobbyComponent } from './online-lobby.component';

async function flush(): Promise<void> {
  await Promise.resolve();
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

describe('OnlineLobbyComponent: estado del servidor', () => {
  let game: OnlineGameService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OnlineLobbyComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            user: signal(null),
            loading: signal(false),
            isLoggedIn: signal(false),
            logout: vi.fn(),
            restore: vi.fn(),
            login: vi.fn(),
            register: vi.fn(),
            updateAvatar: vi.fn(),
          },
        },
      ],
    });
    game = TestBed.inject(OnlineGameService);
    vi.spyOn(game, 'connect').mockImplementation(() => undefined);
    vi.spyOn(game, 'refreshServerStatus').mockResolvedValue(undefined);
    vi.spyOn(game, 'restoreSession').mockResolvedValue(false);
    vi.spyOn(game, 'leave').mockImplementation(() => undefined);
    game.room.set(null);
    game.view.set(null);
    game.serverStatus.set(null);
    game.error.set(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(I18nService).setLocale('es');
  });

  async function createLobby(status: ServerStatus | null) {
    const fixture = TestBed.createComponent(OnlineLobbyComponent);
    fixture.detectChanges();
    await flush();
    game.serverStatus.set(status);
    fixture.detectChanges();
    return fixture;
  }

  it('informa del modo mantenimiento y bloquea crear y unirse', async () => {
    const fixture = await createLobby({
      maintenance: true,
      maxRooms: 5,
      activeRooms: 1,
      canCreateRoom: false,
    });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Servidor en mantenimiento');
    expect(el.textContent).toContain('Las partidas en curso continúan');
    expect(buttonByText(el, 'Crear sala').disabled).toBe(true);
    const joinInput = el.querySelector('input[placeholder="ELM-49K"]') as HTMLInputElement;
    expect(joinInput.disabled).toBe(true);
    expect(el.textContent).toContain('Salas activas: 1/5');
  });

  it('informa de salas completas, bloquea crear pero permite unirse por código', async () => {
    const fixture = await createLobby({
      maintenance: false,
      maxRooms: 2,
      activeRooms: 2,
      canCreateRoom: false,
    });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Salas ocupadas');
    expect(el.textContent).toContain('2 de 2 salas');
    expect(buttonByText(el, 'Crear sala').disabled).toBe(true);
    const joinInput = el.querySelector('input[placeholder="ELM-49K"]') as HTMLInputElement;
    expect(joinInput.disabled).toBe(false);
    expect(el.textContent).toContain('Salas activas: 2/2');
  });

  it('no muestra avisos cuando hay salas disponibles', async () => {
    const fixture = await createLobby({
      maintenance: false,
      maxRooms: 5,
      activeRooms: 1,
      canCreateRoom: true,
    });
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).not.toContain('Servidor en mantenimiento');
    expect(el.textContent).not.toContain('Salas ocupadas');
    expect(buttonByText(el, 'Crear sala').disabled).toBe(false);
    expect(el.textContent).toContain('Salas activas: 1/5');
  });
});

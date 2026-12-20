import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PLAYER_DEFEAT_MS } from '@shared/index';
import { MODIFIER_ANNOUNCEMENT_MS } from './modifier-fx';
import { LocalGameService } from './local-game.service';

function createService(): LocalGameService {
  return TestBed.runInInjectionContext(() => new LocalGameService());
}

describe('LocalGameService: partidas locales de 3 jugadores', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('crea una partida DEV de 3 jugadores y prepara P1, P2 y P3 en orden', () => {
    const service = createService();
    service.startDevGame('Ana', 3);
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(service.state()?.players.P1.name).toBe('Ana');
    expect(service.state()?.players.P2.name).toBe('Jugador 2');
    expect(service.state()?.players.P3.name).toBe('Jugador 3');

    service.prepare('P1', []);
    expect(service.state()?.phase).toBe('PREPARE');
    expect(service.state()?.players.P2.ready).toBe(false);

    service.prepare('P2', []);
    expect(service.state()?.phase).toBe('PREPARE');
    expect(service.state()?.players.P3.ready).toBe(false);

    service.prepare('P3', []);
    expect(service.state()?.phase).not.toBe('PREPARE');
    expect(service.state()?.players.P3.ready).toBe(true);
    service.reset();
  });

  it('en BOT de 3 jugadores prepara automáticamente a los dos robots', () => {
    const service = createService();
    service.startBotGame('easy', undefined, 3);
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(service.state()?.players.P1.name).toBe('Jugador 1');
    expect(service.state()?.players.P2.name).toBe('Bot Sistema');
    expect(service.state()?.players.P3.name).toBe('Bot Sistema 2');

    service.prepare('P1', []);
    vi.advanceTimersByTime(5000);

    expect(service.state()?.players.P2.ready).toBe(true);
    expect(service.state()?.players.P3.ready).toBe(true);
    expect(service.state()?.phase).not.toBe('PREPARE');
    service.reset();
  });

  it('por defecto arranca con 2 jugadores', () => {
    const service = createService();
    service.startDevGame('Ana');
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2']);
    service.reset();

    service.startBotGame('normal');
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2']);
    service.reset();
  });

  it('anuncia el modificador después de la cinemática de derrota y lo muestra una vez', () => {
    const service = createService();
    service.startDevGame('Ana', 3);
    const state = service.state()!;
    service.state.set({
      ...state,
      phase: 'PLAY',
      activePlayer: 'P1',
      initiativeWinner: 'P1',
      turnNumber: 1,
    });

    service.debugLose('P2');
    expect(service.resultFx()?.kind).toBe('defeat');
    expect(service.modifierAnnouncement()).toBeNull();

    // Primero termina la cinemática de derrota; el anuncio espera su turno.
    vi.advanceTimersByTime(PLAYER_DEFEAT_MS + 800);
    expect(service.resultFx()).toBeNull();
    const activeModifier = service.state()?.modifier;
    expect(activeModifier).not.toBeNull();
    expect(service.modifierAnnouncement()).toBe(activeModifier);

    vi.advanceTimersByTime(MODIFIER_ANNOUNCEMENT_MS);
    expect(service.modifierAnnouncement()).toBeNull();
    expect(service.state()?.modifier).toBe(activeModifier);
    service.reset();
  });

  it('conserva la cantidad de jugadores al reiniciar', () => {
    const service = createService();
    service.startDevGame('Ana', 3);
    service.restartGame();
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(service.state()?.players.P1.name).toBe('Ana');
    service.reset();

    service.startBotGame('hard', undefined, 3);
    service.restartGame();
    expect(service.state()?.playerOrder).toEqual(['P1', 'P2', 'P3']);
    expect(service.state()?.players.P3.name).toBe('Bot Sistema 2');
    service.reset();
  });
});

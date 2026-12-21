import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioService, MUSIC_DUCK_VOLUME, MUSIC_TRACK_VOLUME } from './audio.service';

const STORAGE_KEY = 'elemental.audio.settings';

function createService(): AudioService {
  TestBed.resetTestingModule();
  return TestBed.inject(AudioService);
}

describe('AudioService', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.removeItem(STORAGE_KEY);
    TestBed.resetTestingModule();
  });

  it('uses enabled defaults when there is no stored configuration', () => {
    const service = createService();
    expect(service.settings()).toEqual({ sfx: true, music: true });
  });

  it('falls back to defaults when stored JSON is invalid', () => {
    localStorage.setItem(STORAGE_KEY, '{invalid');
    const service = createService();
    expect(service.settings()).toEqual({ sfx: true, music: true });
  });

  it('persists sfx and music toggles independently', () => {
    const service = createService();
    service.setSfx(false);
    expect(service.settings()).toEqual({ sfx: false, music: true });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      sfx: false,
      music: true,
    });

    service.setMusic(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      sfx: false,
      music: false,
    });

    const reloaded = createService();
    expect(reloaded.settings()).toEqual({ sfx: false, music: false });
  });

  it('opens and closes the settings menu with feedback', () => {
    const service = createService();
    expect(service.settingsOpen()).toBe(false);
    service.openSettings();
    expect(service.settingsOpen()).toBe(true);
    service.closeSettings();
    expect(service.settingsOpen()).toBe(false);
  });

  it('reproduce y cambia entre las pistas de menú y juego', () => {
    const service = createService();
    service.playMusic('menu');
    expect(service.musicTrack()).toBe('menu');
    service.playMusic('game');
    expect(service.musicTrack()).toBe('game');
    service.stopMusic();
    expect(service.musicTrack()).toBeNull();
  });

  it('respeta el ajuste de música y reanuda la pista al activarlo', () => {
    const playSpy = vi.mocked(HTMLMediaElement.prototype.play);
    playSpy.mockClear();
    const service = createService();
    service.setMusic(false);
    service.playMusic('menu');
    expect(service.musicTrack()).toBe('menu');
    expect(playSpy).not.toHaveBeenCalled();

    service.setMusic(true);
    expect(playSpy).toHaveBeenCalled();
  });

  it('suspende y reanuda la música mientras se reproduce un vídeo', () => {
    const playSpy = vi.mocked(HTMLMediaElement.prototype.play);
    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    const service = createService();
    service.playMusic('menu');
    playSpy.mockClear();

    service.suspendMusic();
    expect(pauseSpy).toHaveBeenCalled();
    expect(playSpy).not.toHaveBeenCalled();

    service.resumeMusic();
    expect(playSpy).toHaveBeenCalled();
  });

  it('permite cambiar entre la pista tranquila y la de sudden death', () => {
    const service = createService();
    service.playMusic('game-calm');
    expect(service.musicTrack()).toBe('game-calm');
    service.playMusic('game-stress');
    expect(service.musicTrack()).toBe('game-stress');
    const tracks = (service as unknown as { tracks: Map<string, HTMLAudioElement> }).tracks;
    expect(tracks.get('game-stress')?.src).toContain('assets/audios/juego-stress.mp3');
  });

  it('usa un volumen bajo y homogéneo para todas las pistas', () => {
    expect(MUSIC_TRACK_VOLUME.menu).toBe(MUSIC_TRACK_VOLUME['game-stress']);
    expect(MUSIC_TRACK_VOLUME.menu).toBe(MUSIC_TRACK_VOLUME.game);
    expect(MUSIC_TRACK_VOLUME.menu).toBe(MUSIC_TRACK_VOLUME['game-calm']);
    expect(MUSIC_TRACK_VOLUME.menu).toBeGreaterThan(0);
    expect(MUSIC_TRACK_VOLUME.menu).toBeLessThan(0.3);
  });

  it('does not throw when playing effects without an AudioContext', () => {
    const service = createService();
    expect(() => service.playSfx('ui-click')).not.toThrow();
    expect(() => service.playSfx('fusion')).not.toThrow();
    service.setSfx(false);
    expect(() => service.playSfx('victory')).not.toThrow();
  });

  it('no lanza errores con los nuevos cues de ataque, inicio, derrota y victoria', () => {
    const service = createService();
    for (const element of [
      'fuego',
      'agua',
      'tierra',
      'rayo',
      'viento',
      'hielo',
      'luz',
      'oscuridad',
      'gravedad',
      'arcoiris',
    ] as const) {
      expect(() => service.playAttack(element)).not.toThrow();
      expect(() => service.playCardImpact(element, true)).not.toThrow();
    }
    expect(() => service.playBattleStart(2_600)).not.toThrow();
    expect(() => service.playDefeatCinematic()).not.toThrow();
    expect(() => service.stopDefeatTheme(120)).not.toThrow();
    expect(() => service.playVictoryCinematic()).not.toThrow();
  });

  it('inicia una pista con fade in progresivo', () => {
    vi.useFakeTimers();
    const service = createService();
    service.playMusic('game-calm', { fadeInMs: 400 });
    const tracks = (service as unknown as { tracks: Map<string, HTMLAudioElement> }).tracks;
    const element = tracks.get('game-calm')!;
    expect(element.volume).toBe(0);
    vi.advanceTimersByTime(200);
    expect(element.volume).toBeGreaterThan(0);
    expect(element.volume).toBeLessThan(MUSIC_TRACK_VOLUME['game-calm']);
    vi.advanceTimersByTime(220);
    expect(element.volume).toBeCloseTo(MUSIC_TRACK_VOLUME['game-calm'], 3);
  });

  it('atenúa la música sin pausarla ni reiniciarla y luego la restaura', () => {
    vi.useFakeTimers();
    const playSpy = vi.mocked(HTMLMediaElement.prototype.play);
    const pauseSpy = vi.mocked(HTMLMediaElement.prototype.pause);
    const service = createService();
    service.playMusic('game-calm');
    const tracks = (service as unknown as { tracks: Map<string, HTMLAudioElement> }).tracks;
    const element = tracks.get('game-calm')!;
    Object.defineProperty(element, 'paused', { configurable: true, value: false });
    element.volume = MUSIC_TRACK_VOLUME['game-calm'];
    playSpy.mockClear();
    pauseSpy.mockClear();

    service.duckMusic(300);
    expect(service.musicTrack()).toBe('game-calm');
    vi.advanceTimersByTime(320);
    expect(element.volume).toBeCloseTo(MUSIC_DUCK_VOLUME, 3);
    expect(pauseSpy).not.toHaveBeenCalled();
    expect(playSpy).not.toHaveBeenCalled();

    service.restoreMusic(500);
    vi.advanceTimersByTime(520);
    expect(element.volume).toBeCloseTo(MUSIC_TRACK_VOLUME['game-calm'], 3);
    expect(pauseSpy).not.toHaveBeenCalled();
    expect(playSpy).not.toHaveBeenCalled();
  });

  it('atenúa la pista actual y luego entra la nueva con volumen progresivo', () => {
    vi.useFakeTimers();
    const service = createService();
    service.playMusic('game-calm');
    const tracks = (service as unknown as { tracks: Map<string, HTMLAudioElement> }).tracks;
    const calm = tracks.get('game-calm')!;
    Object.defineProperty(calm, 'paused', { configurable: true, value: false });
    calm.volume = MUSIC_TRACK_VOLUME['game-calm'];

    service.transitionMusic('game-stress', { fadeOutMs: 400, fadeInMs: 600 });
    expect(service.musicTrack()).toBe('game-stress');
    vi.advanceTimersByTime(200);
    expect(calm.volume).toBeLessThan(MUSIC_TRACK_VOLUME['game-calm']);
    expect(tracks.has('game-stress')).toBe(false);

    vi.advanceTimersByTime(220);
    const sudden = tracks.get('game-stress')!;
    expect(sudden).toBeTruthy();
    expect(sudden.volume).toBeLessThan(MUSIC_TRACK_VOLUME['game-stress']);
    vi.advanceTimersByTime(300);
    expect(sudden.volume).toBeGreaterThan(0);
    expect(sudden.volume).toBeLessThan(MUSIC_TRACK_VOLUME['game-stress']);
    vi.advanceTimersByTime(320);
    expect(sudden.volume).toBeCloseTo(MUSIC_TRACK_VOLUME['game-stress'], 3);
  });
});

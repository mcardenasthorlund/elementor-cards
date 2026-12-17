import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioService, MUSIC_TRACK_VOLUME } from './audio.service';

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
    service.playMusic('game');
    expect(service.musicTrack()).toBe('game');
  });

  it('usa un volumen bajo y homogéneo para todas las pistas', () => {
    expect(MUSIC_TRACK_VOLUME.menu).toBe(MUSIC_TRACK_VOLUME.game);
    expect(MUSIC_TRACK_VOLUME.menu).toBe(MUSIC_TRACK_VOLUME['game-calm']);
    expect(MUSIC_TRACK_VOLUME.menu).toBeGreaterThan(0);
    expect(MUSIC_TRACK_VOLUME.menu).toBeLessThan(0.3);
  });

  it('does not throw when playing effects without an AudioContext', () => {
    const service = createService();
    expect(() => service.playSfx('ui-click')).not.toThrow();
    service.setSfx(false);
    expect(() => service.playSfx('victory')).not.toThrow();
  });
});

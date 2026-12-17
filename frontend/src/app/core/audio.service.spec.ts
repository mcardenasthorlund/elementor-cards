import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AudioService } from './audio.service';

const STORAGE_KEY = 'elemental.audio.settings';

function createService(): AudioService {
  TestBed.resetTestingModule();
  return TestBed.inject(AudioService);
}

describe('AudioService', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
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

  it('keeps the music bus ready for future tracks', () => {
    const service = createService();
    service.playMusic('main-theme');
    expect(service.musicTrack()).toBe('main-theme');
    service.stopMusic();
    expect(service.musicTrack()).toBeNull();
  });

  it('does not throw when playing effects without an AudioContext', () => {
    const service = createService();
    expect(() => service.playSfx('ui-click')).not.toThrow();
    service.setSfx(false);
    expect(() => service.playSfx('victory')).not.toThrow();
  });
});

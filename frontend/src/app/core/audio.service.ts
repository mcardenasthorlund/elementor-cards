import { Injectable, computed, signal } from '@angular/core';
import type { Element } from '@shared/models/card.model';

export type SfxId =
  | 'ui-click'
  | 'ui-open'
  | 'ui-close'
  | 'ui-confirm'
  | 'ui-cancel'
  | 'ui-error'
  | 'ui-toggle'
  | 'ui-copy'
  | 'mode-transition'
  | 'lobby-create'
  | 'lobby-start'
  | 'lobby-leave'
  | 'card-select'
  | 'card-draw'
  | 'ready'
  | 'dice-roll'
  | 'dice-land'
  | 'attack'
  | 'hit'
  | 'hit-heavy'
  | 'counter'
  | 'heal'
  | 'freeze'
  | 'ability'
  | 'fusion'
  | 'curse'
  | 'death'
  | 'turn'
  | 'swap-penalty'
  | 'timer-tick'
  | 'sudden-death'
  | 'timeout'
  | 'victory'
  | 'defeat'
  | 'draw'
  | 'elimination'
  | 'sticker';

export interface AudioSettings {
  sfx: boolean;
  music: boolean;
}

export type MusicTrackId =
  | 'menu'
  | 'game-calm'
  | 'game-stress'
  | 'game'
  | 'story-intro';

export interface PlayMusicOptions {
  fadeInMs?: number;
}

export interface TransitionMusicOptions {
  fadeOutMs?: number;
  fadeInMs?: number;
}

/** Nivel bajo y homogéneo para todas las pistas, por debajo de los efectos. */
export const MUSIC_TRACK_VOLUME: Record<MusicTrackId, number> = {
  menu: 0.18,
  'game-calm': 0.18,
  'game-stress': 0.18,
  game: 0.18,
  'story-intro': 0.055,
};

/** Volumen de fondo mientras suena una cinemática encima de la música. */
export const MUSIC_DUCK_VOLUME = 0.04;

const MUSIC_TRACK_SOURCES: Record<MusicTrackId, string> = {
  menu: 'assets/audios/menu.mp3',
  'game-calm': 'assets/audios/juego-tranquilo.mp3',
  'game-stress': 'assets/audios/juego-stress.mp3',
  game: 'assets/audios/juego.mp3',
  'story-intro': 'assets/audios/juego.mp3',
};

const STORAGE_KEY = 'elemental.audio.settings';
const DEFAULT_SETTINGS: AudioSettings = { sfx: true, music: true };

function readSettings(): AudioSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings> | null;
    return {
      sfx: typeof parsed?.sfx === 'boolean' ? parsed.sfx : DEFAULT_SETTINGS.sfx,
      music: typeof parsed?.music === 'boolean' ? parsed.music : DEFAULT_SETTINGS.music,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  attack?: number;
}

interface NoiseOptions {
  duration: number;
  volume?: number;
  delay?: number;
  filter?: BiquadFilterType;
  freq?: number;
  endFreq?: number;
  q?: number;
}

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly settingsState = signal<AudioSettings>(readSettings());

  readonly settings = this.settingsState.asReadonly();
  readonly sfxEnabled = computed(() => this.settingsState().sfx);
  readonly musicEnabled = computed(() => this.settingsState().music);
  readonly settingsOpen = signal(false);
  readonly musicTrack = signal<MusicTrackId | null>(null);

  private context: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private readonly lastPlayed = new Map<SfxId, number>();
  private readonly tracks = new Map<MusicTrackId, HTMLAudioElement>();
  private readonly fadeTimers = new Map<MusicTrackId, ReturnType<typeof setInterval>>();
  private desiredTrack: MusicTrackId | null = null;
  private activeTrack: MusicTrackId | null = null;
  private suspendedForVideo = false;
  private defeatGain: GainNode | null = null;
  private defeatNodes: AudioScheduledSourceNode[] = [];

  constructor() {
    if (typeof document === 'undefined') return;
    const unlock = (): void => this.unlockAudio();
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    document.addEventListener('keydown', unlock, { capture: true, passive: true });
  }

  /** Debe llamarse dentro de un gesto del usuario para desbloquear audio y música. */
  unlockAudio(): void {
    this.unlock();
    this.startDesiredMusic();
  }

  openSettings(): void {
    this.playSfx('ui-click');
    this.settingsOpen.set(true);
  }

  closeSettings(): void {
    this.settingsOpen.set(false);
    this.playSfx('ui-close');
  }

  setSfx(enabled: boolean): void {
    if (this.settingsState().sfx === enabled) return;
    this.updateSettings({ sfx: enabled });
    if (enabled) {
      this.unlock();
      this.playSfx('ui-confirm');
    }
  }

  setMusic(enabled: boolean): void {
    if (this.settingsState().music === enabled) return;
    this.updateSettings({ music: enabled });
    this.syncGains();
    if (!enabled) {
      this.pauseAllMusic(false);
      return;
    }
    this.startDesiredMusic();
  }

  playSfx(id: SfxId): void {
    if (!this.settingsState().sfx) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    const now = Date.now();
    const previous = this.lastPlayed.get(id) ?? 0;
    const minGap = id === 'timer-tick' ? 120 : 35;
    if (now - previous < minGap) return;
    this.lastPlayed.set(id, now);

    switch (id) {
      case 'ui-click':
        this.tone(ctx, { freq: 560, endFreq: 720, duration: 0.055, type: 'triangle', volume: 0.09 });
        break;
      case 'ui-open':
        this.tone(ctx, { freq: 420, endFreq: 680, duration: 0.12, type: 'sine', volume: 0.11 });
        break;
      case 'ui-close':
        this.tone(ctx, { freq: 620, endFreq: 340, duration: 0.11, type: 'sine', volume: 0.09 });
        break;
      case 'ui-confirm':
        this.tone(ctx, { freq: 660, duration: 0.09, type: 'triangle', volume: 0.11 });
        this.tone(ctx, { freq: 880, duration: 0.12, type: 'triangle', volume: 0.1, delay: 0.07 });
        break;
      case 'ui-cancel':
        this.tone(ctx, { freq: 460, endFreq: 280, duration: 0.13, type: 'triangle', volume: 0.09 });
        break;
      case 'ui-error':
        this.tone(ctx, { freq: 190, endFreq: 130, duration: 0.18, type: 'sawtooth', volume: 0.08 });
        break;
      case 'ui-toggle':
        this.tone(ctx, { freq: 480, endFreq: 620, duration: 0.07, type: 'square', volume: 0.06 });
        break;
      case 'ui-copy':
        this.tone(ctx, { freq: 880, duration: 0.06, type: 'sine', volume: 0.09 });
        this.tone(ctx, { freq: 1100, duration: 0.08, type: 'sine', volume: 0.08, delay: 0.055 });
        break;
      case 'mode-transition':
        this.noise(ctx, { duration: 0.28, volume: 0.09, filter: 'bandpass', freq: 500, endFreq: 1800, q: 0.8 });
        this.tone(ctx, { freq: 180, endFreq: 420, duration: 0.26, type: 'sine', volume: 0.11 });
        break;
      case 'lobby-create':
        this.tone(ctx, { freq: 520, duration: 0.1, type: 'triangle', volume: 0.1 });
        this.tone(ctx, { freq: 780, duration: 0.14, type: 'triangle', volume: 0.1, delay: 0.09 });
        break;
      case 'lobby-start':
        this.tone(ctx, { freq: 392, duration: 0.16, type: 'sawtooth', volume: 0.07 });
        this.tone(ctx, { freq: 523, duration: 0.16, type: 'sawtooth', volume: 0.07, delay: 0.12 });
        this.tone(ctx, { freq: 784, duration: 0.28, type: 'triangle', volume: 0.11, delay: 0.24 });
        break;
      case 'lobby-leave':
        this.tone(ctx, { freq: 540, endFreq: 260, duration: 0.18, type: 'sine', volume: 0.09 });
        break;
      case 'card-select':
        this.tone(ctx, { freq: 740, endFreq: 920, duration: 0.055, type: 'triangle', volume: 0.085 });
        break;
      case 'card-draw':
        this.noise(ctx, { duration: 0.14, volume: 0.08, filter: 'highpass', freq: 650, endFreq: 1800 });
        break;
      case 'ready':
        this.tone(ctx, { freq: 587, duration: 0.1, type: 'triangle', volume: 0.1 });
        this.tone(ctx, { freq: 784, duration: 0.16, type: 'triangle', volume: 0.1, delay: 0.09 });
        break;
      case 'dice-roll':
        this.noise(ctx, { duration: 0.32, volume: 0.12, filter: 'bandpass', freq: 900, endFreq: 1500, q: 1.4 });
        this.tone(ctx, { freq: 300, endFreq: 480, duration: 0.3, type: 'square', volume: 0.035 });
        break;
      case 'dice-land':
        this.noise(ctx, { duration: 0.12, volume: 0.16, filter: 'lowpass', freq: 560 });
        this.tone(ctx, { freq: 170, endFreq: 95, duration: 0.11, type: 'triangle', volume: 0.12 });
        break;
      case 'attack':
        this.noise(ctx, { duration: 0.19, volume: 0.12, filter: 'bandpass', freq: 450, endFreq: 2200, q: 1.2 });
        this.tone(ctx, { freq: 240, endFreq: 520, duration: 0.16, type: 'sawtooth', volume: 0.055 });
        break;
      case 'hit':
        this.noise(ctx, { duration: 0.13, volume: 0.2, filter: 'lowpass', freq: 1500, endFreq: 380 });
        this.tone(ctx, { freq: 150, endFreq: 72, duration: 0.16, type: 'triangle', volume: 0.16 });
        break;
      case 'hit-heavy':
        this.noise(ctx, { duration: 0.24, volume: 0.25, filter: 'lowpass', freq: 1100, endFreq: 220 });
        this.tone(ctx, { freq: 120, endFreq: 48, duration: 0.28, type: 'sawtooth', volume: 0.13 });
        break;
      case 'counter':
        this.tone(ctx, { freq: 980, endFreq: 420, duration: 0.13, type: 'square', volume: 0.06 });
        this.noise(ctx, { duration: 0.18, volume: 0.16, filter: 'bandpass', freq: 2600, endFreq: 900, q: 2 });
        break;
      case 'heal':
        this.tone(ctx, { freq: 523, duration: 0.14, type: 'sine', volume: 0.11 });
        this.tone(ctx, { freq: 659, duration: 0.14, type: 'sine', volume: 0.1, delay: 0.09 });
        this.tone(ctx, { freq: 784, duration: 0.22, type: 'sine', volume: 0.1, delay: 0.18 });
        break;
      case 'freeze':
        this.noise(ctx, { duration: 0.3, volume: 0.11, filter: 'highpass', freq: 1800, endFreq: 3600 });
        this.tone(ctx, { freq: 1500, endFreq: 1050, duration: 0.28, type: 'sine', volume: 0.05 });
        break;
      case 'ability':
        this.tone(ctx, { freq: 600, endFreq: 1050, duration: 0.18, type: 'triangle', volume: 0.09 });
        this.tone(ctx, { freq: 900, endFreq: 1400, duration: 0.22, type: 'sine', volume: 0.07, delay: 0.07 });
        break;
      case 'fusion':
        this.playFusionCue(ctx);
        break;
      case 'curse':
        this.tone(ctx, { freq: 160, endFreq: 55, duration: 0.65, type: 'sawtooth', volume: 0.09 });
        this.noise(ctx, { duration: 0.55, volume: 0.09, filter: 'lowpass', freq: 420, endFreq: 130 });
        break;
      case 'death':
        this.noise(ctx, { duration: 0.35, volume: 0.18, filter: 'bandpass', freq: 900, endFreq: 180, q: 1.2 });
        this.tone(ctx, { freq: 260, endFreq: 60, duration: 0.42, type: 'sawtooth', volume: 0.1 });
        break;
      case 'turn':
        this.tone(ctx, { freq: 840, duration: 0.1, type: 'sine', volume: 0.08 });
        this.tone(ctx, { freq: 1046, duration: 0.16, type: 'sine', volume: 0.07, delay: 0.08 });
        break;
      case 'swap-penalty':
        this.tone(ctx, { freq: 320, endFreq: 140, duration: 0.24, type: 'sawtooth', volume: 0.09 });
        break;
      case 'timer-tick':
        this.tone(ctx, { freq: 1000, duration: 0.04, type: 'square', volume: 0.055 });
        break;
      case 'sudden-death':
        this.tone(ctx, { freq: 220, endFreq: 220, duration: 0.22, type: 'sawtooth', volume: 0.08 });
        this.tone(ctx, { freq: 180, endFreq: 180, duration: 0.22, type: 'sawtooth', volume: 0.07, delay: 0.26 });
        break;
      case 'timeout':
        this.tone(ctx, { freq: 240, endFreq: 110, duration: 0.5, type: 'square', volume: 0.1 });
        break;
      case 'victory':
        this.playVictoryMelody(ctx, 0);
        break;
      case 'defeat':
        this.playDefeatCrumble(ctx, 0);
        break;
      case 'draw':
        this.tone(ctx, { freq: 440, duration: 0.22, type: 'triangle', volume: 0.09 });
        this.tone(ctx, { freq: 554, duration: 0.28, type: 'triangle', volume: 0.09, delay: 0.12 });
        break;
      case 'elimination':
        this.tone(ctx, { freq: 300, endFreq: 80, duration: 0.45, type: 'sawtooth', volume: 0.1 });
        this.noise(ctx, { duration: 0.3, volume: 0.13, filter: 'lowpass', freq: 700, endFreq: 180 });
        break;
      case 'sticker':
        this.tone(ctx, { freq: 520, endFreq: 920, duration: 0.12, type: 'sine', volume: 0.1 });
        this.tone(ctx, { freq: 760, duration: 0.1, type: 'triangle', volume: 0.07, delay: 0.1 });
        break;
    }
  }

  /** Ataque elemental: el timbre cambia según la carta atacante. */
  playAttack(element: Element | null | undefined): void {
    const ctx = this.sfxContext();
    if (!ctx) return;
    switch (element) {
      case 'fuego':
        this.noise(ctx, { duration: 0.34, volume: 0.14, filter: 'bandpass', freq: 320, endFreq: 2400, q: 0.8 });
        this.noise(ctx, { duration: 0.2, volume: 0.09, filter: 'highpass', freq: 1700, endFreq: 3400, delay: 0.08 });
        this.tone(ctx, { freq: 150, endFreq: 68, duration: 0.28, type: 'sawtooth', volume: 0.055 });
        break;
      case 'agua':
        this.noise(ctx, { duration: 0.4, volume: 0.13, filter: 'bandpass', freq: 560, endFreq: 1900, q: 1.2 });
        this.noise(ctx, { duration: 0.28, volume: 0.08, filter: 'highpass', freq: 850, endFreq: 2600, delay: 0.13 });
        this.tone(ctx, { freq: 230, endFreq: 115, duration: 0.32, type: 'sine', volume: 0.065 });
        break;
      case 'tierra':
        this.noise(ctx, { duration: 0.24, volume: 0.21, filter: 'lowpass', freq: 440, endFreq: 140 });
        this.noise(ctx, { duration: 0.15, volume: 0.13, filter: 'bandpass', freq: 280, endFreq: 130, q: 1.4, delay: 0.04 });
        this.tone(ctx, { freq: 100, endFreq: 40, duration: 0.34, type: 'square', volume: 0.12 });
        break;
      case 'rayo':
        this.noise(ctx, { duration: 0.12, volume: 0.19, filter: 'highpass', freq: 2300, endFreq: 4400 });
        this.noise(ctx, { duration: 0.2, volume: 0.12, filter: 'bandpass', freq: 3400, endFreq: 900, q: 2.4, delay: 0.035 });
        this.tone(ctx, { freq: 1280, endFreq: 230, duration: 0.11, type: 'square', volume: 0.075 });
        break;
      case 'viento':
        this.noise(ctx, { duration: 0.44, volume: 0.12, filter: 'bandpass', freq: 1500, endFreq: 520, q: 1.6 });
        this.noise(ctx, { duration: 0.3, volume: 0.075, filter: 'bandpass', freq: 720, endFreq: 1600, q: 1.3, delay: 0.09 });
        this.tone(ctx, { freq: 420, endFreq: 260, duration: 0.36, type: 'sine', volume: 0.03 });
        break;
      case 'hielo':
        this.tone(ctx, { freq: 1320, endFreq: 1760, duration: 0.2, type: 'sine', volume: 0.075 });
        this.tone(ctx, { freq: 1760, duration: 0.25, type: 'triangle', volume: 0.06, delay: 0.055 });
        this.noise(ctx, { duration: 0.23, volume: 0.085, filter: 'highpass', freq: 2500, endFreq: 4300, delay: 0.02 });
        break;
      case 'luz':
        [523, 659, 784, 1046].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: index === 3 ? 0.24 : 0.12, type: 'triangle', volume: 0.065, delay: index * 0.045 });
        });
        this.noise(ctx, { duration: 0.22, volume: 0.06, filter: 'highpass', freq: 3200, endFreq: 5200 });
        break;
      case 'oscuridad':
        this.tone(ctx, { freq: 145, endFreq: 52, duration: 0.38, type: 'sawtooth', volume: 0.1 });
        this.noise(ctx, { duration: 0.32, volume: 0.1, filter: 'lowpass', freq: 380, endFreq: 110 });
        break;
      case 'gravedad':
        this.tone(ctx, { freq: 170, endFreq: 42, duration: 0.4, type: 'sine', volume: 0.13 });
        this.tone(ctx, { freq: 85, endFreq: 36, duration: 0.36, type: 'square', volume: 0.045, delay: 0.03 });
        this.noise(ctx, { duration: 0.3, volume: 0.07, filter: 'bandpass', freq: 260, endFreq: 150, q: 1.8 });
        break;
      default:
        [784, 988, 1175, 1568].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: 0.14, type: 'sine', volume: 0.06, delay: index * 0.05 });
        });
        this.noise(ctx, { duration: 0.24, volume: 0.075, filter: 'highpass', freq: 2800, endFreq: 5200 });
        break;
    }
  }

  /** Impacto elemental (más grave en golpes fuertes). */
  playCardImpact(element: Element | null | undefined, heavy = false): void {
    const ctx = this.sfxContext();
    if (!ctx) return;
    const scale = heavy ? 1.25 : 0.95;
    const slower = heavy ? 1.15 : 1;
    switch (element) {
      case 'fuego':
        this.noise(ctx, { duration: 0.2 * slower, volume: 0.17 * scale, filter: 'bandpass', freq: 950, endFreq: 300, q: 0.9 });
        this.noise(ctx, { duration: 0.16, volume: 0.09 * scale, filter: 'highpass', freq: 1900, endFreq: 3600, delay: 0.05 });
        this.tone(ctx, { freq: 125, endFreq: 58, duration: 0.22 * slower, type: 'sawtooth', volume: 0.07 * scale });
        break;
      case 'agua':
        this.noise(ctx, { duration: 0.26 * slower, volume: 0.15 * scale, filter: 'bandpass', freq: 1100, endFreq: 420, q: 1.3 });
        this.noise(ctx, { duration: 0.2, volume: 0.08 * scale, filter: 'lowpass', freq: 600, endFreq: 220, delay: 0.04 });
        this.tone(ctx, { freq: 190, endFreq: 92, duration: 0.2, type: 'sine', volume: 0.06 * scale });
        break;
      case 'tierra':
        this.noise(ctx, { duration: 0.22 * slower, volume: 0.23 * scale, filter: 'lowpass', freq: 360, endFreq: 120 });
        this.noise(ctx, { duration: 0.12, volume: 0.11 * scale, filter: 'bandpass', freq: 240, endFreq: 120, q: 1.5, delay: 0.03 });
        this.tone(ctx, { freq: 92, endFreq: 38, duration: 0.26 * slower, type: 'triangle', volume: 0.16 * scale });
        break;
      case 'rayo':
        this.noise(ctx, { duration: 0.1, volume: 0.2 * scale, filter: 'highpass', freq: 2600, endFreq: 5000 });
        this.noise(ctx, { duration: 0.16, volume: 0.13 * scale, filter: 'bandpass', freq: 3600, endFreq: 1100, q: 2.6, delay: 0.025 });
        this.tone(ctx, { freq: 1450, endFreq: 300, duration: 0.09, type: 'square', volume: 0.07 * scale });
        break;
      case 'viento':
        this.noise(ctx, { duration: 0.26 * slower, volume: 0.14 * scale, filter: 'bandpass', freq: 1700, endFreq: 480, q: 1.7 });
        this.noise(ctx, { duration: 0.18, volume: 0.08 * scale, filter: 'lowpass', freq: 600, endFreq: 260, delay: 0.03 });
        break;
      case 'hielo':
        this.tone(ctx, { freq: 1480, endFreq: 980, duration: 0.18, type: 'sine', volume: 0.08 * scale });
        this.noise(ctx, { duration: 0.2, volume: 0.11 * scale, filter: 'highpass', freq: 2900, endFreq: 4800 });
        this.tone(ctx, { freq: 2200, duration: 0.16, type: 'triangle', volume: 0.045 * scale, delay: 0.04 });
        break;
      case 'luz':
        [659, 880, 1100, 1320].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: index === 3 ? 0.24 : 0.12, type: 'sine', volume: 0.06 * scale, delay: index * 0.04 });
        });
        this.noise(ctx, { duration: 0.18, volume: 0.08 * scale, filter: 'highpass', freq: 3500, endFreq: 5600 });
        break;
      case 'oscuridad':
        this.tone(ctx, { freq: 110, endFreq: 45, duration: 0.3 * slower, type: 'sawtooth', volume: 0.12 * scale });
        this.noise(ctx, { duration: 0.25, volume: 0.12 * scale, filter: 'lowpass', freq: 340, endFreq: 100 });
        break;
      case 'gravedad':
        this.tone(ctx, { freq: 135, endFreq: 36, duration: 0.3 * slower, type: 'sine', volume: 0.15 * scale });
        this.noise(ctx, { duration: 0.22, volume: 0.09 * scale, filter: 'bandpass', freq: 230, endFreq: 110, q: 1.9 });
        break;
      default:
        [988, 1318, 1568, 2093].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: 0.13, type: 'triangle', volume: 0.055 * scale, delay: index * 0.035 });
        });
        this.noise(ctx, { duration: 0.18, volume: 0.08 * scale, filter: 'highpass', freq: 3200, endFreq: 5400 });
        break;
    }
  }

  /** Trompetas de inicio de batalla con explosión sincronizada con el choque. */
  playBattleStart(durationMs: number): void {
    const ctx = this.sfxContext();
    if (!ctx) return;
    const collision = Math.max(0.25, (durationMs * 0.63) / 1000);
    const fanfare = [392, 523, 659, 784, 1046];
    const step = Math.min(0.16, Math.max(0.06, (collision - 0.25) / fanfare.length));
    fanfare.forEach((freq, index) => {
      const delay = index * step;
      this.tone(ctx, { freq, duration: index === fanfare.length - 1 ? 0.34 : 0.17, type: 'sawtooth', volume: 0.07, delay });
      this.tone(ctx, { freq: freq * 1.006, duration: index === fanfare.length - 1 ? 0.34 : 0.17, type: 'triangle', volume: 0.06, delay });
      this.tone(ctx, { freq: freq * 0.5, duration: 0.18, type: 'triangle', volume: 0.045, delay });
    });
    this.noise(ctx, {
      duration: Math.max(0.2, collision - 0.3),
      volume: 0.06,
      filter: 'bandpass',
      freq: 520,
      endFreq: 2600,
      q: 0.9,
      delay: Math.max(0, collision - 0.5),
    });
    this.noise(ctx, { duration: 0.7, volume: 0.3, filter: 'lowpass', freq: 1900, endFreq: 150, delay: collision });
    this.noise(ctx, { duration: 0.42, volume: 0.18, filter: 'bandpass', freq: 2700, endFreq: 600, q: 1.1, delay: collision + 0.02 });
    this.tone(ctx, { freq: 120, endFreq: 36, duration: 0.72, type: 'sawtooth', volume: 0.21, delay: collision });
  }

  /** Derrota: tema grave de fondo y sonido de destrozo al romperse la carta. */
  playDefeatCinematic(): void {
    this.stopDefeatTheme(0);
    const ctx = this.sfxContext();
    if (!ctx) return;
    this.startDefeatTheme(ctx);
    this.playDefeatCrumble(ctx, 0);
  }

  stopDefeatTheme(fadeMs = 160): void {
    const ctx = this.context;
    const gain = this.defeatGain;
    const nodes = this.defeatNodes;
    this.defeatGain = null;
    this.defeatNodes = [];
    if (!ctx || !gain) {
      for (const node of nodes) {
        try {
          node.stop();
        } catch {
          // Nodo ya detenido.
        }
      }
      return;
    }
    try {
      const now = ctx.currentTime;
      const fadeSeconds = Math.max(0, fadeMs / 1000);
      const current = Math.max(0.0001, gain.gain.value);
      if (typeof gain.gain.cancelAndHoldAtTime === 'function') {
        gain.gain.cancelAndHoldAtTime(now);
      } else {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(current, now);
      }
      gain.gain.linearRampToValueAtTime(0.0001, now + fadeSeconds);
      for (const node of nodes) {
        try {
          node.stop(now + fadeSeconds + 0.05);
        } catch {
          // Nodo ya detenido.
        }
      }
    } catch {
      for (const node of nodes) {
        try {
          node.stop();
        } catch {
          // Nodo ya detenido.
        }
      }
    }
  }

  /** Victoria: melodía alegre y brillo al aparecer el trofeo. */
  playVictoryCinematic(): void {
    this.stopDefeatTheme(140);
    const ctx = this.sfxContext();
    if (!ctx) return;
    this.playVictoryMelody(ctx, 0);
    [1046, 1318, 1568, 2093].forEach((freq, index) => {
      this.tone(ctx, { freq, duration: index === 3 ? 0.6 : 0.22, type: 'triangle', volume: 0.09, delay: 3.2 + index * 0.08 });
    });
    this.noise(ctx, { duration: 0.5, volume: 0.08, filter: 'highpass', freq: 3000, endFreq: 5600, delay: 3.2 });
  }

  private sfxContext(): AudioContext | null {
    if (!this.settingsState().sfx) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  }

  private playFusionCue(ctx: AudioContext): void {
    // Torbellino: ráfagas giratorias que suben de intensidad hasta el choque.
    this.noise(ctx, { duration: 1.6, volume: 0.1, filter: 'bandpass', freq: 280, endFreq: 1250, q: 1.3 });
    this.noise(ctx, { duration: 1.5, volume: 0.1, filter: 'bandpass', freq: 360, endFreq: 1650, q: 1.4, delay: 0.7 });
    this.noise(ctx, { duration: 1.4, volume: 0.11, filter: 'bandpass', freq: 420, endFreq: 1950, q: 1.4, delay: 1.45 });
    this.noise(ctx, { duration: 1.15, volume: 0.13, filter: 'bandpass', freq: 500, endFreq: 2700, q: 1.5, delay: 2.35 });
    this.tone(ctx, { freq: 130, endFreq: 620, duration: 3.4, type: 'sawtooth', volume: 0.045 });
    this.tone(ctx, { freq: 210, endFreq: 880, duration: 2.9, type: 'sine', volume: 0.05, delay: 0.35 });

    // Explosión al chocar las cartas (~3.6 s según la animación).
    this.noise(ctx, { duration: 0.68, volume: 0.29, filter: 'lowpass', freq: 1900, endFreq: 150, delay: 3.58 });
    this.noise(ctx, { duration: 0.4, volume: 0.18, filter: 'bandpass', freq: 2800, endFreq: 650, q: 1.2, delay: 3.6 });
    this.tone(ctx, { freq: 115, endFreq: 36, duration: 0.72, type: 'sawtooth', volume: 0.21, delay: 3.58 });

    // Fanfarria triunfal cuando aparece la nueva carta (~4.2 s).
    const victoryNotes = [523, 659, 784, 1046, 1318];
    victoryNotes.forEach((freq, index) => {
      const delay = 4.2 + index * 0.12;
      this.tone(ctx, { freq, duration: index === victoryNotes.length - 1 ? 0.55 : 0.2, type: 'triangle', volume: 0.11, delay });
      this.tone(ctx, { freq, duration: index === victoryNotes.length - 1 ? 0.55 : 0.2, type: 'sawtooth', volume: 0.035, delay });
    });
    [523, 659, 784, 1046].forEach((freq) => {
      this.tone(ctx, { freq, duration: 0.9, type: 'triangle', volume: 0.065, delay: 4.92 });
    });
    this.noise(ctx, { duration: 0.5, volume: 0.07, filter: 'highpass', freq: 3200, endFreq: 5600, delay: 4.9 });
  }

  private playVictoryMelody(ctx: AudioContext, baseDelay: number): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((freq, index) => {
      const delay = baseDelay + index * 0.13;
      this.tone(ctx, { freq, duration: index === notes.length - 1 ? 0.5 : 0.18, type: 'triangle', volume: 0.13, delay });
      this.tone(ctx, { freq, duration: index === notes.length - 1 ? 0.5 : 0.18, type: 'sawtooth', volume: 0.035, delay });
    });
    [659, 784, 988, 1318].forEach((freq) => {
      this.tone(ctx, { freq, duration: 0.75, type: 'triangle', volume: 0.06, delay: baseDelay + 0.66 });
    });
  }

  private playDefeatCrumble(ctx: AudioContext, baseDelay: number): void {
    // Sonido de destrozo y grietas cuando la calavera rompe la carta (~1 s).
    this.tone(ctx, { freq: 88, endFreq: 165, duration: 0.75, type: 'sawtooth', volume: 0.05, delay: baseDelay + 0.12 });
    this.noise(ctx, { duration: 0.24, volume: 0.24, filter: 'lowpass', freq: 520, endFreq: 120, delay: baseDelay + 0.94 });
    this.tone(ctx, { freq: 108, endFreq: 38, duration: 0.36, type: 'sawtooth', volume: 0.16, delay: baseDelay + 0.95 });
    this.noise(ctx, { duration: 0.2, volume: 0.17, filter: 'bandpass', freq: 1450, endFreq: 420, q: 1.8, delay: baseDelay + 0.97 });
    this.noise(ctx, { duration: 0.18, volume: 0.14, filter: 'bandpass', freq: 920, endFreq: 300, q: 1.7, delay: baseDelay + 1.07 });
    this.noise(ctx, { duration: 0.22, volume: 0.12, filter: 'highpass', freq: 2400, endFreq: 4500, delay: baseDelay + 1.02 });
    this.tone(ctx, { freq: 1320, endFreq: 660, duration: 0.24, type: 'triangle', volume: 0.07, delay: baseDelay + 1.04 });
  }

  private startDefeatTheme(ctx: AudioContext): void {
    if (!this.sfxGain) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.35);
    gain.gain.setValueAtTime(0.18, now + 2.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    gain.connect(this.sfxGain);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 3.1);
    filter.Q.value = 1.2;
    filter.connect(gain);

    const nodes: AudioScheduledSourceNode[] = [];
    const specs: Array<{ freq: number; type: OscillatorType; volume: number }> = [
      { freq: 41.2, type: 'sine', volume: 0.45 },
      { freq: 55, type: 'sawtooth', volume: 0.22 },
      { freq: 82.4, type: 'triangle', volume: 0.18 },
    ];
    for (const spec of specs) {
      const osc = ctx.createOscillator();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.freq, now);
      osc.frequency.linearRampToValueAtTime(spec.freq * 0.94, now + 3.2);
      const oscGain = ctx.createGain();
      oscGain.gain.value = spec.volume;
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      nodes.push(osc);
    }

    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * 1.5));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) data[index] = Math.random() * 2 - 1;
    const rumble = ctx.createBufferSource();
    rumble.buffer = buffer;
    rumble.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 95;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.16;
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(gain);
    rumble.start(now);
    nodes.push(rumble);

    this.defeatGain = gain;
    this.defeatNodes = nodes;
  }

  /** Solicita una pista en bucle; respeta el ajuste de música del usuario. */
  playMusic(trackId: MusicTrackId, options: PlayMusicOptions = {}): void {
    this.desiredTrack = trackId;
    this.musicTrack.set(trackId);
    if (!this.settingsState().music || this.suspendedForVideo) {
      this.pauseAllMusic(false);
      return;
    }
    if (options.fadeInMs && options.fadeInMs > 0) {
      this.startTrack(trackId, options.fadeInMs);
    } else {
      this.startTrack(trackId);
    }
  }

  /**
   * Cambia de pista atenuando primero la música actual y, cuando termina el
   * fade out, arranca la nueva desde volumen cero con entrada progresiva.
   */
  transitionMusic(trackId: MusicTrackId, options: TransitionMusicOptions = {}): void {
    const { fadeOutMs = 0, fadeInMs = 0 } = options;
    this.desiredTrack = trackId;
    this.musicTrack.set(trackId);
    if (!this.settingsState().music || this.suspendedForVideo) {
      this.pauseAllMusic(false);
      return;
    }

    const others = [...this.tracks.entries()].filter(
      ([otherId, element]) => otherId !== trackId && !element.paused,
    );
    if (fadeOutMs <= 0 || others.length === 0) {
      this.startTrack(trackId, fadeInMs);
      return;
    }

    let remaining = others.length;
    let started = false;
    const startTarget = (): void => {
      if (started) return;
      started = true;
      this.startTrack(trackId, fadeInMs);
    };

    for (const [otherId, element] of others) {
      const startVolume = element.volume;
      this.fadeTrack(otherId, element, startVolume, 0, fadeOutMs, () => {
        element.pause();
        element.currentTime = 0;
        element.volume = MUSIC_TRACK_VOLUME[otherId];
        remaining -= 1;
        if (remaining === 0) startTarget();
      });
    }
  }

  /** Pausa la música de la app mientras se reproduce un vídeo con audio propio. */
  suspendMusic(): void {
    this.suspendedForVideo = true;
    this.pauseAllMusic(false);
  }

  /** Reanuda la pista que correspondía cuando termina o se pausa el vídeo. */
  resumeMusic(): void {
    this.suspendedForVideo = false;
    this.startDesiredMusic();
  }

  /** Detiene la música inmediatamente y limpia la pista deseada. */
  stopMusic(): void {
    this.desiredTrack = null;
    this.musicTrack.set(null);
    this.activeTrack = null;
    this.pauseAllMusic(true);
  }

  /** Apaga la pista actual con un fade, sin borrar la preferencia. */
  fadeOutMusic(durationMs = 140): void {
    this.desiredTrack = null;
    this.musicTrack.set(null);
    this.activeTrack = null;
    if (durationMs <= 0) {
      this.pauseAllMusic(true);
      return;
    }
    for (const [trackId, element] of this.tracks) {
      this.cancelFade(trackId);
      if (element.paused) {
        element.currentTime = 0;
        element.volume = MUSIC_TRACK_VOLUME[trackId];
        continue;
      }
      const startVolume = element.volume;
      this.fadeTrack(trackId, element, startVolume, 0, durationMs, () => {
        element.pause();
        element.currentTime = 0;
        element.volume = MUSIC_TRACK_VOLUME[trackId];
      });
    }
  }

  /** Baja la música activa sin pausarla ni reiniciarla, para dejar protagonismo a una cinemática. */
  duckMusic(durationMs = 300, volume = MUSIC_DUCK_VOLUME): void {
    for (const [trackId, element] of this.tracks) {
      if (element.paused) continue;
      const target = Math.min(volume, MUSIC_TRACK_VOLUME[trackId]);
      this.fadeTrack(trackId, element, element.volume, target, durationMs);
    }
  }

  /** Devuelve la música activa a su volumen normal con una subida progresiva. */
  restoreMusic(durationMs = 700): void {
    for (const [trackId, element] of this.tracks) {
      const target = MUSIC_TRACK_VOLUME[trackId];
      if (element.paused) {
        element.volume = target;
        continue;
      }
      this.fadeTrack(trackId, element, element.volume, target, durationMs);
    }
  }

  private startDesiredMusic(): void {
    if (!this.settingsState().music || this.suspendedForVideo) return;
    if (this.desiredTrack) this.startTrack(this.desiredTrack);
  }

  private startTrack(trackId: MusicTrackId, fadeInMs = 0): void {
    const element = this.getTrackElement(trackId);
    if (!element) return;
    this.cancelFade(trackId);

    for (const [otherId, other] of this.tracks) {
      if (otherId === trackId) continue;
      this.cancelFade(otherId);
      if (!other.paused) other.pause();
      other.currentTime = 0;
      other.volume = MUSIC_TRACK_VOLUME[otherId];
    }

    if (this.activeTrack !== trackId) {
      element.currentTime = 0;
      this.activeTrack = trackId;
    }
    element.loop = true;
    const targetVolume = MUSIC_TRACK_VOLUME[trackId];
    element.volume = fadeInMs > 0 ? 0 : targetVolume;
    try {
      const playback = element.play();
      if (playback && typeof playback.catch === 'function') {
        void playback.catch(() => undefined);
      }
    } catch {
      // El navegador puede bloquear el autoplay hasta la siguiente interacción.
    }
    if (fadeInMs > 0) {
      this.fadeTrack(trackId, element, 0, targetVolume, fadeInMs);
    }
  }

  private fadeTrack(
    trackId: MusicTrackId,
    element: HTMLAudioElement,
    fromVolume: number,
    toVolume: number,
    durationMs: number,
    onComplete?: () => void,
  ): void {
    this.cancelFade(trackId);
    if (durationMs <= 0) {
      element.volume = toVolume;
      onComplete?.();
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
      const volume = fromVolume + (toVolume - fromVolume) * progress;
      element.volume = Math.max(0, Math.min(1, volume));
      if (progress >= 1) {
        clearInterval(timer);
        this.fadeTimers.delete(trackId);
        onComplete?.();
      }
    }, 20);
    this.fadeTimers.set(trackId, timer);
  }

  private pauseAllMusic(reset: boolean): void {
    for (const [trackId, element] of this.tracks) {
      this.cancelFade(trackId);
      element.pause();
      if (reset) element.currentTime = 0;
      element.volume = MUSIC_TRACK_VOLUME[trackId];
    }
  }

  private getTrackElement(trackId: MusicTrackId): HTMLAudioElement | null {
    const existing = this.tracks.get(trackId);
    if (existing) return existing;
    if (typeof Audio === 'undefined') return null;
    try {
      const element = new Audio(MUSIC_TRACK_SOURCES[trackId]);
      element.loop = true;
      element.preload = 'auto';
      element.volume = MUSIC_TRACK_VOLUME[trackId];
      this.tracks.set(trackId, element);
      return element;
    } catch {
      return null;
    }
  }

  private cancelFade(trackId: MusicTrackId): void {
    const timer = this.fadeTimers.get(trackId);
    if (!timer) return;
    clearInterval(timer);
    this.fadeTimers.delete(trackId);
  }

  private updateSettings(patch: Partial<AudioSettings>): void {
    const next = { ...this.settingsState(), ...patch };
    this.settingsState.set(next);
    this.syncGains();
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Almacenamiento no disponible o bloqueado: se mantiene en memoria.
    }
  }

  private unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    if (typeof window === 'undefined') return null;
    const ctor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctor) return null;
    try {
      const ctx = new ctor();
      const master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);

      const sfx = ctx.createGain();
      sfx.connect(master);

      const music = ctx.createGain();
      music.connect(master);

      this.context = ctx;
      this.sfxGain = sfx;
      this.musicGain = music;
      this.syncGains();
      return ctx;
    } catch {
      return null;
    }
  }

  private syncGains(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.sfxGain?.gain.setTargetAtTime(this.settingsState().sfx ? 1 : 0, now, 0.015);
    this.musicGain?.gain.setTargetAtTime(this.settingsState().music ? 0.55 : 0, now, 0.05);
  }

  private tone(ctx: AudioContext, options: ToneOptions): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime + (options.delay ?? 0);
    const duration = Math.max(0.02, options.duration);
    const attack = Math.min(duration * 0.4, options.attack ?? 0.008);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, options.freq), t);
    if (options.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), t + duration);
    }
    const peak = Math.max(0.0001, options.volume ?? 0.1);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  private noise(ctx: AudioContext, options: NoiseOptions): void {
    if (!this.sfxGain) return;
    const t = ctx.currentTime + (options.delay ?? 0);
    const duration = Math.max(0.02, options.duration);
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = options.filter ?? 'lowpass';
    filter.Q.value = options.q ?? 0.8;
    const startFreq = Math.max(20, options.freq ?? 1200);
    filter.frequency.setValueAtTime(startFreq, t);
    if (options.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), t + duration);
    }

    const gain = ctx.createGain();
    const peak = Math.max(0.0001, options.volume ?? 0.12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    source.start(t);
    source.stop(t + duration + 0.03);
  }
}

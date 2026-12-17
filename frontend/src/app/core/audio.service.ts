import { Injectable, computed, signal } from '@angular/core';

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

export type MusicTrackId = 'menu' | 'game-calm' | 'game';

/** Nivel bajo y homogéneo para todas las pistas, por debajo de los efectos. */
export const MUSIC_TRACK_VOLUME: Record<MusicTrackId, number> = {
  menu: 0.18,
  'game-calm': 0.18,
  game: 0.18,
};

const MUSIC_TRACK_SOURCES: Record<MusicTrackId, string> = {
  menu: 'assets/audios/menu.mp3',
  'game-calm': 'assets/audios/juego-tranquilo.mp3',
  game: 'assets/audios/juego.mp3',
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
        this.tone(ctx, { freq: 220, endFreq: 880, duration: 0.55, type: 'sawtooth', volume: 0.055 });
        this.tone(ctx, { freq: 440, endFreq: 1320, duration: 0.45, type: 'sine', volume: 0.08, delay: 0.12 });
        this.noise(ctx, { duration: 0.35, volume: 0.15, filter: 'bandpass', freq: 600, endFreq: 3400, q: 1 });
        this.tone(ctx, { freq: 1046, duration: 0.4, type: 'triangle', volume: 0.12, delay: 0.5 });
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
        [523, 659, 784, 1046].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: index === 3 ? 0.42 : 0.16, type: 'triangle', volume: 0.12, delay: index * 0.13 });
        });
        break;
      case 'defeat':
        [392, 330, 262, 196].forEach((freq, index) => {
          this.tone(ctx, { freq, duration: index === 3 ? 0.5 : 0.2, type: 'sawtooth', volume: 0.075, delay: index * 0.15 });
        });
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

  /** Solicita una pista en bucle; respeta el ajuste de música del usuario. */
  playMusic(trackId: MusicTrackId): void {
    this.desiredTrack = trackId;
    this.musicTrack.set(trackId);
    if (!this.settingsState().music || this.suspendedForVideo) {
      this.pauseAllMusic(false);
      return;
    }
    this.startTrack(trackId);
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

  /** Apaga la pista actual con un fade muy corto, sin borrar la preferencia. */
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
      const startedAt = Date.now();
      const timer = setInterval(() => {
        const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
        element.volume = Math.max(0, startVolume * (1 - progress));
        if (progress >= 1) {
          this.clearFadeTimer(trackId);
          element.pause();
          element.currentTime = 0;
          element.volume = MUSIC_TRACK_VOLUME[trackId];
        }
      }, 20);
      this.fadeTimers.set(trackId, timer);
    }
  }

  private startDesiredMusic(): void {
    if (!this.settingsState().music || this.suspendedForVideo) return;
    if (this.desiredTrack) this.startTrack(this.desiredTrack);
  }

  private startTrack(trackId: MusicTrackId): void {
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
    element.volume = MUSIC_TRACK_VOLUME[trackId];
    try {
      const playback = element.play();
      if (playback && typeof playback.catch === 'function') {
        void playback.catch(() => undefined);
      }
    } catch {
      // El navegador puede bloquear el autoplay hasta la siguiente interacción.
    }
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

  private clearFadeTimer(trackId: MusicTrackId): void {
    const timer = this.fadeTimers.get(trackId);
    if (timer) clearInterval(timer);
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

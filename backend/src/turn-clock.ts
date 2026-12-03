import type { GameState } from '../../shared/src/index';
import type { Room } from './room-manager';

/**
 * Reloj autoritativo de turno.
 *
 * - Corre mientras el jugador decide.
 * - Se pausa al tirar el dado de ataque y durante la resolución/animaciones.
 * - Al cambiar de turno arranca de nuevo con la duración correspondiente.
 * - En modo crítico (ambos a 5 o menos) la duración máxima es 15 s.
 */
export class TurnClock {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private remainingMs = 0;
  private running = false;
  private turnKey = '';

  constructor(
    private readonly room: Room,
    private readonly onTimeout: () => void,
  ) {}

  sync(state: GameState | null, durationMs: number): void {
    if (!state || this.room.status !== 'IN_PROGRESS' || state.phase !== 'PLAY') {
      this.stop();
      return;
    }

    this.room.turnDurationMs = durationMs;
    const key = `${state.activePlayer}:${state.turnNumber}`;
    const delay = Math.max(0, this.room.actionLockUntil - Date.now());

    if (key !== this.turnKey) {
      this.start(durationMs, delay);
      return;
    }

    this.applyDuration(durationMs);

    if (state.pendingAttack) {
      const pending = state.pendingAttack;
      if (pending.stage === 'ROLL' && pending.roll === null) {
        // Ataque declarado pero todavía sin dado: el reloj sigue corriendo.
        this.ensureRunning();
      } else {
        // El dado ya se tiró: el tiempo queda detenido hasta el próximo turno.
        this.pause();
      }
      return;
    }

    // Acciones que no cambian el turno (por ejemplo, una habilidad activa)
    // mantienen el reloj corriendo. Las animaciones no consumen tiempo extra
    // porque el próximo turno arranca con una duración completa.
    this.ensureRunning();
  }

  stop(): void {
    this.clearTimers();
    this.running = false;
    this.remainingMs = 0;
    this.turnKey = '';
    this.room.turnDeadline = null;
  }

  private start(durationMs: number, delayMs: number): void {
    this.clearTimers();
    this.turnKey = `${this.room.state?.activePlayer}:${this.room.state?.turnNumber}`;
    this.room.turnDurationMs = durationMs;
    this.remainingMs = durationMs;
    this.running = true;
    const wait = delayMs + durationMs;
    this.room.turnDeadline = Date.now() + wait;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.running = false;
      this.remainingMs = 0;
      this.room.turnDeadline = null;
      this.onTimeout();
    }, wait);
  }

  private pause(): void {
    if (this.running && this.room.turnDeadline !== null) {
      this.remainingMs = Math.max(0, this.room.turnDeadline - Date.now());
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.running = false;
    this.room.turnDeadline = null;
  }

  private resume(): void {
    if (this.running) return;
    if (!this.room.state || this.room.status !== 'IN_PROGRESS') return;
    if (this.room.state.phase !== 'PLAY') return;
    if (this.remainingMs <= 0) {
      this.onTimeout();
      return;
    }
    this.running = true;
    this.room.turnDeadline = Date.now() + this.remainingMs;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.running = false;
      this.remainingMs = 0;
      this.room.turnDeadline = null;
      this.onTimeout();
    }, this.remainingMs);
  }

  private ensureRunning(): void {
    if (!this.running) this.resume();
  }

  private applyDuration(durationMs: number): void {
    if (this.remainingMs <= durationMs) return;
    this.remainingMs = durationMs;
    if (this.running) {
      if (this.timer) clearTimeout(this.timer);
      const delay = Math.max(0, this.room.actionLockUntil - Date.now());
      const wait = delay + this.remainingMs;
      this.room.turnDeadline = Date.now() + wait;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.running = false;
        this.remainingMs = 0;
        this.room.turnDeadline = null;
        this.onTimeout();
      }, wait);
    }
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

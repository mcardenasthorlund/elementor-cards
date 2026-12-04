import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';

@Component({
  selector: 'app-turn-timer',
  standalone: true,
  template: `
    @if (active()) {
      <div
        class="turn-timer relative z-50"
        [class.turn-timer--critical]="suddenDeath()"
        [class.turn-timer--urgent]="urgent()"
        [class.turn-timer--paused]="deadline() === null"
        role="timer"
        [attr.aria-label]="'Tiempo restante: ' + seconds() + ' segundos'"
      >
        <div class="turn-timer__label">
          {{ deadline() === null ? 'Pausa' : 'Tiempo' }}
        </div>
        <div class="turn-timer__row">
          <span class="turn-timer__value">
            {{ seconds() }}<span class="turn-timer__unit">s</span>
          </span>
        </div>
        <div class="turn-timer__bar">
          <span [style.width.%]="progress()"></span>
        </div>
      </div>
    }
  `,
})
export class TurnTimerComponent {
  readonly deadline = input<number | null>(null);
  readonly durationMs = input(30_000);
  readonly suddenDeath = input(false);
  readonly active = input(true);

  private readonly remainingMs = signal(0);
  private interval: ReturnType<typeof setInterval> | null = null;
  private readonly destroyRef = inject(DestroyRef);

  readonly seconds = computed(() => Math.max(0, Math.ceil(this.remainingMs() / 1000)));
  readonly urgent = computed(() => this.remainingMs() <= 5000);
  readonly progress = computed(() => {
    const duration = Math.max(1, this.durationMs());
    return Math.max(0, Math.min(100, (this.remainingMs() / duration) * 100));
  });

  constructor() {
    effect((onCleanup) => {
      const deadline = this.deadline();
      const duration = Math.max(1, this.durationMs());
      const active = this.active();
      this.stopInterval();

      if (!active || deadline === null) {
        return;
      }

      const update = (): void => {
        this.remainingMs.set(Math.max(0, Math.min(duration, deadline - Date.now())));
      };

      update();
      this.interval = setInterval(update, 250);
      onCleanup(() => this.stopInterval());
    });

    this.destroyRef.onDestroy(() => this.stopInterval());
  }

  private stopInterval(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }
}

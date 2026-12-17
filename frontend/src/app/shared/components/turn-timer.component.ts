import { Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';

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
        [attr.aria-label]="i18n.t('timer.aria', { seconds: seconds() })"
      >
        <div class="turn-timer__label">
          {{ deadline() === null ? i18n.t('timer.paused') : i18n.t('timer.label') }}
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
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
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

    let lastTickSecond = -1;
    effect(() => {
      const active = this.active();
      const deadline = this.deadline();
      const seconds = this.seconds();
      if (!active || deadline === null || seconds > 5) {
        lastTickSecond = -1;
        return;
      }
      if (seconds !== lastTickSecond) {
        lastTickSecond = seconds;
        untracked(() => this.audio.playSfx(seconds === 0 ? 'timeout' : 'timer-tick'));
      }
    });

    let suddenDeathActive = false;
    effect(() => {
      const active = this.active() && this.suddenDeath();
      if (active && !suddenDeathActive) {
        untracked(() => this.audio.playSfx('sudden-death'));
      }
      suddenDeathActive = active;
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

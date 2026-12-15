import { Component, DestroyRef, OnInit, inject, input, output } from '@angular/core';
import type { AvatarConfig } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayerAvatarComponent } from './player-avatar.component';

export interface DuelPreparePlayer {
  name: string;
  avatar: AvatarConfig;
}

export const DUEL_PREPARE_MS = 2_600;
export const DUEL_PREPARE_REDUCED_MS = 1_100;

@Component({
  selector: 'app-duel-prepare-fx',
  standalone: true,
  imports: [PlayerAvatarComponent],
  template: `
    <div class="duel-prepare" role="status" (click)="skip()">
      <div class="duel-prepare__backdrop" aria-hidden="true"></div>
      <div class="duel-prepare__stage" aria-hidden="true">
        <div class="duel-prepare__card duel-prepare__card--left">
          <app-player-avatar [avatar]="left().avatar" [size]="96" />
          <p class="duel-prepare__name">{{ left().name }}</p>
        </div>
        <div class="duel-prepare__card duel-prepare__card--right">
          <app-player-avatar [avatar]="right().avatar" [size]="96" />
          <p class="duel-prepare__name">{{ right().name }}</p>
        </div>

        <div class="duel-prepare__impact">
          <span class="duel-prepare__flash"></span>
          @for (ring of rings; track ring) {
            <span class="duel-prepare__ring" [style.--ring-index]="ring"></span>
          }
          @for (particle of particles; track particle) {
            <span
              class="duel-prepare__particle"
              [class.duel-prepare__particle--right]="particle % 2 === 0"
              [style.--particle-angle]="particle * (360 / particles.length) + 'deg'"
              [style.--particle-distance]="72 + (particle % 5) * 22 + 'px'"
            ></span>
          }
        </div>
      </div>

      <p class="duel-prepare__title">{{ i18n.t('duel.prepareTitle') }}</p>

      <button type="button" class="duel-prepare__skip" (click)="$event.stopPropagation(); skip()">
        {{ i18n.t('duel.skip') }}
      </button>
    </div>
  `,
})
export class DuelPrepareFxComponent implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);

  readonly left = input.required<DuelPreparePlayer>();
  readonly right = input.required<DuelPreparePlayer>();
  readonly done = output<void>();

  protected readonly rings = [0, 1, 2];
  protected readonly particles = Array.from({ length: 14 }, (_, index) => index);

  private timer: ReturnType<typeof setTimeout> | null = null;
  private finished = false;

  ngOnInit(): void {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.timer = setTimeout(
      () => this.finish(),
      reduced ? DUEL_PREPARE_REDUCED_MS : DUEL_PREPARE_MS,
    );
    this.destroyRef.onDestroy(() => this.clearTimer());
  }

  protected skip(): void {
    this.finish();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.clearTimer();
    this.done.emit();
  }

  private clearTimer(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
  }
}

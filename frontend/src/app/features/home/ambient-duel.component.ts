import { Component, OnDestroy, signal } from '@angular/core';
import { ElementIconComponent } from '../../shared/components/element-icon.component';
import { themeFor } from '../../core/element-theme';
import { createAmbientDuel, type AmbientDuel, type AmbientDuelCard } from './ambient-duel.model';

@Component({
  selector: 'app-ambient-duel',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    @if (duel(); as d) {
      <div class="ambient-duel" aria-hidden="true">
        <svg class="ambient-bolt" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path
            class="ambient-bolt__path"
            [attr.d]="d.boltPath"
            [attr.stroke]="color(d.attacker)"
            [style.filter]="'drop-shadow(0 0 4px ' + color(d.attacker) + '66)'"
            pathLength="1"
            vector-effect="non-scaling-stroke"
          />
        </svg>

        <div
          class="ambient-card-anchor"
          [style.left.%]="d.attacker.x"
          [style.top.%]="d.attacker.y"
          [style.transform]="'translate(-50%, -50%) rotate(' + d.attacker.rotation + 'deg)'"
        >
          <div
            class="ambient-card ambient-card--attacker"
            [class.ambient-card--from-left]="d.attacker.side === 'left'"
            [class.ambient-card--from-right]="d.attacker.side === 'right'"
            [class.ambient-card--from-top]="d.attacker.side === 'top'"
            [class.ambient-card--from-bottom]="d.attacker.side === 'bottom'"
            [style.borderColor]="color(d.attacker) + '88'"
            [style.backgroundImage]="theme(d.attacker).gradient"
            [style.boxShadow]="'0 10px 24px -16px ' + color(d.attacker) + '99'"
          >
            <div class="flex items-center justify-between gap-1">
              <app-element-icon [element]="d.attacker.element" [size]="12" [style.color]="color(d.attacker)" />
              <span class="h-2.5 w-2.5 rounded-full border text-[5px] font-black leading-[8px] text-center" [style.borderColor]="color(d.attacker) + '88'" [style.color]="color(d.attacker)">
                {{ d.attacker.val }}
              </span>
            </div>
            <span class="mt-1 line-clamp-2 text-[5px] font-bold leading-[1.1] text-slate-100/80 sm:text-[6px]">
              {{ d.attacker.name }}
            </span>
            <div class="mt-auto space-y-[3px] pt-1">
              <div class="h-[3px] w-full rounded-full" [style.background]="color(d.attacker) + '88'"></div>
              <div class="h-[3px] w-2/3 rounded-full" [style.background]="color(d.attacker) + '55'"></div>
            </div>
          </div>
        </div>

        <div
          class="ambient-card-anchor"
          [style.left.%]="d.target.x"
          [style.top.%]="d.target.y"
          [style.transform]="'translate(-50%, -50%) rotate(' + d.target.rotation + 'deg)'"
        >
          <div
            class="ambient-card ambient-card--target"
            [class.ambient-card--from-left]="d.target.side === 'left'"
            [class.ambient-card--from-right]="d.target.side === 'right'"
            [class.ambient-card--from-top]="d.target.side === 'top'"
            [class.ambient-card--from-bottom]="d.target.side === 'bottom'"
            [style.borderColor]="color(d.target) + '88'"
            [style.backgroundImage]="theme(d.target).gradient"
            [style.boxShadow]="'0 10px 24px -16px ' + color(d.target) + '99'"
          >
            <div class="flex items-center justify-between gap-1">
              <app-element-icon [element]="d.target.element" [size]="12" [style.color]="color(d.target)" />
              <span class="h-2.5 w-2.5 rounded-full border text-[5px] font-black leading-[8px] text-center" [style.borderColor]="color(d.target) + '88'" [style.color]="color(d.target)">
                {{ d.target.val }}
              </span>
            </div>
            <span class="mt-1 line-clamp-2 text-[5px] font-bold leading-[1.1] text-slate-100/80 sm:text-[6px]">
              {{ d.target.name }}
            </span>
            <div class="mt-auto space-y-[3px] pt-1">
              <div class="h-[3px] w-full rounded-full" [style.background]="color(d.target) + '88'"></div>
              <div class="h-[3px] w-2/3 rounded-full" [style.background]="color(d.target) + '55'"></div>
            </div>
          </div>

          <div class="ambient-impact" [style.borderColor]="color(d.target) + '88'"></div>
          @for (shard of shards; track shard) {
            <span class="ambient-shard" [style.background]="color(d.target) + 'aa'"></span>
          }
        </div>
      </div>
    }
  `,
})
export class AmbientDuelComponent implements OnDestroy {
  protected readonly duel = signal<AmbientDuel | null>(null);
  protected readonly shards = [0, 1, 2, 3, 4];

  private readonly firstDelay = 2800;
  private readonly clearDelay = 3200;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private clearTimer: ReturnType<typeof setTimeout> | null = null;
  private media: MediaQueryList | null = null;
  private reducedMotion = false;
  private duelId = 0;

  constructor() {
    if (typeof window === 'undefined') return;
    if (typeof window.matchMedia === 'function') {
      this.media = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.media.matches;
      this.media.addEventListener?.('change', this.onMotionPreference);
    }
    if (!this.reducedMotion) this.schedule(this.firstDelay);
  }

  ngOnDestroy(): void {
    this.cancelTimers();
    this.media?.removeEventListener?.('change', this.onMotionPreference);
  }

  protected color(card: AmbientDuelCard): string {
    return themeFor(card.element).color;
  }

  protected theme(card: AmbientDuelCard) {
    return themeFor(card.element);
  }

  private readonly onMotionPreference = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    if (event.matches) {
      this.cancelTimers();
      this.duel.set(null);
      return;
    }
    this.schedule(1600);
  };

  private schedule(delay: number): void {
    this.cancelTimer();
    if (this.reducedMotion) return;
    this.timer = setTimeout(() => this.spawn(), delay);
  }

  private spawn(): void {
    this.timer = null;
    if (this.reducedMotion) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      this.schedule(8000);
      return;
    }

    this.duel.set(createAmbientDuel((this.duelId += 1)));
    if (this.clearTimer) clearTimeout(this.clearTimer);
    this.clearTimer = setTimeout(() => {
      this.duel.set(null);
      this.clearTimer = null;
      this.schedule(12000 + Math.random() * 8000);
    }, this.clearDelay);
  }

  private cancelTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private cancelTimers(): void {
    this.cancelTimer();
    if (this.clearTimer) clearTimeout(this.clearTimer);
    this.clearTimer = null;
  }
}

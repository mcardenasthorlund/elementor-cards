import { Component, OnDestroy, signal } from '@angular/core';
import { ElementalCardComponent } from '../../shared/components/elemental-card.component';
import { createAmbientDuel, type AmbientDuel } from './ambient-duel.model';

@Component({
  selector: 'app-ambient-duel',
  standalone: true,
  imports: [ElementalCardComponent],
  template: `
    @if (duel(); as d) {
      <div class="ambient-duel" aria-hidden="true">
        <svg class="ambient-bolt" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <filter id="ambient-bolt-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            class="ambient-bolt__path ambient-bolt__path--glow"
            [attr.d]="d.boltPath"
            stroke="#facc15"
            pathLength="1"
            vector-effect="non-scaling-stroke"
            filter="url(#ambient-bolt-glow)"
          />
          <path
            class="ambient-bolt__path ambient-bolt__path--core"
            [attr.d]="d.boltPath"
            stroke="#ffffff"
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
          >
            <app-elemental-card [card]="d.attacker.card" />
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
          >
            <app-elemental-card [card]="d.target.card" />
          </div>

          <div class="ambient-impact" style="border-color: #facc1588"></div>
          @for (shard of shards; track shard) {
            <span class="ambient-shard" style="background: #facc15aa"></span>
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

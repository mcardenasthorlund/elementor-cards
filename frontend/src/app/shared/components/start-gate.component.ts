import {
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  output,
} from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { AssetPreloadService } from '../../core/asset-preload.service';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  START_CARD_SPRITES,
  pickStartPair,
} from '../../core/start-showcase';
import { ElementalCardComponent } from './elemental-card.component';
import { ManiacCreditComponent } from './maniac-credit.component';

const CARD_CYCLE_MS = 3000;
const CARD_LEAVE_MS = 320;
const LOGO_PULSE_MS = 420;

const IMPACT_PARTICLES = Array.from({ length: 14 }, (_, index) => index);
const PARTICLE_COLORS = ['#7c3aed', '#22d3ee', '#f59e0b', '#f472b6', '#a855f7', '#38bdf8'];

interface BackgroundParticle {
  id: number;
  left: number;
  top: number;
  size: number;
  color: string;
  opacity: number;
  drift: number;
  rise: number;
  delay: number;
  duration: number;
}

const BACKGROUND_PARTICLES: readonly BackgroundParticle[] = Array.from(
  { length: 20 },
  (_, index) => ({
    id: index,
    left: 3 + ((index * 29) % 94),
    top: 6 + ((index * 47) % 88),
    size: 3 + (index % 4) * 2,
    color: PARTICLE_COLORS[index % PARTICLE_COLORS.length]!,
    opacity: 0.22 + ((index * 13) % 38) / 100,
    drift: (index % 2 === 0 ? 1 : -1) * (18 + ((index * 7) % 42)),
    rise: 32 + ((index * 11) % 46),
    delay: (index * 0.37) % 7,
    duration: 9 + ((index * 3) % 9),
  }),
);

interface FloatingCard {
  key: string;
  art: string;
  left: number;
  top: number;
  rotate: number;
  delay: number;
  duration: number;
  width: number;
  opacity: number;
}

const FLOATING_LAYOUT = [
  { left: 6, top: 20, rotate: -14, delay: 0, duration: 17, width: 86, opacity: 0.16 },
  { left: 91, top: 25, rotate: 12, delay: 3.2, duration: 19, width: 78, opacity: 0.14 },
  { left: 13, top: 78, rotate: 9, delay: 1.4, duration: 21, width: 72, opacity: 0.13 },
  { left: 86, top: 76, rotate: -11, delay: 4.1, duration: 16, width: 88, opacity: 0.15 },
  { left: 27, top: 10, rotate: 7, delay: 2.3, duration: 20, width: 64, opacity: 0.11 },
  { left: 73, top: 9, rotate: -8, delay: 5.4, duration: 18, width: 68, opacity: 0.12 },
  { left: 4, top: 51, rotate: 16, delay: 6.1, duration: 22, width: 62, opacity: 0.1 },
  { left: 95, top: 52, rotate: -17, delay: 0.8, duration: 23, width: 66, opacity: 0.1 },
] as const;

const FLOATING_CARDS: readonly FloatingCard[] = FLOATING_LAYOUT.map(
  (layout, index) => ({
    key: `floating-${index}`,
    art: START_CARD_SPRITES[(index * 5 + 2) % START_CARD_SPRITES.length]!.art,
    ...layout,
  }),
);

@Component({
  selector: 'app-start-gate',
  standalone: true,
  imports: [ElementalCardComponent, ManiacCreditComponent],
  template: `
    <section
      class="start-gate"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="i18n.t('start.begin')"
      [attr.aria-busy]="!preload.done()"
    >
      <div class="start-gate__background" aria-hidden="true">
        <div class="start-gate__backdrop"></div>
        <div class="start-gate__aurora start-gate__aurora--cyan"></div>
        <div class="start-gate__aurora start-gate__aurora--violet"></div>
        <div class="start-gate__aurora start-gate__aurora--amber"></div>
        <div class="start-gate__sweep"></div>

        <div class="start-gate__floating">
          @for (card of floatingCards; track card.key) {
            <img
              class="start-gate__float-card"
              [src]="card.art"
              alt=""
              loading="eager"
              decoding="async"
              [style]="floatingCardStyle(card)"
            />
          }
        </div>

        <div class="start-gate__particles">
          @for (particle of backgroundParticles; track particle.id) {
            <span class="start-gate__particle" [style]="particleStyle(particle)"></span>
          }
        </div>
      </div>

      <div class="start-gate__content">
        <div class="start-gate__showcase">
          <div
            class="start-gate__cards"
            [class.start-gate__cards--leaving]="leaving()"
            aria-hidden="true"
          >
            @for (entry of cycleEntries(); track entry.id) {
              <div class="start-gate__cycle">
                @for (card of pair(); track card.instanceId; let index = $index) {
                  <div
                    class="start-gate__card"
                    [class.start-gate__card--left]="index === 0"
                    [class.start-gate__card--right]="index === 1"
                  >
                    <app-elemental-card [card]="card" [compact]="false" />
                  </div>
                }

                <div class="start-gate__impact">
                  <span class="start-gate__flash"></span>
                  @for (particle of impactParticles; track particle) {
                    <span
                      class="start-gate__impact-particle"
                      [class.start-gate__impact-particle--alt]="particle % 2 === 0"
                      [style.--particle-angle]="particle * (360 / impactParticles.length) + 'deg'"
                      [style.--particle-distance]="70 + (particle % 5) * 22 + 'px'"
                    ></span>
                  }
                </div>
              </div>
            }
          </div>

          <div
            class="start-gate__logo-wrap"
            [class.start-gate__logo-wrap--pulse]="pulse()"
          >
            <div class="start-gate__logo-glow" aria-hidden="true"></div>
            <img
              class="start-gate__logo"
              src="assets/logo.webp"
              alt="Elemental Fights"
              width="560"
              height="389"
              decoding="async"
              fetchpriority="high"
            />
          </div>
        </div>

        @if (!preload.done()) {
          <div class="start-gate__loader" role="status" aria-live="polite">
            <span class="start-gate__loader-label">{{ i18n.t('start.loadingLabel') }}</span>
            <div class="start-gate__loader-track">
              <span
                class="start-gate__loader-bar"
                [style.width.%]="preload.progress()"
              ></span>
            </div>
            <span class="start-gate__loader-progress">
              {{ i18n.t('start.loading', { percent: preload.progress() }) }}
            </span>
          </div>
        } @else {
          <button
            type="button"
            class="start-gate__button fade-in"
            (click)="start.emit()"
          >
            {{ i18n.t('start.begin') }}
          </button>
        }

        <button
          type="button"
          class="start-gate__info"
          aria-haspopup="dialog"
          (click)="credit.openModal()"
        >
          <span>{{ i18n.t('app.footer') }}</span>
          <span>{{ i18n.t('maniac.madeBy') }} <strong>ManIAcStudio</strong></span>
        </button>
        <app-maniac-credit #credit [showTrigger]="false" />
      </div>
    </section>
  `,
})
export class StartGateComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly preload = inject(AssetPreloadService);
  readonly start = output<void>();

  protected readonly impactParticles = IMPACT_PARTICLES;
  protected readonly backgroundParticles = BACKGROUND_PARTICLES;
  protected readonly floatingCards = FLOATING_CARDS;

  protected readonly pair = signal<[CardInstance, CardInstance]>(pickStartPair());
  protected readonly leaving = signal(false);
  protected readonly pulse = signal(false);
  protected readonly cycle = signal(0);
  protected readonly cycleEntries = computed(() => [{ id: this.cycle() }]);

  private cycleTimer: ReturnType<typeof setTimeout> | null = null;
  private leaveTimer: ReturnType<typeof setTimeout> | null = null;
  private pulseTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.clearTimers());
    void this.preload.ensureLoaded();
    this.scheduleCycle();
  }

  protected particleStyle(particle: BackgroundParticle): Record<string, string> {
    return {
      left: `${particle.left}%`,
      top: `${particle.top}%`,
      width: `${particle.size}px`,
      height: `${particle.size}px`,
      'background-color': particle.color,
      '--particle-opacity': String(particle.opacity),
      '--particle-drift': `${particle.drift}px`,
      '--particle-rise': `${particle.rise}vh`,
      'animation-delay': `${particle.delay}s`,
      'animation-duration': `${particle.duration}s`,
      'box-shadow': `0 0 ${particle.size * 3}px ${particle.color}`,
    };
  }

  protected floatingCardStyle(card: FloatingCard): Record<string, string> {
    return {
      left: `${card.left}%`,
      top: `${card.top}%`,
      width: `${card.width}px`,
      '--float-rotate': `${card.rotate}deg`,
      '--float-delay': `${card.delay}s`,
      '--float-duration': `${card.duration}s`,
      '--float-opacity': String(card.opacity),
    };
  }

  private scheduleCycle(): void {
    if (this.cycleTimer) clearTimeout(this.cycleTimer);
    this.cycleTimer = setTimeout(() => {
      this.cycleTimer = null;
      this.beginSwap();
    }, CARD_CYCLE_MS);
  }

  private beginSwap(): void {
    if (this.leaving()) return;
    this.leaving.set(true);
    this.leaveTimer = setTimeout(() => {
      this.leaveTimer = null;
      this.pair.set(pickStartPair(this.pair()));
      this.cycle.update((value) => value + 1);
      this.leaving.set(false);
      this.triggerLogoPulse();
      this.scheduleCycle();
    }, CARD_LEAVE_MS);
  }

  private triggerLogoPulse(): void {
    if (this.pulseTimer) clearTimeout(this.pulseTimer);
    this.pulse.set(true);
    this.pulseTimer = setTimeout(() => {
      this.pulseTimer = null;
      this.pulse.set(false);
    }, LOGO_PULSE_MS);
  }

  private clearTimers(): void {
    if (this.cycleTimer) clearTimeout(this.cycleTimer);
    if (this.leaveTimer) clearTimeout(this.leaveTimer);
    if (this.pulseTimer) clearTimeout(this.pulseTimer);
    this.cycleTimer = null;
    this.leaveTimer = null;
    this.pulseTimer = null;
  }
}

import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  DICE_REDUCED_ROLL_MS,
  DICE_ROLL_MS,
  DICE_START_DELAY_MS,
} from './dice-timing';

export type DicePurpose = 'attack' | 'counter' | 'initiative' | 'reroll';

const PIP_LAYOUT: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

const PURPOSE_KEYS: Record<DicePurpose, 'dice.attack' | 'dice.counter' | 'dice.initiative' | 'dice.reroll'> = {
  attack: 'dice.attack',
  counter: 'dice.counter',
  initiative: 'dice.initiative',
  reroll: 'dice.reroll',
};

/**
 * Rotación final del cubo para que la cara del valor quede mirando al frente.
 * Las caras se montan como: 1 frente, 6 atrás, 2 derecha, 5 izquierda,
 * 3 arriba y 4 abajo (opuestas suman 7).
 */
const SETTLE_ROTATION: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 0, ry: -90 },
  3: { rx: -90, ry: 0 },
  4: { rx: 90, ry: 0 },
  5: { rx: 0, ry: 90 },
  6: { rx: 0, ry: 180 },
};

interface DieFace {
  value: number;
  cells: number[];
}

const FACES: DieFace[] = [1, 2, 3, 4, 5, 6].map((value) => ({
  value,
  cells: PIP_LAYOUT[value] ?? [],
}));

@Component({
  selector: 'app-dice-roller',
  standalone: true,
  template: `
    @if (value() !== null) {
      <div
        class="dice-roller flex items-center gap-5 rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-2"
        [class.dice-roller--compact]="compact()"
      >
        <div
          class="dice-stage"
          role="img"
          [attr.aria-label]="
            rolling() ? i18n.t('dice.rollingAria') : i18n.t('dice.resultAria', { value: value() })
          "
          [style.--settle-rx]="settleRx()"
          [style.--settle-ry]="settleRy()"
        >
          <span class="dice-shadow" [class.dice-shadow--rolling]="rolling()"></span>
          <div class="dice-lift" [class.dice-lift--rolling]="rolling()">
            <div class="die-tilt">
              <div
                class="die-cube"
                [class.die-cube--rolling]="rolling()"
                [style.transform]="cubeTransform()"
              >
                @for (face of faces; track face.value) {
                  <div class="die-face" [attr.data-face]="face.value">
                    @for (cell of cells; track cell) {
                      <span
                        class="die-pip"
                        [style.visibility]="face.cells.includes(cell) ? 'visible' : 'hidden'"
                      ></span>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
        <div class="dice-roller__readout">
          <div class="dice-roller__label text-[10px] uppercase tracking-[0.18em] text-slate-400">{{ label() }}</div>
          @if (rolling()) {
            <div class="dice-value dice-value--pending" aria-hidden="true">···</div>
          } @else {
            <div class="dice-value dice-value--landed" aria-live="polite">{{ value() }}</div>
          }
        </div>
      </div>
    }
  `,
})
export class DiceRollerComponent {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly value = input<number | null>(null);
  readonly purpose = input<DicePurpose>('attack');
  readonly seq = input(0);
  readonly compact = input(false);

  protected readonly faces = FACES;
  protected readonly cells = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly rolling = signal(false);
  protected readonly label = computed(() => this.i18n.t(PURPOSE_KEYS[this.purpose()]));

  protected readonly settleRx = computed(
    () => `${SETTLE_ROTATION[this.value() ?? 1]?.rx ?? 0}deg`,
  );
  protected readonly settleRy = computed(
    () => `${SETTLE_ROTATION[this.value() ?? 1]?.ry ?? 0}deg`,
  );
  protected readonly cubeTransform = computed(
    () => `rotateX(${this.settleRx()}) rotateY(${this.settleRy()})`,
  );

  private readonly destroyRef = inject(DestroyRef);
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private rollTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const sequence = this.seq();
      if (sequence <= 0) return;
      if (untracked(this.value) === null) return;

      this.clearTimers();
      this.rolling.set(false);
      this.startTimer = setTimeout(() => {
        this.startTimer = null;
        this.rolling.set(true);
        this.audio.playSfx('dice-roll');
        this.rollTimer = setTimeout(() => {
          this.rollTimer = null;
          this.rolling.set(false);
          this.audio.playSfx('dice-land');
        }, this.rollDuration());
      }, DICE_START_DELAY_MS);
    });

    this.destroyRef.onDestroy(() => this.clearTimers());
  }

  private rollDuration(): number {
    return this.prefersReducedMotion() ? DICE_REDUCED_ROLL_MS : DICE_ROLL_MS;
  }

  private clearTimers(): void {
    if (this.startTimer) clearTimeout(this.startTimer);
    if (this.rollTimer) clearTimeout(this.rollTimer);
    this.startTimer = null;
    this.rollTimer = null;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}

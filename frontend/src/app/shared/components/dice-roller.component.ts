import { Component, computed, effect, input, signal } from '@angular/core';

export type DicePurpose = 'attack' | 'counter' | 'initiative' | 'reroll';

const PIP_LAYOUT: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};

const PURPOSE_LABELS: Record<DicePurpose, string> = {
  attack: 'Dado de ataque',
  counter: 'Contraataque',
  initiative: 'Iniciativa',
  reroll: 'Dado repetido',
};

@Component({
  selector: 'app-dice-roller',
  standalone: true,
  template: `
    @if (value() !== null) {
      <div class="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/70 px-3 py-2">
        <div class="die-face" [class.dice-roll]="rolling()">
          @for (cell of cells; track cell) {
            <span class="die-pip" [style.visibility]="pips().includes(cell) ? 'visible' : 'hidden'"></span>
          }
        </div>
        <div>
          <div class="text-[10px] uppercase tracking-[0.18em] text-slate-400">{{ label() }}</div>
          <div class="text-2xl font-black leading-none text-white">{{ value() }}</div>
        </div>
      </div>
    }
  `,
})
export class DiceRollerComponent {
  readonly value = input<number | null>(null);
  readonly purpose = input<DicePurpose>('attack');
  readonly seq = input(0);

  protected readonly cells = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly rolling = signal(false);
  protected readonly pips = computed(() => PIP_LAYOUT[this.value() ?? 0] ?? []);
  protected readonly label = computed(() => PURPOSE_LABELS[this.purpose()]);

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const sequence = this.seq();
      if (sequence <= 0) return;
      if (this.timer) clearTimeout(this.timer);
      this.rolling.set(false);
      this.timer = setTimeout(() => {
        this.rolling.set(true);
        this.timer = setTimeout(() => this.rolling.set(false), 620);
      }, 10);
    });
  }
}

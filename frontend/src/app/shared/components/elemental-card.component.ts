import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import type { CardInstance } from '@shared/models/card.model';
import { themeFor } from '../../core/element-theme';
import type { HpFx } from '../../core/animation';
import { ElementIconComponent } from './element-icon.component';

export type CardSelectionState =
  | 'attacker'
  | 'target'
  | 'swap'
  | 'rival-attacker'
  | 'rival-target'
  | 'rival-swap';

@Component({
  selector: 'app-elemental-card',
  standalone: true,
  imports: [ElementIconComponent, NgClass],
  template: `
    <div
      class="card-shell group relative select-none"
      [ngClass]="sizeClass()"
      [class.selectable]="selectable()"
      [class.selected]="selected()"
      [class.highlight]="highlight()"
      [class.dimmed]="dimmed() || isDead()"
      [class.attacker-selected]="isAttacker()"
      [class.target-selected]="isTarget()"
      [class.swap-selected]="isSwap()"
      [class.rival-selected]="isRival()"
      [class.target-valid]="targetable() && !isTarget()"
      [class.spawn-in]="spawn()"
      [attr.data-card-id]="card().instanceId"
      [attr.role]="selectable() ? 'button' : null"
      [attr.tabindex]="selectable() ? 0 : null"
      [attr.aria-label]="faceDown() ? 'Carta boca abajo' : definition().name"
      (click)="cardClick.emit(card())"
      (keydown.enter)="cardClick.emit(card())"
    >
      @if (faceDown()) {
        <div class="card-back flex h-full w-full flex-col items-center justify-center gap-2 rounded-[18px] border border-slate-600/60 shadow-xl">
          <app-element-icon element="rayo" [size]="40" class="card-back-sigil text-cyan-200" />
          <span class="text-[7px] font-bold tracking-[0.35em] text-slate-400">ELEMENTAL</span>
        </div>
      } @else {
        <div
          class="relative flex h-full w-full flex-col overflow-hidden rounded-[18px] border-2 bg-slate-950/90 px-2 py-2 sm:px-2.5 sm:py-2.5"
          [style.borderColor]="theme().color"
          [style.backgroundImage]="theme().gradient"
          [style.boxShadow]="selected() ? '0 0 0 2px ' + theme().color + ', 0 18px 40px -18px ' + theme().color : '0 14px 34px -20px rgba(0,0,0,.9)'"
        >
          <div class="flex items-start justify-between gap-1">
            <div class="flex min-w-0 items-center gap-1">
              <app-element-icon [element]="definition().element" [size]="14" [style.color]="theme().color" />
              <span class="line-clamp-2 text-[9px] font-bold leading-[1.05] text-slate-50 sm:text-[10px]">
                {{ definition().name }}
              </span>
            </div>
            <span
              class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-black"
              [style.borderColor]="theme().color"
              [style.color]="theme().color"
              [style.background]="theme().soft"
              title="Valoración"
            >
              {{ definition().val }}
            </span>
          </div>

          <div class="mt-1.5 flex items-end justify-between gap-1">
            <div class="relative">
              <div class="text-[7px] font-semibold uppercase tracking-[0.16em] text-slate-400">VID</div>
              <div
                class="flex items-baseline gap-0.5 transition-colors"
                [class.hp-dropping]="hpFx()"
              >
                <span class="text-xl font-black leading-none text-white sm:text-2xl">{{ displayHp() }}</span>
                <span class="text-[8px] font-medium text-slate-400">/{{ card().maxHp }}</span>
              </div>
            </div>
            <div class="text-right text-[8px] font-semibold leading-tight text-slate-300 sm:text-[9px]">
              <div>ATQ <span class="text-white">{{ atk() }}</span>@if (card().atkModifier !== 0) {<span class="text-rose-300"> ({{ card().atkModifier > 0 ? '+' : '' }}{{ card().atkModifier }})</span>}</div>
              <div>CA <span class="text-white">{{ ca() }}</span></div>
            </div>
          </div>

          <div class="mt-1.5 rounded-md border border-white/5 bg-slate-900/55 px-1.5 py-1">
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-[8px] font-bold sm:text-[9px]" [style.color]="theme().color">
                {{ abilityName() }}
              </span>
              <button
                type="button"
                class="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-white/20 text-[8px] font-black text-slate-300 transition hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300"
                [title]="abilityHint()"
                [attr.aria-label]="'Ver información completa de ' + definition().name"
                (click)="openInspect($event)"
                (keydown.enter)="openInspect($event)"
              >
                i
              </button>
            </div>
            <p class="line-clamp-2 text-[7px] leading-[1.15] text-slate-400 sm:text-[8px]">
              {{ abilityText() }}
            </p>
          </div>

          <div class="mt-auto flex items-center justify-between gap-1 pt-1">
            <div class="flex items-center gap-1">
              <span
                class="rounded-full px-1.5 py-0.5 text-[7px] font-bold sm:text-[8px]"
                [ngClass]="cdClass()"
                [title]="abilityHint()"
              >
                {{ cdLabel() }}
              </span>
              <button
                type="button"
                class="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[9px] font-black text-slate-300 transition hover:bg-white/10 focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300"
                [attr.aria-label]="'Girar la carta ' + definition().name"
                title="Girar carta"
                (click)="openInspect($event)"
                (keydown.enter)="openInspect($event)"
              >
                ↻
              </button>
            </div>
            <span class="text-[6px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[7px]">
              Elemental
            </span>
          </div>

          @if (card().actedThisTurn) {
            <div class="pointer-events-none absolute inset-0 flex items-start justify-end rounded-[16px] bg-slate-950/35 p-1.5">
              <span class="rounded-full bg-amber-300 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-slate-950">
                Agotada
              </span>
            </div>
          }

          @if (selectionBadge(); as badge) {
            <div class="selection-badge" [ngClass]="badgeClass()">
              {{ badge }}
            </div>
          }

          @if (hpFx(); as fx) {
            <div class="hp-penalty">-{{ fx.amount }}</div>
          }
        </div>
      }
    </div>
  `,
})
export class ElementalCardComponent {
  readonly card = input.required<CardInstance>();
  readonly compact = input(true);
  readonly faceDown = input(false);
  readonly selectable = input(false);
  readonly selected = input(false);
  readonly highlight = input(false);
  readonly dimmed = input(false);
  readonly targetable = input(false);
  readonly selection = input<CardSelectionState | null>(null);
  readonly hpFx = input<HpFx | null>(null);
  readonly spawn = input(false);

  readonly cardClick = output<CardInstance>();
  readonly inspect = output<CardInstance>();

  readonly sizeClass = computed(() =>
    this.compact()
      ? 'w-[96px] h-[142px] sm:w-[124px] sm:h-[180px]'
      : 'w-[150px] h-[216px] sm:w-[176px] sm:h-[252px]',
  );

  readonly definition = computed(() => this.card().definition);
  readonly theme = computed(() => themeFor(this.definition().element));
  readonly isDead = computed(() => this.card().currentHp <= 0);
  readonly atk = computed(() => Math.max(0, this.definition().atk + this.card().atkModifier));
  readonly ca = computed(() => Math.max(0, Math.ceil(this.atk() / 2)));

  private readonly shownHp = signal<number | null>(null);
  private hpTimer: ReturnType<typeof setTimeout> | null = null;

  readonly displayHp = computed(() => {
    const shown = this.shownHp();
    if (shown !== null) return shown;
    return this.hpFx()?.from ?? this.card().currentHp;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    effect(() => {
      const fx = this.hpFx();
      if (this.hpTimer) {
        clearTimeout(this.hpTimer);
        this.hpTimer = null;
      }
      if (!fx) {
        this.shownHp.set(null);
        return;
      }
      this.shownHp.set(fx.from);
      this.hpTimer = setTimeout(() => {
        this.shownHp.set(fx.to);
        this.hpTimer = null;
      }, 320);
    });
    destroyRef.onDestroy(() => {
      if (this.hpTimer) clearTimeout(this.hpTimer);
    });
  }

  readonly isAttacker = computed(
    () => this.selection() === 'attacker' || this.selection() === 'rival-attacker',
  );
  readonly isTarget = computed(
    () => this.selection() === 'target' || this.selection() === 'rival-target',
  );
  readonly isSwap = computed(
    () => this.selection() === 'swap' || this.selection() === 'rival-swap',
  );
  readonly isRival = computed(() => this.selection()?.startsWith('rival-') ?? false);

  readonly selectionBadge = computed<string | null>(() => {
    switch (this.selection()) {
      case 'attacker':
        return 'Atacante';
      case 'target':
        return 'Objetivo';
      case 'swap':
        return 'Cambio';
      case 'rival-attacker':
        return 'Rival ataca';
      case 'rival-target':
        return 'Objetivo rival';
      case 'rival-swap':
        return 'Rival cambia';
      default:
        return null;
    }
  });

  readonly badgeClass = computed(() => {
    switch (this.selection()) {
      case 'attacker':
        return 'selection-badge--cyan';
      case 'target':
        return 'selection-badge--rose';
      case 'swap':
        return 'selection-badge--amber';
      default:
        return 'selection-badge--violet';
    }
  });

  readonly abilityName = computed(
    () => this.definition().active?.name ?? this.definition().passive?.name ?? 'Arcoíris',
  );
  readonly abilityText = computed(
    () =>
      this.definition().active?.text ??
      this.definition().passive?.text ??
      'Carta especial sin habilidad. Pura fuerza primordial.',
  );

  readonly cdLabel = computed(() => {
    const card = this.card();
    const active = this.definition().active;
    if (!active) return 'Pasiva';
    if (card.cooldownRemaining > 0) return `CD ${card.cooldownRemaining}`;
    return 'Lista';
  });

  readonly cdClass = computed(() =>
    this.cdLabel().startsWith('CD')
      ? 'bg-amber-400/15 text-amber-300'
      : 'bg-emerald-400/15 text-emerald-300',
  );

  readonly abilityHint = computed(() => {
    const passive = this.definition().passive;
    const active = this.definition().active;
    return [passive?.text, active ? `${active.text} (CD 3)` : null].filter(Boolean).join(' ');
  });

  protected openInspect(event: Event): void {
    event.stopPropagation();
    this.inspect.emit(this.card());
  }
}

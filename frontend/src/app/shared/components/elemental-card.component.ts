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
import { cardArtFor } from '../../core/card-art';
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
          <div class="flex min-w-0 items-center gap-1">
            <app-element-icon [element]="definition().element" [size]="14" [style.color]="theme().color" />
            <span class="line-clamp-2 text-[9px] font-bold leading-[1.05] text-slate-50 sm:text-[10px]">
              {{ definition().name }}
            </span>
          </div>

          <div
            class="card-art mt-1 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-slate-950/45"
          >
            <img
              class="h-full w-full object-contain"
              [src]="art()"
              [alt]="definition().name"
              draggable="false"
              loading="lazy"
            />
          </div>

          <div class="mt-1 flex items-end justify-between gap-1">
            <div>
              <div class="text-[7px] font-semibold uppercase tracking-[0.16em] text-slate-400">VID</div>
              <div
                class="flex items-baseline gap-0.5 transition-colors"
                [class.hp-dropping]="hpFx()"
              >
                <span class="text-lg font-black leading-none text-white sm:text-xl">{{ displayHp() }}</span>
                <span class="text-[8px] font-medium text-slate-400">/{{ card().maxHp }}</span>
              </div>
            </div>
            <div class="text-right text-[8px] font-semibold leading-tight text-slate-300 sm:text-[9px]">
              <div>ATQ <span class="text-white">{{ atk() }}</span>@if (card().atkModifier !== 0) {<span class="text-rose-300"> ({{ card().atkModifier > 0 ? '+' : '' }}{{ card().atkModifier }})</span>}</div>
              <div>CA <span class="text-white">{{ ca() }}</span></div>
              <div>VAL <span class="font-black" [style.color]="theme().color">{{ definition().val }}</span></div>
            </div>
          </div>

          <div class="mt-1 flex items-center justify-between gap-1 border-t border-white/10 pt-1">
            <div class="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
              @if (definition().passive; as passive) {
                <span
                  class="ability-icon ability-icon--passive"
                  role="img"
                  [title]="'Pasiva · ' + passive.name + ' · ' + passive.text"
                  [attr.aria-label]="'Pasiva: ' + passive.name"
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 3l7 3v5c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
              }
              @if (definition().active; as active) {
                <span
                  class="ability-icon ability-icon--active"
                  role="img"
                  [title]="
                    card().cooldownRemaining > 0
                      ? 'Activa · ' + active.name + ' (CD ' + card().cooldownRemaining + ')'
                      : 'Activa · ' + active.name
                  "
                  [attr.aria-label]="'Activa: ' + active.name"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z" />
                  </svg>
                  @if (card().cooldownRemaining > 0) {
                    <span class="ability-icon__dot"></span>
                  }
                </span>
              }
            </div>
            <button
              type="button"
              class="detail-btn shrink-0"
              [attr.aria-label]="'Ver detalle de ' + definition().name"
              title="Ver detalle"
              (click)="openInspect($event)"
              (keydown.enter)="openInspect($event)"
            >
              i
            </button>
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

  readonly art = computed(() => cardArtFor(this.definition().element));

  protected openInspect(event: Event): void {
    event.stopPropagation();
    this.inspect.emit(this.card());
  }
}

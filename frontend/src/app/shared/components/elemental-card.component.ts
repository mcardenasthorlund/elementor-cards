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
import { abilityName, abilityText, cardName as translateCardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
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
  | 'rival-swap'
  | 'ability'
  | 'rival-ability';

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
      [class.attacker-selected]="isAttacker() || isAbility()"
      [class.target-selected]="isTarget()"
      [class.swap-selected]="isSwap()"
      [class.rival-selected]="isRival()"
      [class.target-valid]="targetable() && !isTarget()"
      [class.spawn-in]="spawn()"
      [attr.data-card-id]="card().instanceId"
      [attr.role]="selectable() ? 'button' : null"
      [attr.tabindex]="selectable() ? 0 : null"
      [attr.aria-label]="faceDown() ? i18n.t('card.faceDown') : displayName()"
      (click)="cardClick.emit(card())"
      (keydown.enter)="cardClick.emit(card())"
    >
      @if (faceDown()) {
        <div class="card-back flex h-full w-full flex-col items-center justify-center gap-2 rounded-[18px] border border-slate-600/60 shadow-xl">
          <app-element-icon element="rayo" [size]="40" class="card-back-sigil text-cyan-200" />
          <span class="text-[7px] font-bold tracking-[0.35em] text-slate-400">{{ i18n.t('card.elemental') }}</span>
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
                {{ displayName() }}
              </span>
              @if (definition().tier === 2) {
                <span class="shrink-0 rounded bg-orange-400/20 px-1 py-0.5 text-[7px] font-black text-orange-200">
                  {{ i18n.t('card.level2') }}
                </span>
              }
              @if (card().chainReady) {
                <span class="shrink-0 rounded bg-amber-400/20 px-1 py-0.5 text-[7px] font-black text-amber-200">
                  {{ i18n.t('card.chain') }}
                </span>
              }
            </div>
            <button
              type="button"
              class="detail-btn shrink-0"
              [attr.aria-label]="i18n.t('card.inspectAria', { name: displayName() })"
              [title]="i18n.t('card.inspectTitle')"
              (click)="openInspect($event)"
              (keydown.enter)="openInspect($event)"
            >
              i
            </button>
          </div>

          <div
            class="card-art mt-0.5 aspect-square w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-slate-950/45"
          >
            <img
              class="h-full w-full object-contain"
              [src]="art()"
              [alt]="displayName()"
              draggable="false"
              loading="lazy"
            />
          </div>

          <div class="mt-0.5 border-t border-white/10 pt-1">
            <div class="flex items-center justify-center gap-1">
              <span
                class="stat-circle stat-circle--atk"
                role="img"
                [title]="i18n.t('card.attackAria', { atk: atk() })"
                [attr.aria-label]="i18n.t('card.attackAria', { atk: atk() })"
              >
                <svg
                  class="stat-circle__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 17 19 5" />
                  <path d="M7.5 13.5 10.5 16.5" />
                  <path d="M6.5 17.5 4 20" />
                </svg>
                <span>{{ atk() }}</span>
              </span>
              <span
                class="stat-circle stat-circle--ca"
                role="img"
                [title]="i18n.t('card.caAria', { ca: ca() })"
                [attr.aria-label]="i18n.t('card.caAria', { ca: ca() })"
              >
                <svg
                  class="stat-circle__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 12a8 8 0 1 0 2.34-5.66" />
                  <path d="M4 4v4h4" />
                </svg>
                <span>{{ ca() }}</span>
              </span>
              <span
                class="stat-circle stat-circle--val"
                role="img"
                [title]="i18n.t('card.valueAria', { val: definition().val })"
                [attr.aria-label]="i18n.t('card.valueAria', { val: definition().val })"
              >
                <svg
                  class="stat-circle__icon"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9L12 3.5z" />
                </svg>
                <span>{{ definition().val }}</span>
              </span>
            </div>

            <div class="mt-0.5 flex items-center justify-between gap-1">
              <div
                class="flex items-baseline gap-0.5 transition-colors"
                [class.hp-dropping]="hpFx()"
              >
                <span class="text-[7px] font-semibold uppercase tracking-[0.14em] text-slate-400">{{ i18n.t('common.hp') }}</span>
                <span class="text-sm font-black leading-none text-white sm:text-base">{{ displayHp() }}</span>
                <span class="text-[8px] font-medium text-slate-400">/{{ card().maxHp }}</span>
              </div>

              <div class="flex items-center gap-1">
                @if (definition().passive; as passive) {
                  <span
                    class="ability-icon ability-icon--passive"
                    role="img"
                    [title]="passiveTitle()"
                    [attr.aria-label]="passiveAria()"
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
                    [title]="activeTitle()"
                    [attr.aria-label]="activeAria()"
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
            </div>
          </div>

          @if (card().actedThisTurn) {
            <div class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[16px] bg-slate-950/35 p-1.5">
              <span class="-rotate-6 rounded-full bg-amber-300 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-slate-950 shadow-lg">
                {{ i18n.t('card.exhausted') }}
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

          @if (isFrozen()) {
            <div class="freeze-overlay" aria-hidden="true">
              @for (spike of freezeSpikes; track spike) {
                <span
                  class="freeze-spike"
                  [style.left.%]="spike * 17 - 4"
                  [style.height.%]="62 + ((spike * 13) % 34)"
                  [style.animation-delay.ms]="spike * 35"
                ></span>
              }
              <span class="freeze-badge">{{ i18n.t('card.frozen') }}</span>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ElementalCardComponent {
  protected readonly i18n = inject(I18nService);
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
  readonly currentTurn = input(0);

  readonly cardClick = output<CardInstance>();
  readonly inspect = output<CardInstance>();

  readonly sizeClass = computed(() =>
    this.compact()
      ? 'card-size-compact'
      : 'w-[150px] h-[236px] sm:w-[176px] sm:h-[272px]',
  );

  readonly definition = computed(() => this.card().definition);
  readonly displayName = computed(() => translateCardName(this.i18n, this.definition()));
  readonly passiveTitle = computed(() => {
    const passive = this.definition().passive;
    if (!passive) return '';
    return this.i18n.t('card.passiveTitle', {
      name: abilityName(this.i18n, passive),
      text: abilityText(this.i18n, passive),
    });
  });
  readonly passiveAria = computed(() =>
    this.i18n.t('card.passiveAria', { name: abilityName(this.i18n, this.definition().passive) }),
  );
  readonly activeTitle = computed(() => {
    const active = this.definition().active;
    if (!active) return '';
    return this.card().cooldownRemaining > 0
      ? this.i18n.t('card.activeTitleCd', {
          name: abilityName(this.i18n, active),
          cd: this.card().cooldownRemaining,
        })
      : this.i18n.t('card.activeTitle', { name: abilityName(this.i18n, active) });
  });
  readonly activeAria = computed(() =>
    this.i18n.t('card.activeAria', { name: abilityName(this.i18n, this.definition().active) }),
  );
  readonly theme = computed(() => themeFor(this.definition().element));
  readonly isDead = computed(() => this.card().currentHp <= 0);
  readonly isFrozen = computed(
    () => (this.card().frozenUntilTurn ?? 0) > this.currentTurn(),
  );
  protected readonly freezeSpikes = [0, 1, 2, 3, 4, 5];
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
  readonly isAbility = computed(
    () => this.selection() === 'ability' || this.selection() === 'rival-ability',
  );
  readonly isRival = computed(() => this.selection()?.startsWith('rival-') ?? false);

  readonly selectionBadge = computed<string | null>(() => {
    switch (this.selection()) {
      case 'attacker':
        return this.i18n.t('card.selection.attacker');
      case 'target':
        return this.i18n.t('card.selection.target');
      case 'swap':
        return this.i18n.t('card.selection.swap');
      case 'ability':
        return this.i18n.t('card.selection.ability');
      case 'rival-attacker':
        return this.i18n.t('card.selection.rivalAttacker');
      case 'rival-target':
        return this.i18n.t('card.selection.rivalTarget');
      case 'rival-swap':
        return this.i18n.t('card.selection.rivalSwap');
      case 'rival-ability':
        return this.i18n.t('card.selection.rivalAbility');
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

  readonly art = computed(() => cardArtFor(this.definition()));

  protected openInspect(event: Event): void {
    event.stopPropagation();
    this.inspect.emit(this.card());
  }
}

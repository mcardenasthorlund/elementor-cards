import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import type { GamePhase, PlayerId } from '@shared/models/game-state.model';
import { computeCardSize, CARD_CHROME_HEIGHT, MAX_CARD_WIDTH } from '../../core/card-fit';
import type { HpFx } from '../../core/animation';
import { abilityName, cardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { EliminationSkullComponent } from '../../shared/components/elimination-skull.component';
import {
  ElementalCardComponent,
  type CardSelectionState,
} from '../../shared/components/elemental-card.component';

/** Datos comunes del modo local (PlayerState) y online (PlayerView). */
export interface PlayerPanelData {
  id: PlayerId;
  name: string;
  hp: number;
  maxHp?: number;
  field: CardInstance[];
  deck?: CardInstance[];
  deckCount?: number;
  activeUsedThisTurn?: boolean;
  eliminated?: boolean;
  placement?: number;
}

interface TriangleCardLayout {
  left: number;
  top: number;
  slotW: number;
  slotH: number;
  cardW: number;
  cardH: number;
}

@Component({
  selector: 'app-player-panel',
  standalone: true,
  imports: [ElementalCardComponent, EliminationSkullComponent],
  template: `
    <section
      class="glass flex h-full min-h-0 flex-col rounded-2xl px-3 py-2.5 transition"
      [class.player-panel--triangle]="layout() === 'triangle'"
      [class.player-panel--eliminated]="isEliminated()"
      [class.ring-1]="isCurrent() && phase() === 'PLAY'"
      [class.ring-cyan-300]="isCurrent() && phase() === 'PLAY'"
      [attr.data-player-panel]="player().id"
    >
      <div class="flex shrink-0 items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <div
            class="player-panel__avatar flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-black"
            [style.borderColor]="accent()"
            [style.color]="accent()"
            [style.background]="accentSoft()"
          >
            {{ player().id.slice(1) }}
          </div>
          <div class="min-w-0">
            <h2 class="truncate text-sm font-black text-white">{{ player().name }}</h2>
          </div>
        </div>
        <div class="player-panel__status flex items-center gap-2">
          @if (!isEliminated()) {
            @if (hasInitiative()) {
              <span class="player-panel__badge hidden rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-cyan-200 sm:inline">
                {{ i18n.t('common.initiative') }}
              </span>
            }
            @if (isCurrent() && phase() === 'PLAY') {
              <span class="player-panel__badge animate-pulse rounded-full bg-cyan-300 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-slate-950">
                {{ i18n.t('common.turn') }}
              </span>
            }
            <div class="text-right" [attr.data-player-hp]="player().id">
              <div class="text-[8px] uppercase tracking-widest text-slate-500">{{ i18n.t('player.hp') }}</div>
              <div class="text-lg font-black leading-none" [style.color]="hpColor()">
                {{ player().hp }}<span class="text-[9px] text-slate-500">/{{ maxHp() }}</span>
              </div>
            </div>
          }
        </div>
      </div>

      @if (!isEliminated()) {
        <div class="mt-1.5 h-1.5 w-full shrink-0 overflow-hidden rounded-full bg-slate-800">
          <div
            class="h-full rounded-full transition-all duration-500"
            [style.width.%]="hpPercent()"
            [style.background]="hpColor()"
          ></div>
        </div>
      }

      @if (isEliminated()) {
        <div class="player-panel__eliminated">
          <app-elimination-skull class="player-panel__skull" />
          <span class="player-panel__eliminated-label">
            {{ i18n.t('online.eliminated') }}
            @if (player().placement; as place) {
              <span class="player-panel__placement">· {{ i18n.t('online.placement', { place }) }}</span>
            }
          </span>
        </div>
      } @else {
      <div class="field-abilities" [class.field-abilities--side]="abilityLayout() === 'side'">
        <div
          #fieldRow
          class="field-row mt-2 flex min-h-0 flex-1 flex-nowrap items-center justify-center gap-2"
          [class.field-row--triangle]="layout() === 'triangle'"
          [class.field-row--right]="layout() === 'triangle' && triangleSide() === 'right'"
        >
        @for (card of player().field; track card.instanceId; let index = $index) {
          <div
            [class]="layout() === 'triangle' ? 'triangle-card' : 'flip-in'"
            [class.card-hidden]="hiddenIds().has(card.instanceId)"
            [class.triangle-card--active]="
              layout() === 'triangle' &&
              (selectionFor(card) !== null || isHighlighted(card) || isTargetable(card))
            "
            [style.left.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.left ?? 0) : null"
            [style.top.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.top ?? 0) : null"
            [style.width.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.slotW ?? 0) : null"
            [style.height.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.slotH ?? 0) : null"
            [style.z-index]="layout() === 'triangle' ? index + 1 : null"
            (mouseenter)="hoverCard.emit(card)"
            (mouseleave)="hoverCard.emit(null)"
          >
            <div
              [class.triangle-card__inner]="layout() === 'triangle'"
              [style.width.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.cardW ?? 0) : null"
              [style.height.px]="layout() === 'triangle' ? (triangleLayouts()[index]?.cardH ?? 0) : null"
              [style.--card-width]="layout() === 'triangle' ? (triangleLayouts()[index]?.cardW ?? 0) + 'px' : null"
              [style.--card-height]="layout() === 'triangle' ? (triangleLayouts()[index]?.cardH ?? 0) + 'px' : null"
            >
              <app-elemental-card
                [card]="card"
                [selectable]="isSelectable(card)"
                [selection]="selectionFor(card)"
                [targetable]="isTargetable(card)"
                [highlight]="isHighlighted(card)"
                [hpFx]="hpFxFor(card)"
                [spawn]="spawnIds().has(card.instanceId)"
                [currentTurn]="currentTurn()"
                (cardClick)="fieldCardClick.emit(card)"
                (inspect)="inspect.emit($event)"
              />
            </div>
          </div>
        } @empty {
          <div
            class="flex h-full min-h-[80px] w-full items-center justify-center rounded-2xl border border-dashed border-white/10 text-[11px] text-slate-600"
          >
            {{ i18n.t('player.noCards') }}
          </div>
        }
        </div>

        @if (showAbilities() && phase() === 'PLAY' && !pending() && activeCards().length > 0) {
          <div class="ability-row" [class.ability-row--side]="abilityLayout() === 'side'">
            @for (card of activeCards(); track card.instanceId) {
              <button
                type="button"
                class="ability-action"
                [class.ability-action--side]="abilityLayout() === 'side'"
                [attr.title]="abilityNameOf(card) + ' · ' + nameOf(card)"
                [attr.aria-label]="abilityNameOf(card) + ' · ' + nameOf(card)"
                (click)="useAbility.emit(card)"
              >
                @if (abilityLayout() === 'side') {
                  <span class="text-base leading-none" aria-hidden="true">⚡</span>
                } @else {
                  {{ abilityNameOf(card) }} · {{ nameOf(card) }}
                }
              </button>
            }
          </div>
        }
      </div>
      }
    </section>
  `,
})
export class PlayerPanelComponent {
  protected readonly i18n = inject(I18nService);
  readonly player = input.required<PlayerPanelData>();
  readonly isCurrent = input(false);
  readonly hasInitiative = input(false);
  readonly selectedAttackerId = input<string | null>(null);
  readonly abilityInstanceId = input<string | null>(null);
  readonly selectedIds = input<ReadonlySet<string>>(new Set<string>());
  readonly targetId = input<string | null>(null);
  readonly secondaryTargetId = input<string | null>(null);
  readonly selectionOwner = input<'self' | 'rival' | null>(null);
  readonly hpFx = input<HpFx[]>([]);
  readonly hiddenIds = input<ReadonlySet<string>>(new Set());
  readonly spawnIds = input<ReadonlySet<string>>(new Set());
  readonly pending = input(false);
  readonly phase = input<GamePhase>('PREPARE');
  readonly targetableIds = input<ReadonlySet<string>>(new Set<string>());
  readonly showAbilities = input(true);
  readonly controllable = input(true);
  readonly swapMode = input(false);
  readonly currentTurn = input(0);
  /** `row` para los paneles normales; `triangle` para los rivales del Royale. */
  readonly layout = input<'row' | 'triangle'>('row');
  readonly triangleSide = input<'left' | 'right'>('left');
  /** `row` deja las habilidades debajo; `side` las lleva a una barra lateral compacta. */
  readonly abilityLayout = input<'row' | 'side'>('row');
  readonly triangleLayouts = signal<TriangleCardLayout[]>([]);

  readonly fieldCardClick = output<CardInstance>();
  readonly useAbility = output<CardInstance>();
  readonly inspect = output<CardInstance>();
  readonly hoverCard = output<CardInstance | null>();

  readonly isEliminated = computed(() => this.player().eliminated === true);
  readonly maxHp = computed(() => this.player().maxHp ?? 10);
  readonly hpPercent = computed(() =>
    Math.max(0, Math.min(100, (this.player().hp / this.maxHp()) * 100)),
  );
  readonly hpColor = computed(() => {
    const pct = this.hpPercent();
    if (pct > 60) return '#34d399';
    if (pct > 30) return '#fbbf24';
    return '#fb7185';
  });
  readonly accent = computed(() => {
    if (this.player().id === 'P1') return '#67e8f9';
    if (this.player().id === 'P3') return '#fcd34d';
    if (this.player().id === 'P4') return '#fda4af';
    return '#c4b5fd';
  });
  readonly accentSoft = computed(() => {
    if (this.player().id === 'P1') return 'rgba(103,232,249,.12)';
    if (this.player().id === 'P3') return 'rgba(252,211,77,.12)';
    if (this.player().id === 'P4') return 'rgba(253,164,175,.12)';
    return 'rgba(196,181,253,.12)';
  });

  readonly activeCards = computed(() => {
    if (this.isEliminated() || this.player().activeUsedThisTurn) return [];
    return this.player().field.filter(
      (card) =>
        card.currentHp > 0 &&
        !this.isFrozen(card) &&
        card.cooldownRemaining === 0 &&
        card.definition.active?.timing === 'active',
    );
  });

  isFrozen(card: CardInstance): boolean {
    return (card.frozenUntilTurn ?? 0) > this.currentTurn();
  }

  private readonly fieldRow = viewChild<ElementRef<HTMLElement>>('fieldRow');
  private readonly destroyRef = inject(DestroyRef);
  private observer: ResizeObserver | null = null;
  private fitFrame: number | null = null;

  constructor() {
    afterNextRender(() => {
      const element = this.fieldRow()?.nativeElement;
      if (!element || typeof ResizeObserver === 'undefined') return;
      this.observer = new ResizeObserver(() => this.scheduleFit());
      this.observer.observe(element);
      this.destroyRef.onDestroy(() => {
        this.observer?.disconnect();
        this.observer = null;
        if (this.fitFrame !== null) cancelAnimationFrame(this.fitFrame);
      });
      this.scheduleFit();
    });

    effect(() => {
      // Recalcula cuando entra o sale una carta, o cambia el modo de layout.
      this.player().field.length;
      this.layout();
      this.triangleSide();
      this.scheduleFit();
    });
  }

  private scheduleFit(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    if (this.fitFrame !== null) return;
    this.fitFrame = requestAnimationFrame(() => {
      this.fitFrame = null;
      this.fitCards();
    });
  }

  private fitCards(): void {
    const element = this.fieldRow()?.nativeElement;
    if (!element) return;
    if (this.layout() === 'triangle') {
      this.fitTriangleCards(element);
      return;
    }
    const count = this.player().field.length;
    if (count === 0) {
      element.style.removeProperty('--card-width');
      element.style.removeProperty('--card-height');
      return;
    }

    const rect = element.getBoundingClientRect();
    const gap = Number.parseFloat(getComputedStyle(element).columnGap || '8') || 8;
    const size = computeCardSize(rect.width, rect.height, count, gap);
    element.style.setProperty('--card-width', `${size.width}px`);
    element.style.setProperty('--card-height', `${size.height}px`);
  }

  /**
   * Coloca las cartas en escalera diagonal, sin rotarlas ni solaparlas.
   * Cada carta sube un poco respecto a la anterior para dibujar el lado
   * del triángulo manteniendo la orientación vertical. El grupo se centra
   * verticalmente en el área de cartas.
   */
  private fitTriangleCards(element: HTMLElement): void {
    const count = this.player().field.length;
    if (count === 0) return;

    const rect = element.getBoundingClientRect();
    const width = Math.max(0, rect.width);
    const height = Math.max(0, rect.height);
    const gap = 6;
    // Las cartas crecen con el espacio disponible; el ancho total siempre
    // queda dentro del panel y la separación fija evita solapes.
    const maxWidthByRow = (width - gap * (count - 1)) / count;
    const maxWidthByHeight = height - CARD_CHROME_HEIGHT;
    let cardWidth = Math.min(maxWidthByRow, maxWidthByHeight, MAX_CARD_WIDTH);
    cardWidth = Math.max(26, Math.floor(cardWidth));

    const cardHeight = cardWidth + CARD_CHROME_HEIGHT;
    const stepX = cardWidth + gap;
    const maxStagger = Math.min(26, Math.round(cardWidth * 0.16));
    const stagger = count > 1
      ? Math.max(0, Math.min(maxStagger, (height - cardHeight) / (count - 1)))
      : 0;
    // El grupo completo se centra en vertical: mismos márgenes arriba y abajo.
    const groupHeight = cardHeight + (count - 1) * stagger;
    const baseTop = Math.max(0, (height - groupHeight) / 2);
    const right = this.triangleSide() === 'right';

    this.triangleLayouts.set(
      Array.from({ length: count }, (_, index) => ({
        left: right
          ? Math.max(0, width - cardWidth) - index * stepX
          : index * stepX,
        top: baseTop + (count - 1 - index) * stagger,
        slotW: cardWidth,
        slotH: cardHeight,
        cardW: cardWidth,
        cardH: cardHeight,
      })),
    );
  }

  isSelectable(card: CardInstance): boolean {
    if (this.isEliminated() || this.pending() || this.phase() !== 'PLAY') return false;
    if (card.currentHp <= 0) return false;
    if (this.swapMode()) return this.controllable() && this.isCurrent() && !this.isFrozen(card);
    if (this.isCurrent()) {
      return this.controllable() && !card.actedThisTurn && !this.isFrozen(card);
    }
    return this.targetableIds().has(card.instanceId);
  }

  isHighlighted(card: CardInstance): boolean {
    if (
      this.isEliminated() ||
      !this.controllable() ||
      !this.isCurrent() ||
      this.phase() !== 'PLAY' ||
      this.pending()
    ) {
      return false;
    }
    if (card.currentHp <= 0) return false;
    if (this.swapMode()) return false;
    if (this.selectedAttackerId() || this.selectedIds().size > 0 || this.targetId()) {
      return false;
    }
    return !card.actedThisTurn;
  }

  isTargetable(card: CardInstance): boolean {
    return (
      !this.isEliminated() &&
      this.targetableIds().has(card.instanceId) &&
      card.instanceId !== this.targetId() &&
      card.instanceId !== this.secondaryTargetId()
    );
  }

  hpFxFor(card: CardInstance): HpFx | null {
    return this.hpFx().find((fx) => fx.instanceId === card.instanceId) ?? null;
  }

  selectionFor(card: CardInstance): CardSelectionState | null {
    if (card.instanceId === this.abilityInstanceId()) {
      return this.selectionOwner() === 'rival' ? 'rival-ability' : 'ability';
    }
    if (card.instanceId === this.selectedAttackerId()) {
      return this.selectionOwner() === 'rival' ? 'rival-attacker' : 'attacker';
    }
    if (card.instanceId === this.targetId() || card.instanceId === this.secondaryTargetId()) {
      return this.selectionOwner() === 'rival' ? 'rival-target' : 'target';
    }
    if (this.selectedIds().has(card.instanceId)) {
      return this.selectionOwner() === 'rival' ? 'rival-swap' : 'swap';
    }
    return null;
  }

  protected abilityNameOf(card: CardInstance): string {
    return abilityName(this.i18n, card.definition.active);
  }

  protected nameOf(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }
}

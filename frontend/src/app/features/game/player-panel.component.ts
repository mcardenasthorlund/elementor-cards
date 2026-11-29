import { Component, computed, input, output } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import type { GamePhase, PlayerId } from '@shared/models/game-state.model';
import { getCardDefinition } from '@shared/data/cards.catalog';
import { ElementalCardComponent } from '../../shared/components/elemental-card.component';

/** Datos comunes del modo local (PlayerState) y online (PlayerView). */
export interface PlayerPanelData {
  id: PlayerId;
  name: string;
  hp: number;
  hand: CardInstance[];
  handCount?: number;
  activeDeck?: CardInstance[];
  activeDeckCount?: number;
  usedDeck?: CardInstance[];
  usedDeckCount?: number;
  field: CardInstance[];
}

@Component({
  selector: 'app-player-panel',
  standalone: true,
  imports: [ElementalCardComponent],
  template: `
    <section
      class="glass rounded-2xl px-3 py-2.5 transition"
      [class.ring-1]="isCurrent() && phase() === 'COMBAT'"
      [class.ring-cyan-300]="isCurrent() && phase() === 'COMBAT'"
      [attr.data-player-panel]="player().id"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <div
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-black"
            [style.borderColor]="accent()"
            [style.color]="accent()"
            [style.background]="accentSoft()"
          >
            {{ player().id === 'P1' ? '1' : '2' }}
          </div>
          <div class="min-w-0">
            <h2 class="truncate text-sm font-black text-white">{{ player().name }}</h2>
            <div class="flex flex-wrap items-center gap-1 text-[9px] font-semibold text-slate-400">
              <span>Mano {{ handCount() }}</span>
              <span class="text-slate-600">·</span>
              <span>Mazo {{ activeDeckCount() }}</span>
              <span class="text-slate-600">·</span>
              <span>Usadas {{ usedDeckCount() }}</span>
            </div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          @if (hasInitiative()) {
            <span class="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wider text-cyan-200">
              Iniciativa
            </span>
          }
          @if (isCurrent() && phase() === 'COMBAT') {
            <span class="animate-pulse rounded-full bg-cyan-300 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-slate-950">
              Turno
            </span>
          }
          <div class="text-right" [attr.data-player-hp]="player().id">
            <div class="text-[8px] uppercase tracking-widest text-slate-500">Vida</div>
            <div class="text-lg font-black leading-none" [style.color]="hpColor()">
              {{ player().hp }}<span class="text-[9px] text-slate-500">/30</span>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          class="h-full rounded-full transition-all duration-500"
          [style.width.%]="hpPercent()"
          [style.background]="hpColor()"
        ></div>
      </div>

      <div class="field-row mt-2 flex flex-wrap justify-center gap-1.5 sm:gap-2">
        @for (card of player().field; track card.instanceId) {
          <div class="flip-in">
            <app-elemental-card
              [card]="card"
              [selectable]="isSelectable(card)"
              [selected]="selectedAttackerId() === card.instanceId"
              [highlight]="controllable() && isCurrent() && phase() === 'COMBAT' && !pending() && card.currentHp > 0 && !card.attackedThisRound"
              (cardClick)="fieldCardClick.emit(card)"
              (inspect)="inspect.emit($event)"
            />
          </div>
        } @empty {
          <div
            class="flex h-[142px] w-full items-center justify-center rounded-2xl border border-dashed border-white/10 text-[11px] text-slate-600 sm:h-[180px]"
          >
            Sin cartas en el campo
          </div>
        }
      </div>

      @if (showAbilities() && phase() === 'COMBAT' && !pending() && activeCards().length > 0) {
        <div class="mt-1.5 flex flex-wrap justify-center gap-1.5">
          @for (card of activeCards(); track card.instanceId) {
            <button
              type="button"
              class="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-200 transition hover:bg-emerald-400/20"
              (click)="useAbility.emit(card)"
            >
              {{ abilityName(card) }} · {{ cardName(card) }}
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class PlayerPanelComponent {
  readonly player = input.required<PlayerPanelData>();
  readonly isCurrent = input(false);
  readonly hasInitiative = input(false);
  readonly currentAttackerId = input<PlayerId | null>(null);
  readonly selectedAttackerId = input<string | null>(null);
  readonly pending = input(false);
  readonly phase = input<GamePhase>('PREPARE');
  readonly targetableIds = input<ReadonlySet<string>>(new Set<string>());
  readonly showAbilities = input(true);
  readonly controllable = input(true);

  readonly fieldCardClick = output<CardInstance>();
  readonly useAbility = output<CardInstance>();
  readonly inspect = output<CardInstance>();

  readonly hpPercent = computed(() => Math.max(0, Math.min(100, (this.player().hp / 30) * 100)));
  readonly handCount = computed(() => this.player().handCount ?? this.player().hand.length);
  readonly activeDeckCount = computed(
    () => this.player().activeDeckCount ?? this.player().activeDeck?.length ?? 0,
  );
  readonly usedDeckCount = computed(
    () => this.player().usedDeckCount ?? this.player().usedDeck?.length ?? 0,
  );
  readonly hpColor = computed(() => {
    const pct = this.hpPercent();
    if (pct > 60) return '#34d399';
    if (pct > 30) return '#fbbf24';
    return '#fb7185';
  });
  readonly accent = computed(() => (this.player().id === 'P1' ? '#67e8f9' : '#c4b5fd'));
  readonly accentSoft = computed(() =>
    this.player().id === 'P1' ? 'rgba(103,232,249,.12)' : 'rgba(196,181,253,.12)',
  );

  readonly activeCards = computed(() =>
    this.player().field.filter((card) => {
      if (card.currentHp <= 0 || card.cooldownRemaining > 0 || card.abilityUsedThisRound) return false;
      return getCardDefinition(card.cardId).ability.timing === 'active';
    }),
  );

  isSelectable(card: CardInstance): boolean {
    if (this.pending() || this.phase() !== 'COMBAT') return false;
    if (card.currentHp <= 0) return false;
    if (this.player().id === this.currentAttackerId()) {
      return this.controllable() && !card.attackedThisRound;
    }
    return this.targetableIds().has(card.instanceId);
  }

  protected cardName(card: CardInstance): string {
    return getCardDefinition(card.cardId).name;
  }

  protected abilityName(card: CardInstance): string {
    return getCardDefinition(card.cardId).ability.name;
  }
}

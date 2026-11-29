import { Component, computed, effect, input, output, signal } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import type { PlayerId } from '@shared/models/game-state.model';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { ElementalCardComponent } from '../../shared/components/elemental-card.component';

/** Datos comunes del modo local (PlayerState) y online (PlayerView). */
export interface PreparationPlayerData {
  id: PlayerId;
  name: string;
  hp: number;
  hand: CardInstance[];
  activeDeck?: CardInstance[];
  activeDeckCount?: number;
  usedDeck?: CardInstance[];
  usedDeckCount?: number;
  mulliganUsed: boolean;
  ready: boolean;
}

type PrepStep = 'change' | 'deploy';

@Component({
  selector: 'app-preparation',
  standalone: true,
  imports: [CardInspectComponent, ElementalCardComponent],
  template: `
    <section class="fade-in flex min-h-[calc(100dvh-24px)] flex-col">
      <header class="glass rounded-2xl px-4 py-3">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">Preparación</div>
            <h1 class="truncate text-xl font-black text-white sm:text-2xl">{{ player().name }}</h1>
          </div>
          <div class="flex items-center gap-4 text-right">
            <div>
              <div class="text-[9px] uppercase tracking-widest text-slate-400">Vida</div>
              <div class="text-xl font-black text-emerald-300">{{ player().hp }}</div>
            </div>
            <div class="text-[10px] leading-tight text-slate-400">
              <div>Mazo {{ activeDeckCount() }}</div>
              <div>Usadas {{ usedDeckCount() }}</div>
            </div>
          </div>
        </div>
        @if (roomCode(); as code) {
          <div class="mt-2 flex items-center justify-between border-t border-white/5 pt-2">
            <span class="font-mono text-[10px] font-bold tracking-[0.18em] text-violet-300">Sala {{ code }}</span>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-bold text-slate-300 transition hover:bg-white/10"
              (click)="leaveRoom.emit()"
            >
              Salir de la sala
            </button>
          </div>
        }
      </header>

      <div class="mt-3 flex flex-1 flex-col">
        <div class="mb-2 flex items-center justify-between gap-3">
          <div>
            <div class="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              {{ step() === 'change' ? 'Fase 1 · Canalizacion' : 'Fase 2 · Despliegue' }}
            </div>
            <p class="mt-0.5 max-w-md text-xs leading-snug text-slate-400">
              @if (step() === 'change') {
                Puedes devolver hasta 3 cartas al mazo, barajar y robar la misma cantidad. Es opcional.
              } @else {
                Elige entre 1 y 3 cartas para desplegarlas boca abajo. El rival no verá cuáles son.
              }
            </p>
          </div>
          <span class="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-bold text-slate-300">
            {{ selected().size }}/3
          </span>
        </div>

        <div class="battlefield flex flex-1 items-center justify-center rounded-2xl border border-white/10 px-2 py-5">
          <div class="grid w-full max-w-md grid-cols-3 justify-items-center gap-2 sm:gap-3">
            @for (card of player().hand; track card.instanceId) {
              <app-elemental-card
                [card]="card"
                [selectable]="true"
                [selected]="selected().has(card.instanceId)"
                (cardClick)="toggle(card)"
                (inspect)="inspectCard.set($event)"
              />
            } @empty {
              <p class="col-span-3 py-10 text-center text-sm text-slate-500">No quedan cartas en la mano.</p>
            }
          </div>
        </div>

        <div class="glass-soft mt-3 rounded-2xl px-3 py-3">
          @if (step() === 'change') {
            <div class="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                class="flex-1 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="selected().size === 0"
                (click)="changeSelected()"
              >
                Cambiar {{ selected().size }} carta{{ selected().size === 1 ? '' : 's' }}
              </button>
              <button
                type="button"
                class="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
                (click)="skipChange()"
              >
                No cambiar cartas
              </button>
            </div>
            <p class="mt-2 text-center text-[10px] text-slate-500">Toca una carta para seleccionarla.</p>
          } @else {
            <button
              type="button"
              class="w-full rounded-xl bg-emerald-400 px-4 py-3.5 text-sm font-black text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="selected().size < 1 || selected().size > 3"
              (click)="confirmDeploy()"
            >
              Confirmar jugada · desplegar {{ selected().size }} carta{{ selected().size === 1 ? '' : 's' }}
            </button>
            <p class="mt-2 text-center text-[10px] text-slate-500">
              Debes desplegar al menos 1 carta y como máximo 3.
            </p>
          }
        </div>
      </div>
    </section>

    <app-card-inspect [card]="inspectCard()" (close)="inspectCard.set(null)" />
  `,
})
export class PreparationComponent {
  readonly player = input.required<PreparationPlayerData>();
  readonly roomCode = input<string | null>(null);
  readonly mulligan = output<string[]>();
  readonly skipMulligan = output<void>();
  readonly deploy = output<string[]>();
  readonly leaveRoom = output<void>();

  protected readonly step = signal<PrepStep>('change');
  protected readonly selected = signal<ReadonlySet<string>>(new Set<string>());
  protected readonly inspectCard = signal<CardInstance | null>(null);
  readonly activeDeckCount = computed(
    () => this.player().activeDeckCount ?? this.player().activeDeck?.length ?? 0,
  );
  readonly usedDeckCount = computed(
    () => this.player().usedDeckCount ?? this.player().usedDeck?.length ?? 0,
  );

  private lastKey = '';

  constructor() {
    effect(() => {
      const player = this.player();
      const key = `${player.id}:${player.mulliganUsed}:${player.ready}:${player.hand.length}`;
      if (key === this.lastKey) return;
      this.lastKey = key;
      this.step.set(player.mulliganUsed ? 'deploy' : 'change');
      this.selected.set(new Set<string>());
    });
  }

  protected toggle(card: CardInstance): void {
    const next = new Set(this.selected());
    if (next.has(card.instanceId)) {
      next.delete(card.instanceId);
    } else {
      if (next.size >= 3) return;
      next.add(card.instanceId);
    }
    this.selected.set(next);
  }

  protected changeSelected(): void {
    const ids = [...this.selected()];
    if (ids.length === 0) return;
    this.mulligan.emit(ids);
    this.selected.set(new Set<string>());
    this.step.set('deploy');
  }

  protected skipChange(): void {
    this.skipMulligan.emit();
    this.selected.set(new Set<string>());
    this.step.set('deploy');
  }

  protected confirmDeploy(): void {
    const ids = [...this.selected()];
    if (ids.length < 1 || ids.length > 3) return;
    this.deploy.emit(ids);
    this.selected.set(new Set<string>());
  }
}

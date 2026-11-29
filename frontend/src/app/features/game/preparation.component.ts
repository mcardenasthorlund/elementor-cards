import { Component, computed, input, output, signal } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import type { PlayerId } from '@shared/models/game-state.model';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { ElementalCardComponent } from '../../shared/components/elemental-card.component';

/** Datos comunes del modo local (PlayerState) y online (PlayerView). */
export interface PreparationPlayerData {
  id: PlayerId;
  name: string;
  hp: number;
  field: CardInstance[];
  deckCount?: number;
  deck?: CardInstance[];
  mulliganUsed: boolean;
  ready: boolean;
}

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
              <div class="text-xl font-black text-emerald-300">{{ player().hp }}<span class="text-[10px] text-slate-500">/10</span></div>
            </div>
            <div class="text-[10px] leading-tight text-slate-400">
              <div>Mazo {{ deckCount() }}</div>
              <div>Campo 3</div>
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
              Tus 3 cartas iniciales
            </div>
            <p class="mt-0.5 max-w-md text-xs leading-snug text-slate-400">
              Puedes cambiar entre 1 y 3 cartas una sola vez. Las cartas nuevas salen del mazo y el resto
              queda barajado.
            </p>
          </div>
          <span class="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-bold text-slate-300">
            {{ selected().size }}/3
          </span>
        </div>

        <div class="battlefield flex flex-1 items-center justify-center rounded-2xl border border-white/10 px-2 py-5">
          <div class="grid w-full max-w-md grid-cols-3 justify-items-center gap-2 sm:gap-3">
            @for (card of player().field; track card.instanceId) {
              <app-elemental-card
                [card]="card"
                [selectable]="!player().ready && !player().mulliganUsed"
                [selected]="selected().has(card.instanceId)"
                (cardClick)="toggle(card)"
                (inspect)="inspectCard.set($event)"
              />
            } @empty {
              <p class="col-span-3 py-10 text-center text-sm text-slate-500">No hay cartas en la mesa.</p>
            }
          </div>
        </div>

        <div class="glass-soft mt-3 rounded-2xl px-3 py-3">
          @if (player().ready) {
            <p class="text-center text-sm font-bold text-emerald-300">Preparación confirmada. Esperando al rival…</p>
          } @else {
            <div class="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                class="flex-1 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="selected().size === 0"
                (click)="confirm()"
              >
                Cambiar {{ selected().size }} y confirmar
              </button>
              <button
                type="button"
                class="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-slate-200 transition hover:bg-white/10"
                (click)="confirmWithoutChanges()"
              >
                Confirmar sin cambios
              </button>
            </div>
            <p class="mt-2 text-center text-[10px] text-slate-500">
              Toca una carta para seleccionarla. Al confirmar se revela la mesa.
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
  readonly prepare = output<string[]>();
  readonly leaveRoom = output<void>();

  protected readonly selected = signal<ReadonlySet<string>>(new Set<string>());
  protected readonly inspectCard = signal<CardInstance | null>(null);
  readonly deckCount = computed(
    () => this.player().deckCount ?? this.player().deck?.length ?? 0,
  );

  protected toggle(card: CardInstance): void {
    if (this.player().ready || this.player().mulliganUsed) return;
    const next = new Set(this.selected());
    if (next.has(card.instanceId)) {
      next.delete(card.instanceId);
    } else {
      if (next.size >= 3) return;
      next.add(card.instanceId);
    }
    this.selected.set(next);
  }

  protected confirm(): void {
    const ids = [...this.selected()];
    if (ids.length === 0) return;
    this.prepare.emit(ids);
    this.selected.set(new Set<string>());
  }

  protected confirmWithoutChanges(): void {
    this.prepare.emit([]);
    this.selected.set(new Set<string>());
  }
}

import { Component, HostListener, input, output, signal } from '@angular/core';
import type { CardInstance, Element } from '@shared/models/card.model';
import { ELEMENT_LABELS } from '@shared/models/card.model';
import type { PlayerId } from '@shared/models/game-state.model';

const DEBUG_ELEMENTS: ReadonlyArray<{ value: Element; label: string }> = (
  ['agua', 'fuego', 'luz', 'oscuridad', 'hielo', 'viento', 'tierra', 'gravedad', 'rayo'] as const
).map((value) => ({ value, label: ELEMENT_LABELS[value] }));

export interface DebugPlayer {
  id: PlayerId;
  name: string;
  hp: number;
  field: CardInstance[];
}

@Component({
  selector: 'app-debug-menu',
  standalone: true,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[115] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
        (click)="close.emit()"
      >
        <div
          class="fade-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-fuchsia-400/30 bg-slate-950/97 p-4 shadow-2xl sm:p-5"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
                Superadmin
              </p>
              <h2 class="text-lg font-black text-white">Herramientas de prueba</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              (click)="close.emit()"
            >
              Cerrar
            </button>
          </div>

          <button
            type="button"
            class="mt-4 w-full rounded-xl border border-rose-300/25 bg-rose-400/10 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20"
            (click)="setLife.emit()"
          >
            Poner a ambos a 4 de vida
          </button>

          <div class="mt-3 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/[0.06] p-3">
            <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-fuchsia-300">
              Cambio por elemento
            </p>
            <p class="mt-1 text-[9px] leading-snug text-slate-500">
              Elegí qué carta entra al pulsar “Cambiar” en una carta de la mesa.
            </p>
            <div class="mt-2 grid grid-cols-3 gap-1.5">
              @for (element of elements; track element.value) {
                <button
                  type="button"
                  [class]="
                    selectedElement() === element.value
                      ? 'rounded-lg border border-fuchsia-300/60 bg-fuchsia-400/25 px-1.5 py-1 text-[8px] font-bold text-fuchsia-100'
                      : 'rounded-lg border border-white/10 bg-white/5 px-1.5 py-1 text-[8px] font-bold text-slate-400 hover:bg-white/10'
                  "
                  (click)="selectedElement.set(element.value)"
                >
                  {{ element.label }}
                </button>
              }
            </div>

            <p class="mt-2 text-[9px] leading-snug text-slate-500">
              O prepara una fusión: pone dos cartas de {{ selectedLabel() }} en la mesa sin gastar el
              turno.
            </p>
            <div class="mt-1.5 grid grid-cols-2 gap-1.5">
              @for (player of players(); track player.id) {
                <button
                  type="button"
                  class="rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2 py-1.5 text-[9px] font-bold text-cyan-200 transition hover:bg-cyan-400/20"
                  (click)="twoOfElement.emit({ playerId: player.id, element: selectedElement() })"
                >
                  Poner 2 en {{ player.name }}
                </button>
              }
            </div>
          </div>

          <div class="mt-4 space-y-3">
            @for (player of players(); track player.id) {
              <section class="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div class="flex items-center justify-between">
                  <div class="text-xs font-bold text-white">{{ player.name }}</div>
                  <div class="text-[10px] font-bold text-rose-300">{{ player.hp }} VID</div>
                </div>
                <div class="mt-2 space-y-1.5">
                  @for (card of player.field; track card.instanceId) {
                    <div class="rounded-xl border border-white/10 bg-black/30 px-2.5 py-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="truncate text-[11px] font-bold text-slate-100">
                            {{ card.definition.name }}
                          </div>
                          <div class="text-[9px] uppercase tracking-wider text-slate-500">
                            {{ elementLabel(card) }} · {{ card.currentHp }}/{{ card.maxHp }} VID
                          </div>
                        </div>
                        <div class="flex shrink-0 flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            class="rounded-lg border border-emerald-300/25 bg-emerald-400/10 px-2 py-1 text-[9px] font-bold text-emerald-200 hover:bg-emerald-400/20 disabled:cursor-not-allowed disabled:opacity-30"
                            [disabled]="player.id !== activePlayer()"
                            (click)="
                              swapWithElement.emit({
                                playerId: player.id,
                                instanceId: card.instanceId,
                                element: selectedElement(),
                              })
                            "
                          >
                            Cambiar
                          </button>
                          <button
                            type="button"
                            class="rounded-lg border border-rose-300/25 bg-rose-400/10 px-2 py-1 text-[9px] font-bold text-rose-200 hover:bg-rose-400/20"
                            (click)="killCard.emit({ playerId: player.id, instanceId: card.instanceId })"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            class="rounded-lg border border-fuchsia-300/25 bg-fuchsia-400/10 px-2 py-1 text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-400/20"
                            (click)="forceSpecial.emit({ playerId: player.id, instanceId: card.instanceId })"
                          >
                            Arcoíris
                          </button>
                        </div>
                      </div>
                    </div>
                  } @empty {
                    <p class="text-[10px] text-slate-500">Sin cartas en la mesa.</p>
                  }
                </div>
              </section>
            }
          </div>

          <div class="mt-4">
            <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
              Hacer perder
            </p>
            <div class="mt-2 grid grid-cols-2 gap-2">
              @for (player of players(); track player.id) {
                <button
                  type="button"
                  class="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-[10px] font-bold text-amber-200 transition hover:bg-amber-400/20"
                  (click)="lose.emit(player.id)"
                >
                  {{ player.name }} pierde
                </button>
              }
            </div>
          </div>

          <p class="mt-3 text-center text-[9px] text-slate-600">
            Solo para pruebas. Los cambios se aplican a la partida real.
          </p>
        </div>
      </div>
    }
  `,
})
export class DebugMenuComponent {
  readonly open = input(false);
  readonly players = input<DebugPlayer[]>([]);
  readonly activePlayer = input<PlayerId | null>(null);

  readonly close = output<void>();
  readonly setLife = output<void>();
  readonly killCard = output<{ playerId: PlayerId; instanceId: string }>();
  readonly forceSpecial = output<{ playerId: PlayerId; instanceId: string }>();
  readonly swapWithElement = output<{
    playerId: PlayerId;
    instanceId: string;
    element: Element;
  }>();
  readonly twoOfElement = output<{ playerId: PlayerId; element: Element }>();
  readonly lose = output<PlayerId>();

  protected readonly elements = DEBUG_ELEMENTS;
  protected readonly selectedElement = signal<Element>('agua');

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.close.emit();
  }

  protected elementLabel(card: CardInstance): string {
    return ELEMENT_LABELS[card.definition.element];
  }

  protected selectedLabel(): string {
    return ELEMENT_LABELS[this.selectedElement()];
  }
}

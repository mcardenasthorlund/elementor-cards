import { Component, HostListener, inject, input, output, signal } from '@angular/core';
import type { CardInstance, Element } from '@shared/models/card.model';
import type { PlayerId } from '@shared/models/game-state.model';
import { cardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';

const DEBUG_ELEMENTS: ReadonlyArray<{ value: Element }> = (
  ['agua', 'fuego', 'luz', 'oscuridad', 'hielo', 'viento', 'tierra', 'gravedad', 'rayo'] as const
).map((value) => ({ value }));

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
                {{ i18n.t('debug.eyebrow') }}
              </p>
              <h2 class="text-lg font-black text-white">{{ i18n.t('debug.title') }}</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              (click)="close.emit()"
            >
              {{ i18n.t('common.close') }}
            </button>
          </div>

          <button
            type="button"
            class="mt-4 w-full rounded-xl border border-rose-300/25 bg-rose-400/10 px-3 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20"
            (click)="setLife.emit()"
          >
            {{ i18n.t('debug.setLife') }}
          </button>

          <div class="mt-3 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/[0.06] p-3">
            <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-fuchsia-300">
              {{ i18n.t('debug.swapByElement') }}
            </p>
            <p class="mt-1 text-[9px] leading-snug text-slate-500">
              {{ i18n.t('debug.swapHelp') }}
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
                  {{ elementLabelOf(element.value) }}
                </button>
              }
            </div>

            <p class="mt-2 text-[9px] leading-snug text-slate-500">
              {{ i18n.t('debug.twoOfElement', { element: selectedLabel() }) }}
            </p>
            <div class="mt-1.5 grid grid-cols-2 gap-1.5">
              @for (player of players(); track player.id) {
                <button
                  type="button"
                  class="rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2 py-1.5 text-[9px] font-bold text-cyan-200 transition hover:bg-cyan-400/20"
                  (click)="twoOfElement.emit({ playerId: player.id, element: selectedElement() })"
                >
                  {{ i18n.t('debug.putTwo', { name: player.name }) }}
                </button>
              }
            </div>
          </div>

          <div class="mt-4 space-y-3">
            @for (player of players(); track player.id) {
              <section class="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div class="flex items-center justify-between">
                  <div class="text-xs font-bold text-white">{{ player.name }}</div>
                  <div class="text-[10px] font-bold text-rose-300">{{ i18n.t('debug.hp', { hp: player.hp }) }}</div>
                </div>
                <div class="mt-2 space-y-1.5">
                  @for (card of player.field; track card.instanceId) {
                    <div class="rounded-xl border border-white/10 bg-black/30 px-2.5 py-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="truncate text-[11px] font-bold text-slate-100">
                            {{ nameOf(card) }}
                          </div>
                          <div class="text-[9px] uppercase tracking-wider text-slate-500">
                            {{ i18n.t('debug.cardLine', { element: elementLabel(card), hp: card.currentHp, max: card.maxHp }) }}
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
                            {{ i18n.t('debug.change') }}
                          </button>
                          <button
                            type="button"
                            class="rounded-lg border border-rose-300/25 bg-rose-400/10 px-2 py-1 text-[9px] font-bold text-rose-200 hover:bg-rose-400/20"
                            (click)="killCard.emit({ playerId: player.id, instanceId: card.instanceId })"
                          >
                            {{ i18n.t('debug.remove') }}
                          </button>
                          <button
                            type="button"
                            class="rounded-lg border border-fuchsia-300/25 bg-fuchsia-400/10 px-2 py-1 text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-400/20"
                            (click)="forceSpecial.emit({ playerId: player.id, instanceId: card.instanceId })"
                          >
                            {{ i18n.t('debug.rainbow') }}
                          </button>
                        </div>
                      </div>
                    </div>
                  } @empty {
                    <p class="text-[10px] text-slate-500">{{ i18n.t('debug.noCards') }}</p>
                  }
                </div>
              </section>
            }
          </div>

          <div class="mt-4">
            <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500">
              {{ i18n.t('debug.lose') }}
            </p>
            <div class="mt-2 grid grid-cols-2 gap-2">
              @for (player of players(); track player.id) {
                <button
                  type="button"
                  class="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-[10px] font-bold text-amber-200 transition hover:bg-amber-400/20"
                  (click)="lose.emit(player.id)"
                >
                  {{ i18n.t('debug.playerLoses', { name: player.name }) }}
                </button>
              }
            </div>
          </div>

          <p class="mt-3 text-center text-[9px] text-slate-600">
            {{ i18n.t('debug.footer') }}
          </p>
        </div>
      </div>
    }
  `,
})
export class DebugMenuComponent {
  protected readonly i18n = inject(I18nService);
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
    return this.elementLabelOf(card.definition.element);
  }

  protected elementLabelOf(element: Element): string {
    return this.i18n.td(`element.${element}`);
  }

  protected nameOf(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }

  protected selectedLabel(): string {
    return this.elementLabelOf(this.selectedElement());
  }
}

import { Component, HostListener, computed, input, output } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';

@Component({
  selector: 'app-fusion-confirm',
  standalone: true,
  template: `
    <div
      class="fixed inset-0 z-[118] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar fusión"
      (click)="cancel.emit()"
    >
      <div
        class="fade-in w-full max-w-md rounded-3xl border border-orange-300/25 bg-slate-950/95 p-4 shadow-2xl"
        (click)="$event.stopPropagation()"
      >
        <p class="text-center text-[10px] font-bold uppercase tracking-[0.24em] text-orange-300">
          Confirmar fusión
        </p>

        <div class="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          @for (card of cards(); track card.instanceId; let index = $index) {
            <div
              class="rounded-2xl border bg-slate-900/60 p-2 text-center"
              [style.border-color]="themeOf(card).color"
              [class.col-start-3]="index === 1"
            >
              <div class="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-slate-950/60">
                <img
                  class="h-full w-full object-contain"
                  [src]="artOf(card)"
                  [alt]="card.definition.name"
                  draggable="false"
                />
              </div>
              <div class="mt-1 line-clamp-2 text-[10px] font-black text-white">
                {{ card.definition.name }}
              </div>
              <div class="text-[9px] text-slate-400">
                VID {{ card.currentHp }}/{{ card.maxHp }}
              </div>
            </div>
            @if (index === 0) {
              <div class="text-xl font-black leading-none text-orange-300">+</div>
            }
          }
        </div>

        <div class="mt-3 flex items-center justify-center gap-2 text-orange-300">
          <span class="text-lg font-black">↓</span>
          <span class="text-[10px] font-bold uppercase tracking-[0.2em]">Magma</span>
        </div>

        <div class="mx-auto mt-1 flex w-28 flex-col items-center rounded-2xl border border-orange-300/60 bg-slate-900/70 p-2">
          <img
            class="h-20 w-full object-contain"
            src="assets/cards/fuego-nivel2.png"
            alt="Magma"
            draggable="false"
          />
          <span class="text-[11px] font-black text-orange-200">Magma</span>
          <span class="text-[8px] font-bold text-slate-400">11 VID · Nv.2</span>
        </div>

        <p class="mt-3 text-center text-[11px] leading-snug text-slate-400">
          Las dos cartas se consumen, Magma entra en la mesa y pierdes el turno. Se robará una carta
          nueva para completar las 3.
        </p>

        <div class="mt-4 flex gap-2">
          <button
            type="button"
            class="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
            (click)="cancel.emit()"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="flex-1 rounded-xl bg-orange-300 px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-orange-200"
            (click)="confirm.emit()"
          >
            Fusionar
          </button>
        </div>
      </div>
    </div>
  `,
})
export class FusionConfirmComponent {
  readonly first = input.required<CardInstance>();
  readonly second = input.required<CardInstance>();
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  protected readonly cards = computed(() => [this.first(), this.second()]);

  protected themeOf(card: CardInstance) {
    return themeFor(card.definition.element);
  }

  protected artOf(card: CardInstance): string {
    return cardArtFor(card.definition);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cancel.emit();
  }
}

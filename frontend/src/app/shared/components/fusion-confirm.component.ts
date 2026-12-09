import { Component, HostListener, computed, inject, input, output } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import {
  fusedCardNameKey,
  isFusionElement,
  type FusionElement,
} from '@shared/index';
import { cardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { cardArtFor, fusedCardArt } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { fusionPalette } from '../../core/fusion-palette';

@Component({
  selector: 'app-fusion-confirm',
  standalone: true,
  template: `
    <div
      class="fixed inset-0 z-[118] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="i18n.t('fusionConfirm.title')"
      (click)="cancel.emit()"
    >
      <div
        class="fade-in w-full max-w-md rounded-3xl border bg-slate-950/95 p-4 shadow-2xl"
        [style.border-color]="palette().border"
        (click)="$event.stopPropagation()"
      >
        <p
          class="text-center text-[10px] font-bold uppercase tracking-[0.24em]"
          [style.color]="palette().accent"
        >
          {{ i18n.t('fusionConfirm.title') }}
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
                  [alt]="nameOf(card)"
                  draggable="false"
                />
              </div>
              <div class="mt-1 line-clamp-2 text-[10px] font-black text-white">
                {{ nameOf(card) }}
              </div>
              <div class="text-[9px] text-slate-400">
                {{ i18n.t('common.hp') }} {{ card.currentHp }}/{{ card.maxHp }}
              </div>
            </div>
            @if (index === 0) {
              <div class="text-xl font-black leading-none" [style.color]="palette().accent">+</div>
            }
          }
        </div>

        <div
          class="mt-3 flex items-center justify-center gap-2"
          [style.color]="palette().accent"
        >
          <span class="text-lg font-black">↓</span>
          <span class="text-[10px] font-bold uppercase tracking-[0.2em]">{{ resultName() }}</span>
        </div>

        <div
          class="mx-auto mt-1 flex w-28 flex-col items-center rounded-2xl border bg-slate-900/70 p-2"
          [style.border-color]="palette().borderStrong"
        >
          <img
            class="h-20 w-full object-contain"
            [src]="resultArt()"
            [alt]="resultName()"
            draggable="false"
          />
          <span class="text-[11px] font-black" [style.color]="palette().accent">
            {{ resultName() }}
          </span>
          <span class="text-[8px] font-bold text-slate-400">{{ i18n.t('fusionConfirm.resultHp') }}</span>
        </div>

        <p class="mt-3 text-center text-[11px] leading-snug text-slate-400">
          {{ i18n.t('fusionConfirm.desc', { name: resultName() }) }}
        </p>

        <div class="mt-4 flex gap-2">
          <button
            type="button"
            class="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
            (click)="cancel.emit()"
          >
            {{ i18n.t('common.cancel') }}
          </button>
          <button
            type="button"
            class="flex-1 rounded-xl px-3 py-2.5 text-xs font-black text-slate-950 transition hover:opacity-90"
            [style.background]="palette().accent"
            (click)="confirm.emit()"
          >
            {{ i18n.t('fusionConfirm.confirm') }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class FusionConfirmComponent {
  protected readonly i18n = inject(I18nService);
  readonly first = input.required<CardInstance>();
  readonly second = input.required<CardInstance>();
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  protected readonly cards = computed(() => [this.first(), this.second()]);
  protected readonly element = computed<FusionElement>(() => {
    const element = this.first().definition.element;
    return isFusionElement(element) ? element : 'fuego';
  });
  protected readonly resultName = computed(() =>
    this.i18n.td(fusedCardNameKey(this.element())),
  );
  protected readonly resultArt = computed(() => fusedCardArt(this.element()));
  protected readonly palette = computed(() => fusionPalette(this.element()));

  protected themeOf(card: CardInstance) {
    return themeFor(card.definition.element);
  }

  protected artOf(card: CardInstance): string {
    return cardArtFor(card.definition);
  }

  protected nameOf(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cancel.emit();
  }
}

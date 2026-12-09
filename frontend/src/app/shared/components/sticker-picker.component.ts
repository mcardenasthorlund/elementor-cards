import { Component, inject, input, output } from '@angular/core';
import {
  STICKER_CATEGORIES,
  STICKERS,
  type StickerCategory,
  type StickerDef,
  type StickerId,
} from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';

type CatalogSticker = (typeof STICKERS)[number];

@Component({
  selector: 'app-sticker-picker',
  standalone: true,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[90] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-4"
        (click)="close.emit()"
      >
        <section
          class="glass fade-in w-full max-w-md rounded-t-3xl p-4 sm:rounded-3xl"
          role="dialog"
          aria-modal="true"
          aria-label="{{ i18n.t('sticker.send') }}"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.26em] text-violet-300">{{ i18n.t('sticker.title') }}</p>
              <h2 class="text-lg font-black text-white">{{ i18n.t('sticker.send') }}</h2>
            </div>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="rounded-full border px-2.5 py-1.5 text-[10px] font-bold transition"
                [class.border-amber-300/40]="muted()"
                [class.bg-amber-400/10]="muted()"
                [class.text-amber-200]="muted()"
                [class.border-white/10]="!muted()"
                [class.bg-white/5]="!muted()"
                [class.text-slate-300]="!muted()"
                data-action="mute"
                (click)="toggleMute.emit()"
              >
                {{ muted() ? i18n.t('sticker.muted') : i18n.t('sticker.sounding') }}
              </button>
              <button
                type="button"
                class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
                [attr.aria-label]="i18n.t('sticker.closeAria')"
                (click)="close.emit()"
              >
                ✕
              </button>
            </div>
          </div>

          <div class="mt-3 max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            @for (category of categories; track category.id) {
              <div>
                <p class="mb-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
                  {{ i18n.td('sticker.category.' + category.id) }}
                </p>
                <div class="grid grid-cols-3 gap-2">
                  @for (sticker of byCategory(category.id); track sticker.id) {
                    <button
                      type="button"
                      class="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.04] px-1.5 py-2 transition enabled:hover:bg-white/10 enabled:active:scale-[0.97] disabled:opacity-40"
                      [disabled]="cooldown()"
                      [attr.data-sticker]="sticker.id"
                      (click)="pick(sticker.id)"
                    >
                      <span
                        class="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border"
                        [style.border-color]="sticker.accent + '66'"
                        [style.background-color]="sticker.accent + '1f'"
                      >
                        <img
                          [src]="assetUrl(sticker)"
                          [alt]="stickerText(sticker)"
                          class="absolute inset-0 h-full w-full object-cover"
                          (error)="hideImage($event)"
                        />
                        <span class="text-2xl" aria-hidden="true">{{ sticker.emoji }}</span>
                      </span>
                      <span class="text-center text-[10px] font-bold leading-tight text-slate-200">
                        {{ stickerText(sticker) }}
                      </span>
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <p class="mt-3 text-center text-[10px] text-slate-500">
            @if (cooldown()) {
              {{ i18n.t('sticker.cooldown') }}
            } @else {
              {{ i18n.t('sticker.hint') }}
            }
          </p>
        </section>
      </div>
    }
  `,
})
export class StickerPickerComponent {
  protected readonly i18n = inject(I18nService);
  readonly open = input(false);
  readonly muted = input(false);
  readonly cooldown = input(false);
  readonly send = output<StickerId>();
  readonly toggleMute = output<void>();
  readonly close = output<void>();

  protected readonly categories = STICKER_CATEGORIES;

  protected byCategory(category: StickerCategory): readonly CatalogSticker[] {
    return STICKERS.filter((sticker) => sticker.category === category);
  }

  protected assetUrl(sticker: StickerDef): string {
    return `/assets/${sticker.sprite}`;
  }

  protected stickerText(sticker: StickerDef): string {
    return this.i18n.td(`sticker.${sticker.id}`);
  }

  protected pick(stickerId: StickerId): void {
    if (this.cooldown()) return;
    this.send.emit(stickerId);
  }

  protected hideImage(event: Event): void {
    (event.target as HTMLImageElement).hidden = true;
  }
}

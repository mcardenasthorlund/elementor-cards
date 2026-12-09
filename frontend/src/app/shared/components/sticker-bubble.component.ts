import { Component, computed, inject, input } from '@angular/core';
import { stickerById } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import type { ActiveSticker } from '../../core/online-game.service';

@Component({
  selector: 'app-sticker-bubble',
  standalone: true,
  template: `
    @if (sticker(); as active) {
      @if (definition(); as sticker) {
        <div
          class="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-[80] flex justify-center px-4"
        >
          <div
            class="sticker-pop flex items-center gap-3 rounded-2xl border bg-slate-950/95 px-3 py-2 shadow-2xl backdrop-blur"
            [style.border-color]="sticker.accent + '66'"
            [style.box-shadow]="'0 18px 45px -18px ' + sticker.accent + 'aa'"
            role="status"
            aria-live="polite"
          >
            <span
              class="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border"
              [style.border-color]="sticker.accent + '66'"
              [style.background-color]="sticker.accent + '1f'"
            >
              <img
                [src]="'/assets/' + sticker.sprite"
                [alt]="stickerText()"
                class="absolute inset-0 h-full w-full object-cover"
                (error)="hideImage($event)"
              />
              <span class="text-3xl" aria-hidden="true">{{ sticker.emoji }}</span>
            </span>
            <div class="min-w-0">
              <p class="text-[9px] font-bold uppercase tracking-[0.22em]" [style.color]="sticker.accent">
                {{ active.own ? i18n.t('sticker.sent') : fromLabel() }}
              </p>
              <p class="truncate text-sm font-black text-white">{{ stickerText() }}</p>
            </div>
          </div>
        </div>
      }
    }
  `,
})
export class StickerBubbleComponent {
  protected readonly i18n = inject(I18nService);
  readonly sticker = input<ActiveSticker | null>(null);
  readonly fromName = input('');

  protected readonly definition = computed(() => {
    const active = this.sticker();
    return active ? stickerById(active.stickerId) : null;
  });

  protected readonly stickerText = computed(() => {
    const sticker = this.definition();
    return sticker ? this.i18n.td(`sticker.${sticker.id}`) : '';
  });

  protected readonly fromLabel = computed(
    () => this.fromName() || this.i18n.t('common.rival'),
  );

  protected hideImage(event: Event): void {
    (event.target as HTMLImageElement).hidden = true;
  }
}

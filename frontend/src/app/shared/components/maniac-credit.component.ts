import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-maniac-credit',
  standalone: true,
  template: `
    @if (showTrigger()) {
      <div class="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom)+6px)]">
        <button
          type="button"
          class="pointer-events-auto rounded-full border border-white/10 bg-slate-950/70 px-3 py-1 text-[10px] font-semibold text-slate-500 shadow-lg shadow-black/20 backdrop-blur transition hover:border-white/20 hover:text-slate-300"
          aria-haspopup="dialog"
          (click)="openModal()"
        >
          {{ i18n.t('maniac.madeBy') }} <span class="font-black text-slate-300">ManIAcStudio</span>
        </button>
      </div>
    }

    @if (open()) {
      <div
        class="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        role="presentation"
        (click)="closeModal()"
      >
        <div
          class="fade-in relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-slate-950/95 p-5 text-center shadow-2xl sm:p-7"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maniac-title"
          (click)="$event.stopPropagation()"
        >
          <button
            #closeButton
            type="button"
            class="absolute right-3 top-3 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
            [attr.aria-label]="i18n.t('common.close')"
            (click)="closeModal()"
          >
            ✕
          </button>

          <div class="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-violet-400/20 blur-3xl"></div>
          <div class="pointer-events-none absolute -bottom-20 -right-16 h-44 w-44 rounded-full bg-cyan-400/20 blur-3xl"></div>

          <div class="relative">
            <img
              src="assets/logo-maniac.webp"
              width="256"
              height="256"
              [alt]="i18n.t('maniac.logoAlt')"
              class="mx-auto h-40 w-40 rounded-2xl object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.6)] sm:h-48 sm:w-48"
            />
            <p class="mt-4 text-[10px] font-bold uppercase tracking-[0.3em] text-violet-300">{{ i18n.t('maniac.studio') }}</p>
            <h2 id="maniac-title" class="mt-1 text-3xl font-black text-white">ManIAcStudio</h2>
            <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ i18n.t('maniac.creators') }}</p>

            <button
              type="button"
              class="mt-6 w-full rounded-2xl bg-white px-5 py-3 text-sm font-black text-slate-950 transition hover:bg-slate-200 active:scale-[0.99]"
              (click)="closeModal()"
            >
              {{ i18n.t('common.close') }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ManiacCreditComponent {
  protected readonly i18n = inject(I18nService);
  readonly showTrigger = input(true);
  protected readonly open = signal(false);
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  constructor() {
    effect((onCleanup) => {
      if (!this.open() || typeof document === 'undefined') return;

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', this.onKeydown);

      const button = this.closeButton();
      if (button) button.nativeElement.focus();

      onCleanup(() => {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener('keydown', this.onKeydown);
      });
    });
  }

  openModal(): void {
    this.open.set(true);
  }

  protected closeModal(): void {
    this.open.set(false);
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.closeModal();
    }
  };
}

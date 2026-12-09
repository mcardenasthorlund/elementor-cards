import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-[118] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="titleText()"
        (click)="cancel.emit()"
      >
        <div
          class="glass fade-in w-full max-w-sm rounded-3xl p-5"
          (click)="$event.stopPropagation()"
        >
          <h2 class="text-lg font-black text-white">{{ titleText() }}</h2>
          <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ message() }}</p>
          <div class="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
              data-action="cancel"
              (click)="cancel.emit()"
            >
              {{ cancelText() }}
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-400 px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-rose-300"
              data-action="confirm"
              (click)="confirm.emit()"
            >
              {{ confirmText() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly i18n = inject(I18nService);
  readonly open = input(false);
  readonly title = input('');
  readonly message = input('');
  readonly confirmLabel = input('');
  readonly cancelLabel = input('');
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  readonly titleText = computed(() => this.title() || this.i18n.t('confirm.title'));
  readonly confirmText = computed(() => this.confirmLabel() || this.i18n.t('confirm.confirm'));
  readonly cancelText = computed(() => this.cancelLabel() || this.i18n.t('confirm.cancel'));
}

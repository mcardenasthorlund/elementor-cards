import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { AppUpdateService } from '../../core/app-update.service';

@Component({
  selector: 'app-update-banner',
  standalone: true,
  template: `
    @if (updates.updateAvailable()) {
      <div class="pointer-events-none fixed inset-x-0 top-0 z-[85] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+8px)]">
        <div
          class="toast-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-cyan-300/30 bg-slate-950/95 px-3 py-2.5 shadow-2xl shadow-cyan-500/10 backdrop-blur"
          role="status"
          aria-live="polite"
        >
          <div class="min-w-0 flex-1">
            <p class="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">{{ i18n.t('update.title') }}</p>
            <p class="text-xs font-bold text-white">{{ i18n.t('update.newVersion') }}</p>
          </div>
          <button
            type="button"
            class="rounded-xl bg-white px-3 py-1.5 text-[11px] font-black text-slate-950 transition hover:bg-slate-200 active:scale-[0.98]"
            (click)="updates.acceptUpdate()"
          >
            {{ i18n.t('update.update') }}
          </button>
          <button
            type="button"
            class="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:bg-white/10"
            (click)="updates.dismissUpdate()"
          >
            {{ i18n.t('update.later') }}
          </button>
        </div>
      </div>
    }
  `,
})
export class UpdateBannerComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly updates = inject(AppUpdateService);
}

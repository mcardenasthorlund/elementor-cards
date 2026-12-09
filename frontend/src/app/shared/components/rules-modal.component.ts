import { Component, inject, input, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-rules-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6" (click)="close.emit()">
        <div
          class="fade-in max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-2xl sm:p-7"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300">{{ i18n.t('rules.quick') }}</p>
              <h2 class="text-2xl font-black text-white">{{ i18n.t('rules.title') }}</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              (click)="close.emit()"
            >
              {{ i18n.t('rules.close') }}
            </button>
          </div>

          <div class="mt-5 grid gap-3 sm:grid-cols-2">
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.objective.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.objective.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.deck.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.deck.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.initiative.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.initiative.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.turn.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.turn.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.time.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.time.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.swap.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.swap.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.attack.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.attack.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.abilities.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.abilities.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.special.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.special.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.fusion.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.fusion.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.damage.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.damage.text') }}
              </p>
            </div>
          </div>

          <div class="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.reminder.title') }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-slate-400">
              {{ i18n.t('rules.reminder.text') }}
            </p>
          </div>
        </div>
      </div>
    }
  `,
})
export class RulesModalComponent {
  protected readonly i18n = inject(I18nService);
  readonly open = input(false);
  readonly close = output<void>();
}

import { Component, HostListener, computed, inject, input, output } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { cardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';

@Component({
  selector: 'app-attack-confirm',
  standalone: true,
  imports: [],
  template: `
    <div
      class="fixed inset-0 z-[97] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="i18n.t('attackConfirm.title') + ': ' + attackerName()"
      (click)="cancel.emit()"
    >
      <div
        class="fade-in w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/95 p-4 shadow-2xl"
        (click)="$event.stopPropagation()"
      >
        <p class="text-center text-[10px] font-bold uppercase tracking-[0.24em] text-rose-300">
          {{ collapse() ? i18n.t('attackConfirm.titleCollapse') : (targets().length > 1 ? i18n.t('attackConfirm.titleSplit') : i18n.t('attackConfirm.title')) }}
        </p>

        <div class="mt-3 grid grid-cols-[1fr_auto_1.1fr] items-center gap-2">
          <div
            class="rounded-2xl border bg-slate-900/60 p-2 text-center"
            [style.border-color]="attackerTheme().color"
          >
            <div class="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-xl bg-slate-950/60">
              <img
                class="h-full w-full object-contain"
                [src]="attackerArt()"
                [alt]="attackerName()"
                draggable="false"
              />
            </div>
            <div class="mt-1 line-clamp-2 text-[10px] font-black text-white">
              {{ attackerName() }}
            </div>
            <div class="text-[9px] text-slate-400">
              {{ i18n.t('common.hp') }} {{ attacker().currentHp }}/{{ attacker().maxHp }}
            </div>
            <div class="text-[9px] text-slate-400">
              {{ i18n.t('common.atk') }} {{ attackerAtk() }} · {{ i18n.t('common.ca') }} {{ attackerCa() }}
            </div>
          </div>

          <div class="text-xl font-black leading-none text-rose-300">→</div>

          <div class="flex flex-col gap-2">
            @for (target of targets(); track target.instanceId) {
              <div
                class="rounded-2xl border bg-slate-900/60 p-2 text-center"
                [style.border-color]="themeOf(target).color"
              >
                <div class="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-slate-950/60">
                  <img
                    class="h-full w-full object-contain"
                    [src]="artOf(target)"
                    [alt]="nameOf(target)"
                    draggable="false"
                  />
                </div>
                <div class="mt-1 line-clamp-1 text-[9px] font-black text-white">
                  {{ nameOf(target) }}
                </div>
                <div class="text-[8px] text-slate-400">
                  {{ i18n.t('common.hp') }} {{ target.currentHp }}/{{ target.maxHp }}
                </div>
              </div>
            }
          </div>
        </div>

        <p class="mt-3 text-center text-[11px] leading-snug text-slate-400">
          @if (collapse()) {
            {{ i18n.t('attackConfirm.collapseDesc') }}
          } @else if (targets().length > 1) {
            {{ i18n.t('attackConfirm.splitDesc') }}
          } @else {
            {{ i18n.t('attackConfirm.normalDesc') }}
          }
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
            class="flex-1 rounded-xl bg-rose-300 px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-rose-200"
            (click)="confirm.emit()"
          >
            {{ collapse() ? i18n.t('attackConfirm.titleCollapse') : i18n.t('attackConfirm.title') }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class AttackConfirmComponent {
  protected readonly i18n = inject(I18nService);
  readonly attacker = input.required<CardInstance>();
  readonly targets = input.required<CardInstance[]>();
  readonly collapse = input(false);
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  protected readonly attackerTheme = computed(() => themeFor(this.attacker().definition.element));
  protected readonly attackerArt = computed(() => cardArtFor(this.attacker().definition));
  readonly attackerName = computed(() => cardName(this.i18n, this.attacker().definition));
  readonly attackerAtk = computed(() =>
    Math.max(0, this.attacker().definition.atk + this.attacker().atkModifier),
  );
  readonly attackerCa = computed(() => Math.max(0, Math.ceil(this.attackerAtk() / 2)));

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

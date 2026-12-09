import {
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { damageForCard } from '@shared/index';
import { abilityName, abilityText, cardName as translateCardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { ElementIconComponent } from './element-icon.component';

@Component({
  selector: 'app-card-inspect',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    @if (card(); as c) {
      @if (definition(); as def) {
        @if (theme(); as th) {
          <div
            class="fixed inset-0 z-[96] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="i18n.t('inspect.aria', { name: displayName() })"
            (click)="close.emit()"
          >
            <div class="fade-in relative w-full max-w-[350px]" (click)="$event.stopPropagation()">
              <button
                #closeBtn
                type="button"
                class="fixed right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-slate-950/90 text-lg font-bold text-slate-200 shadow-xl transition hover:bg-slate-800 sm:right-6 sm:top-6"
                [attr.aria-label]="i18n.t('inspect.closeAria')"
                (click)="close.emit()"
              >
                ×
              </button>

              <div class="inspect-scene" [class.is-flipped]="flipped()">
                <div class="inspect-card">
                  <div
                    class="inspect-face inspect-face--front px-4 py-4"
                    [attr.aria-hidden]="flipped()"
                    [style.borderColor]="th.color"
                    [style.backgroundImage]="th.gradient"
                    (click)="toggle()"
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex min-w-0 items-center gap-2">
                        <app-element-icon [element]="def.element" [size]="22" [style.color]="th.color" />
                        <span class="text-[11px] font-bold uppercase tracking-[0.18em]" [style.color]="th.color">
                          {{ elementLabel() }}
                        </span>
                      </div>
                      <span
                        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-base font-black"
                        [style.borderColor]="th.color"
                        [style.color]="th.color"
                        [style.background]="th.soft"
                        [title]="i18n.t('inspect.valueTitle')"
                      >
                        {{ def.val }}
                      </span>
                    </div>

                    <h2 class="mt-4 text-3xl font-black leading-[0.95] text-white">{{ displayName() }}</h2>

                    <div
                      class="inspect-art mx-auto mt-3 aspect-square w-full max-w-[240px] overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40"
                    >
                      <img
                        class="h-full w-full object-contain"
                        [src]="art()"
                        [alt]="displayName()"
                        draggable="false"
                      />
                    </div>

                    <div class="mt-3 grid grid-cols-3 gap-2">
                      <div class="rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-2">
                        <div class="text-[9px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('inspect.hp') }}</div>
                        <div class="text-2xl font-black text-white">
                          {{ c.currentHp }}<span class="text-xs text-slate-400">/{{ c.maxHp }}</span>
                        </div>
                      </div>
                      <div class="rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-2">
                        <div class="text-[9px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('inspect.atk') }}</div>
                        <div class="text-2xl font-black text-white">{{ effectiveAtk() }}</div>
                      </div>
                      <div class="rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-2">
                        <div class="text-[9px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('inspect.ca') }}</div>
                        <div class="text-2xl font-black text-white">{{ effectiveCa() }}</div>
                      </div>
                    </div>

                    <div class="mt-4 rounded-2xl border border-white/10 bg-slate-950/55 p-3">
                      <div class="flex items-center justify-between gap-2">
                        <div class="text-sm font-black" [style.color]="th.color">{{ abilityName() }}</div>
                        <span class="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-slate-300">
                          {{ cdLabel() }}
                        </span>
                      </div>
                      <p class="mt-1.5 text-[12px] leading-relaxed text-slate-300">{{ abilityText() }}</p>
                    </div>

                  </div>

                  <div
                    class="inspect-face inspect-face--back px-4 py-4"
                    [attr.aria-hidden]="!flipped()"
                    [style.borderColor]="th.color"
                    (click)="toggle()"
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div>
                        <p class="text-[9px] font-bold uppercase tracking-[0.24em] text-slate-500">{{ i18n.t('inspect.fullSheet') }}</p>
                        <h2 class="mt-1 text-2xl font-black leading-tight text-white">{{ displayName() }}</h2>
                        <div class="mt-1 text-[10px] font-semibold text-slate-400">
                          {{ i18n.t('inspect.summary', { element: elementLabel(), val: def.val, cd: cdLabel() }) }}
                        </div>
                      </div>
                      <app-element-icon [element]="def.element" [size]="28" [style.color]="th.color" />
                    </div>

                    <div class="mt-4 grid grid-cols-2 gap-2 text-[11px]">
                      <div class="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                        <div class="text-[8px] uppercase tracking-wider text-slate-500">{{ i18n.t('inspect.life') }}</div>
                        <div class="text-lg font-black text-white">{{ c.currentHp }}/{{ c.maxHp }}</div>
                      </div>
                      <div class="rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                        <div class="text-[8px] uppercase tracking-wider text-slate-500">{{ i18n.t('inspect.atkCa') }}</div>
                        <div class="text-lg font-black text-white">
                          {{ effectiveAtk() }} / {{ effectiveCa() }}
                        </div>
                      </div>
                    </div>

                    <div class="mt-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                      <div class="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
                        {{ i18n.t('inspect.passive') }}
                      </div>
                      @if (def.passive; as passive) {
                        <div class="mt-0.5 text-[11px] font-bold text-white">{{ abilityNameOf(passive) }}</div>
                        <p class="mt-1 text-[11px] leading-relaxed text-slate-300">{{ abilityTextOf(passive) }}</p>
                      } @else {
                        <p class="mt-1 text-[11px] leading-relaxed text-slate-400">
                          {{ i18n.t('inspect.noPassive') }}
                        </p>
                      }
                    </div>

                    @if (def.fusionPassive; as fusion) {
                      <div class="mt-2 rounded-xl border border-orange-300/25 bg-orange-400/5 p-3">
                        <div class="text-[9px] font-bold uppercase tracking-[0.2em] text-orange-300">
                          {{ i18n.t('inspect.fusionPassive') }}
                        </div>
                        <div class="mt-0.5 text-[11px] font-bold text-white">{{ abilityNameOf(fusion) }}</div>
                        <p class="mt-1 text-[11px] leading-relaxed text-slate-300">{{ abilityTextOf(fusion) }}</p>
                      </div>
                    }

                    @if (def.active; as active) {
                      <div class="mt-2 rounded-xl border border-violet-300/20 bg-violet-400/5 p-3">
                        <div class="flex items-center justify-between">
                          <div class="text-[9px] font-bold uppercase tracking-[0.2em] text-violet-300">
                            {{ i18n.t('inspect.active', { timing: active.timing === 'onDefend' ? i18n.t('inspect.activeDefense') : i18n.t('inspect.activeOwnTurn') }) }}
                          </div>
                          <div class="text-[9px] font-semibold text-slate-500">CD {{ active.cooldown }}</div>
                        </div>
                        <div class="mt-0.5 text-[11px] font-bold text-white">{{ abilityNameOf(active) }}</div>
                        <p class="mt-1 text-[11px] leading-relaxed text-slate-300">{{ abilityTextOf(active) }}</p>
                      </div>
                    }

                    <div class="mt-3">
                      <div class="flex items-center justify-between">
                        <div class="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
                          {{ i18n.t('inspect.damageByD6') }}
                        </div>
                        <div class="text-[9px] font-semibold text-slate-500">CA {{ effectiveCa() }}</div>
                      </div>
                      <div class="mt-1.5 grid grid-cols-6 gap-1">
                        @for (item of damageTable(); track item.roll) {
                          <div class="rounded-lg border border-white/10 bg-slate-950/50 px-1 py-1.5 text-center">
                            <div class="text-[8px] font-bold text-slate-500">{{ item.roll }}</div>
                            <div class="text-sm font-black" [style.color]="item.damage > 0 ? th.color : '#64748b'">
                              {{ item.damage }}
                            </div>
                          </div>
                        }
                      </div>
                      <p class="mt-1 text-[8px] leading-snug text-slate-500">
                        {{ i18n.t('inspect.damageFormula') }}
                      </p>
                    </div>

                    <div class="mt-auto pt-3 text-center">
                      <div class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-semibold text-slate-300">
                        <span class="text-sm">↻</span>
                        {{ i18n.t('inspect.flipBack') }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="mt-3 flex gap-2">
                <button
                  type="button"
                  class="flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
                  (click)="toggle()"
                >
                  {{ flipped() ? i18n.t('inspect.front') : i18n.t('inspect.flip') }}
                </button>
                <button
                  type="button"
                  class="flex-1 rounded-xl bg-white px-3 py-2.5 text-xs font-black text-slate-950 transition hover:bg-slate-200"
                  (click)="close.emit()"
                >
                  {{ i18n.t('common.close') }}
                </button>
              </div>
            </div>
          </div>
        }
      }
    }
  `,
})
export class CardInspectComponent {
  protected readonly i18n = inject(I18nService);
  readonly card = input<CardInstance | null>(null);
  readonly close = output<void>();

  protected readonly flipped = signal(false);
  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  readonly definition = computed(() => this.card()?.definition ?? null);

  readonly displayName = computed(() => {
    const definition = this.definition();
    return definition ? translateCardName(this.i18n, definition) : '';
  });

  readonly elementLabel = computed(() => {
    const definition = this.definition();
    return definition ? this.i18n.td(`element.${definition.element}`) : '';
  });

  protected abilityNameOf(ability: Parameters<typeof abilityName>[1]): string {
    return abilityName(this.i18n, ability);
  }

  protected abilityTextOf(ability: Parameters<typeof abilityText>[1]): string {
    return abilityText(this.i18n, ability);
  }

  readonly theme = computed(() => {
    const definition = this.definition();
    return definition ? themeFor(definition.element) : null;
  });

  readonly art = computed(() => {
    const definition = this.definition();
    return definition ? cardArtFor(definition) : '';
  });

  readonly effectiveAtk = computed(() => {
    const card = this.card();
    if (!card) return 0;
    return Math.max(0, card.definition.atk + card.atkModifier);
  });

  readonly effectiveCa = computed(() => Math.max(0, Math.ceil(this.effectiveAtk() / 2)));

  readonly damageTable = computed(() => {
    const card = this.card();
    if (!card) return [];
    return [1, 2, 3, 4, 5, 6].map((roll) => ({ roll, damage: damageForCard(card, roll) }));
  });

  readonly abilityName = computed(
    () =>
      abilityName(this.i18n, this.definition()?.active) ||
      abilityName(this.i18n, this.definition()?.passive) ||
      this.i18n.t('inspect.specialName'),
  );

  readonly abilityText = computed(
    () =>
      abilityText(this.i18n, this.definition()?.active) ||
      abilityText(this.i18n, this.definition()?.passive) ||
      this.i18n.t('inspect.specialText'),
  );

  readonly cdLabel = computed(() => {
    const card = this.card();
    const active = this.definition()?.active;
    if (!card || !active) return this.i18n.t('inspect.passiveShort');
    if (card.cooldownRemaining > 0) return `CD ${card.cooldownRemaining}`;
    return this.i18n.t('inspect.ready');
  });

  constructor() {
    effect((onCleanup) => {
      const card = this.card();
      if (!card) {
        this.flipped.set(false);
        return;
      }

      this.flipped.set(false);
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const flipTimer = setTimeout(() => this.flipped.set(true), 140);
      const focusTimer = setTimeout(() => this.closeBtn()?.nativeElement.focus(), 90);

      onCleanup(() => {
        clearTimeout(flipTimer);
        clearTimeout(focusTimer);
        document.body.style.overflow = previousOverflow;
      });
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.card()) this.close.emit();
  }

  protected toggle(): void {
    this.flipped.update((value) => !value);
  }
}

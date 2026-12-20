import { Component, computed, inject, input } from '@angular/core';
import type { ArenaModifierId } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import type { TranslationKey } from '../../core/i18n/locales';
import { ArenaModifierIconComponent } from './arena-modifier-icon.component';

@Component({
  selector: 'app-arena-modifier-fx',
  standalone: true,
  imports: [ArenaModifierIconComponent],
  template: `
    @if (modifier(); as id) {
      <div
        [class]="'arena-modifier-fx arena-modifier-fx--' + id"
        role="status"
        aria-live="assertive"
      >
        <div class="arena-modifier-fx__veil" aria-hidden="true"></div>
        <div class="arena-modifier-fx__rays" aria-hidden="true"></div>
        <div class="arena-modifier-fx__particles" aria-hidden="true">
          @for (particle of particles; track particle) {
            <span class="arena-modifier-fx__particle" [style.--particle]="particle"></span>
          }
        </div>

        <div class="arena-modifier-fx__stage">
          <span class="arena-modifier-fx__eyebrow">{{ i18n.t('modifier.announce') }}</span>
          <span class="arena-modifier-fx__icon">
            <span class="arena-modifier-fx__ring" aria-hidden="true"></span>
            <app-arena-modifier-icon [modifier]="id" />
          </span>
          <h2 class="arena-modifier-fx__title">{{ title() }}</h2>
          <p class="arena-modifier-fx__desc">{{ description() }}</p>
        </div>
      </div>
    }
  `,
})
export class ArenaModifierFxComponent {
  protected readonly i18n = inject(I18nService);
  readonly modifier = input<ArenaModifierId | null>(null);
  protected readonly particles = Array.from({ length: 12 }, (_, index) => index);

  protected readonly title = computed(() => {
    const id = this.modifier();
    return id ? this.i18n.t(`modifier.title.${id}` as TranslationKey) : '';
  });

  protected readonly description = computed(() => {
    const id = this.modifier();
    return id ? this.i18n.t(`modifier.desc.${id}` as TranslationKey) : '';
  });
}

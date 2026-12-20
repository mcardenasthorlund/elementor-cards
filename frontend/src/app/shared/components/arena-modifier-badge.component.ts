import { Component, computed, inject, input } from '@angular/core';
import type { ArenaModifierId } from '@shared/index';
import { I18nService } from '../../core/i18n/i18n.service';
import type { TranslationKey } from '../../core/i18n/locales';
import { ArenaModifierIconComponent } from './arena-modifier-icon.component';

@Component({
  selector: 'app-arena-modifier-badge',
  standalone: true,
  imports: [ArenaModifierIconComponent],
  template: `
    @if (modifier(); as id) {
      <span
        [class]="'arena-modifier-badge arena-modifier-badge--' + id"
        [attr.title]="description()"
        [attr.aria-label]="i18n.t('modifier.active', { name: name() })"
      >
        <app-arena-modifier-icon [modifier]="id" />
        <span class="arena-modifier-badge__label">{{ name() }}</span>
      </span>
    }
  `,
})
export class ArenaModifierBadgeComponent {
  protected readonly i18n = inject(I18nService);
  readonly modifier = input<ArenaModifierId | null>(null);

  protected readonly name = computed(() => {
    const id = this.modifier();
    return id ? this.i18n.t(`modifier.title.${id}` as TranslationKey) : '';
  });

  protected readonly description = computed(() => {
    const id = this.modifier();
    return id ? this.i18n.t(`modifier.desc.${id}` as TranslationKey) : '';
  });
}

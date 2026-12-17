import { Component, inject, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ManiacCreditComponent } from './maniac-credit.component';

@Component({
  selector: 'app-start-gate',
  standalone: true,
  imports: [ManiacCreditComponent],
  template: `
    <section class="start-gate" role="dialog" aria-modal="true" [attr.aria-label]="i18n.t('start.begin')">
      <div class="start-gate__backdrop" aria-hidden="true"></div>
      <div class="start-gate__content">
        <img
          class="start-gate__hero"
          src="assets/start/start-hero.webp"
          width="1500"
          height="1180"
          decoding="async"
          fetchpriority="high"
          [attr.alt]="i18n.t('start.imageAlt')"
        />
        <button type="button" class="start-gate__button" (click)="start.emit()">
          {{ i18n.t('start.begin') }}
        </button>
        <button
          type="button"
          class="start-gate__info"
          aria-haspopup="dialog"
          (click)="credit.openModal()"
        >
          <span>{{ i18n.t('app.footer') }}</span>
          <span>{{ i18n.t('maniac.madeBy') }} <strong>ManIAcStudio</strong></span>
        </button>
        <app-maniac-credit #credit [showTrigger]="false" />
      </div>
    </section>
  `,
})
export class StartGateComponent {
  protected readonly i18n = inject(I18nService);
  readonly start = output<void>();
}

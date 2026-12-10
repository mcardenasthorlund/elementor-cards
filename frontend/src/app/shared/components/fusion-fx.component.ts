import { Component, computed, inject, input } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { cardName, abilityName, abilityText } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { cardArtFor } from '../../core/card-art';
import type { FusionFxData } from '../../core/fusion-fx';
import { fusionPalette } from '../../core/fusion-palette';

@Component({
  selector: 'app-fusion-fx',
  standalone: true,
  template: `
    @if (data(); as fx) {
      <div
        class="fusion-fx"
        role="status"
        aria-live="assertive"
        [style.--fusion-accent]="palette().accent"
        [style.--fusion-border]="palette().border"
        [style.--fusion-border-strong]="palette().borderStrong"
        [style.--fusion-bg1]="palette().bg1"
        [style.--fusion-bg2]="palette().bg2"
        [style.--fusion-glow]="palette().glow"
        [style.--fusion-flash1]="palette().flash1"
        [style.--fusion-flash2]="palette().flash2"
        [style.--fusion-flash3]="palette().flash3"
      >
        <p class="fusion-fx__title">{{ i18n.t('fusion.title') }}</p>

        <div class="fusion-fx__orbit">
          @for (card of fx.sources; track card.instanceId; let index = $index) {
            <div
              class="fusion-mini"
              [class.fusion-mini--left]="index === 0"
              [class.fusion-mini--right]="index === 1"
            >
              <img [src]="art(card)" [alt]="nameOf(card)" draggable="false" />
              <span class="fusion-mini__name">{{ nameOf(card) }}</span>
            </div>
          }
        </div>

        <span class="fusion-fx__flash"></span>

        <div class="fusion-mini fusion-mini--result">
          <img [src]="art(fx.fused)" [alt]="nameOf(fx.fused)" draggable="false" />
          <span class="fusion-mini__name">{{ nameOf(fx.fused) }}</span>
          <span class="fusion-mini__stats">
            {{ i18n.t('fusion.stats', { hp: fx.fused.maxHp, atk: fx.fused.definition.atk }) }}
          </span>
        </div>

        @if (fusionPassive()) {
          <div class="fusion-ability">
            <p class="fusion-ability__label">{{ i18n.t('fusion.special') }}</p>
            <p class="fusion-ability__name">{{ passiveName() }}</p>
            <p class="fusion-ability__text">{{ passiveText() }}</p>
          </div>
        }

        <span class="fusion-fx__sr">
          {{ i18n.t('fusion.aria', { name: nameOf(fx.fused) }) }}
          @if (fusionPassive()) {
            {{ passiveName() }}: {{ passiveText() }}
          }
        </span>
      </div>
    }
  `,
})
export class FusionFxComponent {
  protected readonly i18n = inject(I18nService);
  readonly data = input<FusionFxData | null>(null);

  protected readonly palette = computed(() =>
    fusionPalette(this.data()?.fused.definition.element ?? 'fuego'),
  );

  protected readonly fusionPassive = computed(
    () => this.data()?.fused.definition.fusionPassive ?? null,
  );

  protected readonly passiveName = computed(() =>
    abilityName(this.i18n, this.fusionPassive()),
  );

  protected readonly passiveText = computed(() =>
    abilityText(this.i18n, this.fusionPassive()),
  );

  protected art(card: CardInstance): string {
    return cardArtFor(card.definition);
  }

  protected nameOf(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }
}

import { Component, input } from '@angular/core';
import type { CardInstance } from '@shared/models/card.model';
import { cardArtFor } from '../../core/card-art';
import type { FusionFxData } from '../../core/fusion-fx';

@Component({
  selector: 'app-fusion-fx',
  standalone: true,
  template: `
    @if (data(); as fx) {
      <div class="fusion-fx" role="status" aria-live="assertive">
        <p class="fusion-fx__title">Fusión</p>

        <div class="fusion-fx__orbit">
          @for (card of fx.sources; track card.instanceId; let index = $index) {
            <div
              class="fusion-mini"
              [class.fusion-mini--left]="index === 0"
              [class.fusion-mini--right]="index === 1"
            >
              <img [src]="art(card)" [alt]="card.definition.name" draggable="false" />
              <span class="fusion-mini__name">{{ card.definition.name }}</span>
            </div>
          }
        </div>

        <span class="fusion-fx__flash"></span>

        <div class="fusion-mini fusion-mini--result">
          <img [src]="art(fx.fused)" [alt]="fx.fused.definition.name" draggable="false" />
          <span class="fusion-mini__name">{{ fx.fused.definition.name }}</span>
          <span class="fusion-mini__stats">
            VID {{ fx.fused.maxHp }} · ATQ {{ fx.fused.definition.atk }}
          </span>
        </div>

        @if (fx.drawn; as drawn) {
          <div class="fusion-mini fusion-mini--drawn">
            <img [src]="art(drawn)" [alt]="drawn.definition.name" draggable="false" />
            <span class="fusion-mini__name">{{ drawn.definition.name }}</span>
            <span class="fusion-mini__stats">Nueva carta</span>
          </div>
        }

        <span class="fusion-fx__sr">
          Las cartas se fusionan en {{ fx.fused.definition.name }}.
        </span>
      </div>
    }
  `,
})
export class FusionFxComponent {
  readonly data = input<FusionFxData | null>(null);

  protected art(card: CardInstance): string {
    return cardArtFor(card.definition);
  }
}

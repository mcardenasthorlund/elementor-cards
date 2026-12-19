import { Component, DestroyRef, effect, inject, input } from '@angular/core';
import type { PlayerResultFx } from '../../core/result-fx';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';

interface OrbitCard {
  index: number;
  x: string;
  y: string;
  rotation: string;
  delay: string;
  duration: string;
}

const VICTORY_CARDS = 16;
const VICTORY_EXPLOSION_MS = 3_300;

@Component({
  selector: 'app-match-result-fx',
  standalone: true,
  template: `
    @if (fx(); as result) {
      @if (result.kind === 'defeat') {
        <div class="result-fx result-fx--defeat" role="status" aria-live="assertive">
          <div class="defeat-fx__aura" aria-hidden="true"></div>

          <div class="defeat-fx__stage" aria-hidden="true">
            <span class="defeat-fx__skull">
              <svg viewBox="0 0 64 64" fill="none">
                <path
                  d="M32 5C17.6 5 9 14.4 9 26.8c0 6.2 2.3 10.8 5.6 13.9v8.1c0 3 2.3 5.2 5.2 5.2h3.1v-5.4h4.2V54h4.4v-5.4h4.9V54h4.4v-5.4h4.2V54h3.1c2.9 0 5.2-2.3 5.2-5.2v-8.1C56.7 37.6 59 33 59 26.8 59 14.4 50.4 5 32 5Z"
                  fill="url(#result-skull)"
                />
                <ellipse cx="22.5" cy="28" rx="6.4" ry="7.4" fill="#090410" />
                <ellipse cx="41.5" cy="28" rx="6.4" ry="7.4" fill="#090410" />
                <ellipse cx="22.5" cy="28" rx="2.6" ry="3.2" fill="#e879f9" />
                <ellipse cx="41.5" cy="28" rx="2.6" ry="3.2" fill="#e879f9" />
                <path d="M32 35.5 28.5 43h7L32 35.5Z" fill="#090410" />
                <path
                  d="M23 47.5h4.4v3.8H23v-3.8Zm6.9 0h4.2v3.8h-4.2v-3.8Zm6.7 0H41v3.8h-4.4v-3.8Z"
                  fill="#090410"
                />
                <defs>
                  <linearGradient id="result-skull" x1="9" y1="5" x2="55" y2="54">
                    <stop stop-color="#f5f3ff" />
                    <stop offset="0.55" stop-color="#c4b5fd" />
                    <stop offset="1" stop-color="#7e22ce" />
                  </linearGradient>
                </defs>
              </svg>
            </span>

            <div class="defeat-fx__card">
              <div class="defeat-fx__half defeat-fx__half--left">
                <div class="defeat-fx__face">
                  <span class="defeat-fx__sigil">✦</span>
                  <span class="defeat-fx__back-label">{{ i18n.t('card.elemental') }}</span>
                </div>
              </div>
              <div class="defeat-fx__half defeat-fx__half--right">
                <div class="defeat-fx__face">
                  <span class="defeat-fx__sigil">✦</span>
                  <span class="defeat-fx__back-label">{{ i18n.t('card.elemental') }}</span>
                </div>
              </div>
              <span class="defeat-fx__crack"></span>
            </div>

            <span class="defeat-fx__flash"></span>

            @for (shard of shards; track shard) {
              <span
                class="defeat-fx__shard"
                [style.--shard-angle]="shard * 45 + 'deg'"
              ></span>
            }
          </div>

          <p class="result-fx__message result-fx__message--defeat">
            {{ i18n.t('result.defeat', { name: result.playerName }) }}
          </p>
        </div>
      } @else {
        <div class="result-fx result-fx--victory" role="status" aria-live="assertive">
          <div class="victory-fx__glow" aria-hidden="true"></div>

          <div class="victory-fx__cards" aria-hidden="true">
            @for (card of victoryCards; track card.index) {
              <span
                class="victory-fx__card"
                [style.--x]="card.x"
                [style.--y]="card.y"
                [style.--rot]="card.rotation"
                [style.--delay]="card.delay"
                [style.animation-delay]="card.delay"
                [style.animation-duration]="card.duration"
              ></span>
            }
          </div>

          <span class="victory-fx__flash" aria-hidden="true"></span>

          <div class="victory-fx__center">
            <span class="victory-fx__trophy" aria-hidden="true">
              <svg viewBox="0 0 96 96" fill="none">
                <path
                  d="M28 12h40v18c0 12.7-8.4 23-20 26.3C36.4 53 28 42.7 28 30V12Z"
                  fill="url(#result-trophy)"
                />
                <path
                  d="M28 18H16v6c0 9.4 6 17.2 14.6 19.6M68 18h12v6c0 9.4-6 17.2-14.6 19.6"
                  stroke="url(#result-trophy)"
                  stroke-width="5"
                  stroke-linecap="round"
                />
                <path d="M44 56h8v14h-8V56Z" fill="url(#result-trophy)" />
                <path
                  d="M30 78c0-4.4 3.6-8 8-8h20c4.4 0 8 3.6 8 8v4H30v-4Z"
                  fill="url(#result-trophy)"
                />
                <path d="M32 14h6v18a10 10 0 0 1-6-9V14Z" fill="#fff7cc" opacity=".55" />
                <defs>
                  <linearGradient id="result-trophy" x1="16" y1="12" x2="80" y2="82">
                    <stop stop-color="#fff7c2" />
                    <stop offset="0.45" stop-color="#fbbf24" />
                    <stop offset="1" stop-color="#b45309" />
                  </linearGradient>
                </defs>
              </svg>
            </span>
            <p class="victory-fx__name">{{ result.playerName }}</p>
            <p class="victory-fx__label">{{ i18n.t('result.victory') }}</p>
          </div>
        </div>
      }
    }
  `,
})
export class MatchResultFxComponent {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly fx = input<PlayerResultFx | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    effect(() => {
      const result = this.fx();
      if (!result) {
        this.audio.stopDefeatTheme(180);
        this.audio.restoreMusic(700);
        return;
      }
      this.audio.duckMusic(220);
      if (result.kind === 'defeat') {
        this.audio.playDefeatCinematic();
      } else {
        this.audio.stopDefeatTheme(140);
        this.audio.playVictoryCinematic();
      }
    });
    destroyRef.onDestroy(() => this.audio.stopDefeatTheme(80));
  }

  protected readonly shards = [0, 1, 2, 3, 4, 5, 6, 7];

  protected readonly victoryCards: OrbitCard[] = Array.from(
    { length: VICTORY_CARDS },
    (_, index) => {
      const angle = (index / VICTORY_CARDS) * Math.PI * 2;
      const delayMs = index * 55;
      const durationMs = Math.max(1_200, (VICTORY_EXPLOSION_MS - delayMs) / 0.64);
      return {
        index,
        x: `${(Math.cos(angle) * 32).toFixed(2)}vmin`,
        y: `${(Math.sin(angle) * 32).toFixed(2)}vmin`,
        rotation: `${Math.round((angle * 180) / Math.PI)}deg`,
        delay: `${delayMs}ms`,
        duration: `${Math.round(durationMs)}ms`,
      };
    },
  );
}

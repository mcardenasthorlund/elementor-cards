import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ModeIntroService, type ModeIntroId } from './mode-intro.service';

interface ModeVisual {
  image: string | null;
  color: string;
}

const MODE_VISUALS: Record<ModeIntroId, ModeVisual> = {
  duel: { image: 'assets/modes/casual.webp', color: '#c4b5fd' },
  royale: { image: 'assets/modes/royale.webp', color: '#fcd34d' },
  story: { image: 'assets/modes/story.webp', color: '#f0abfc' },
  bot: { image: 'assets/modes/bot.webp', color: '#a78bfa' },
  dev: { image: null, color: '#67e8f9' },
  cinema: { image: null, color: '#5eead4' },
};

@Component({
  selector: 'app-mode-intro-transition',
  standalone: true,
  template: `
    @if (intro.state(); as state) {
      <div
        class="mode-intro"
        [class.mode-intro--preparing]="state.phase === 'preparing'"
        [class.mode-intro--covering]="state.phase === 'covering'"
        [class.mode-intro--revealed]="state.phase === 'revealed'"
        [class.mode-intro--hiding]="state.phase === 'hiding'"
        [class.mode-intro--opening]="state.phase === 'opening'"
        [style.--intro-color]="visual(state.mode).color"
        aria-hidden="true"
      >
        <div class="mode-intro__backdrop"></div>

        <div
          class="mode-intro__emblem"
          [class.mode-intro__emblem--visible]="state.phase === 'revealed'"
        >
          @if (state.mode === 'cinema') {
            <span class="mode-intro__dev-icon">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.5v13l11-6.5L8 5.5Z" />
              </svg>
            </span>
          } @else if (visual(state.mode).image; as image) {
            <img
              [src]="image"
              width="256"
              height="256"
              alt=""
              class="mode-intro__image"
            />
          } @else {
            <span class="mode-intro__dev-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
                <path d="m6.5 9 3 3-3 3" />
                <path d="M13 15h4.5" />
              </svg>
            </span>
          }
          <p class="mode-intro__label">{{ label(state.mode) }}</p>
        </div>

        <div class="mode-intro__panel mode-intro__panel--left"></div>
        <div class="mode-intro__panel mode-intro__panel--right"></div>
      </div>
    }
  `,
})
export class ModeIntroTransitionComponent {
  protected readonly intro = inject(ModeIntroService);
  private readonly i18n = inject(I18nService);

  protected visual(mode: ModeIntroId): ModeVisual {
    return MODE_VISUALS[mode];
  }

  protected label(mode: ModeIntroId): string {
    switch (mode) {
      case 'duel':
        return this.i18n.t('home.casualMode');
      case 'royale':
        return this.i18n.t('home.royaleMode');
      case 'story':
        return this.i18n.t('home.storyMode');
      case 'bot':
        return this.i18n.t('home.botMode');
      case 'dev':
        return this.i18n.t('home.devMode');
      case 'cinema':
        return this.i18n.t('home.cinemaTag');
    }
  }
}

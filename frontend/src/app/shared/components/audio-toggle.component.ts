import { Component, computed, inject } from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-audio-toggle',
  standalone: true,
  template: `
    <button
      type="button"
      class="audio-toggle"
      [class.audio-toggle--muted]="!anyEnabled()"
      [attr.aria-label]="i18n.t('audio.toggleAria')"
      [attr.title]="i18n.t('audio.menu')"
      (click)="audio.openSettings()"
    >
      <svg
        class="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 9v6h4l5 4V5L8 9H4Z" />
        @if (anyEnabled()) {
          <path d="M16 8.5a5 5 0 0 1 0 7" />
          <path d="M18.8 5.8a9 9 0 0 1 0 12.4" />
        } @else {
          <path d="m16 9 5 6" />
          <path d="m21 9-5 6" />
        }
      </svg>
    </button>
  `,
})
export class AudioToggleComponent {
  protected readonly audio = inject(AudioService);
  protected readonly i18n = inject(I18nService);
  protected readonly anyEnabled = computed(
    () => this.audio.sfxEnabled() || this.audio.musicEnabled(),
  );
}

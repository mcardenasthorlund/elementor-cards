import { Component, HostListener, inject } from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-audio-settings-modal',
  standalone: true,
  template: `
    @if (audio.settingsOpen()) {
      <div
        class="fixed inset-0 z-[250] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="i18n.t('audio.title')"
      >
        <div class="glass fade-in w-full max-w-sm rounded-3xl p-5 shadow-2xl">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-300">
                {{ i18n.t('audio.menu') }}
              </p>
              <h2 class="mt-1 text-xl font-black text-white">{{ i18n.t('audio.title') }}</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 transition hover:bg-white/10"
              [attr.aria-label]="i18n.t('common.close')"
              (click)="audio.closeSettings()"
            >
              ✕
            </button>
          </div>

          <p class="mt-2 text-xs leading-relaxed text-slate-400">{{ i18n.t('audio.subtitle') }}</p>

          <div class="mt-4 space-y-2">
            <button
              type="button"
              class="audio-setting-row"
              role="switch"
              [attr.aria-checked]="audio.sfxEnabled()"
              (click)="audio.setSfx(!audio.sfxEnabled())"
            >
              <span class="min-w-0 text-left">
                <span class="block text-sm font-bold text-white">{{ i18n.t('audio.sfx') }}</span>
                <span class="mt-0.5 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('audio.sfxHint') }}
                </span>
              </span>
              <span class="audio-switch" [class.audio-switch--on]="audio.sfxEnabled()">
                <span class="audio-switch__thumb"></span>
                <span class="sr-only">
                  {{ audio.sfxEnabled() ? i18n.t('audio.on') : i18n.t('audio.off') }}
                </span>
              </span>
            </button>

            <button
              type="button"
              class="audio-setting-row"
              role="switch"
              [attr.aria-checked]="audio.musicEnabled()"
              (click)="audio.setMusic(!audio.musicEnabled())"
            >
              <span class="min-w-0 text-left">
                <span class="block text-sm font-bold text-white">{{ i18n.t('audio.music') }}</span>
                <span class="mt-0.5 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('audio.musicHint') }}
                </span>
              </span>
              <span class="audio-switch" [class.audio-switch--on]="audio.musicEnabled()">
                <span class="audio-switch__thumb"></span>
                <span class="sr-only">
                  {{ audio.musicEnabled() ? i18n.t('audio.on') : i18n.t('audio.off') }}
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AudioSettingsModalComponent {
  protected readonly audio = inject(AudioService);
  protected readonly i18n = inject(I18nService);

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    if (this.audio.settingsOpen()) this.audio.closeSettings();
  }
}

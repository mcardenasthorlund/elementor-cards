import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-language-toggle',
  standalone: true,
  template: `
    <div
      class="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-slate-950/70 p-0.5 shadow-lg shadow-black/20 backdrop-blur"
      role="group"
      [attr.aria-label]="i18n.t('language.switchAria')"
    >
      <button
        type="button"
        class="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black transition sm:gap-1"
        [class.bg-white]="!i18n.isEnglish()"
        [class.text-slate-950]="!i18n.isEnglish()"
        [class.text-slate-400]="i18n.isEnglish()"
        [attr.aria-pressed]="!i18n.isEnglish()"
        [attr.aria-label]="i18n.t('language.spanish')"
        [attr.title]="i18n.t('language.spanish')"
        (click)="i18n.setLocale('es')"
      >
        <svg
          class="h-3 w-[18px] shrink-0 rounded-[2px]"
          viewBox="0 0 24 16"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#AA151B" />
          <rect y="4" width="24" height="8" fill="#F1BF00" />
        </svg>
        <span class="hidden sm:inline">ES</span>
      </button>
      <button
        type="button"
        class="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-black transition sm:gap-1"
        [class.bg-white]="i18n.isEnglish()"
        [class.text-slate-950]="i18n.isEnglish()"
        [class.text-slate-400]="!i18n.isEnglish()"
        [attr.aria-pressed]="i18n.isEnglish()"
        [attr.aria-label]="i18n.t('language.english')"
        [attr.title]="i18n.t('language.english')"
        (click)="i18n.setLocale('en')"
      >
        <svg
          class="h-3 w-[18px] shrink-0 rounded-[2px]"
          viewBox="0 0 24 16"
          aria-hidden="true"
        >
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0 24 16M24 0 0 16" stroke="#ffffff" stroke-width="4.8" />
          <path d="M0 0 24 16M24 0 0 16" stroke="#C8102E" stroke-width="1.6" />
          <path d="M12 0v16M0 8h24" stroke="#ffffff" stroke-width="6.4" />
          <path d="M12 0v16M0 8h24" stroke="#C8102E" stroke-width="3.2" />
        </svg>
        <span class="hidden sm:inline">EN</span>
      </button>
    </div>
  `,
})
export class LanguageToggleComponent {
  protected readonly i18n = inject(I18nService);
}

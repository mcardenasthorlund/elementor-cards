import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  BOT_DIFFICULTIES,
  isBotDifficulty,
  type BotDifficulty,
} from '@shared/index';
import { LocalGameService } from '../../core/local-game.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { ManiacCreditComponent } from '../../shared/components/maniac-credit.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { AmbientBackdropComponent } from './ambient-backdrop.component';
import { AmbientDuelComponent } from './ambient-duel.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    AmbientBackdropComponent,
    AmbientDuelComponent,
    LanguageToggleComponent,
    ManiacCreditComponent,
    RulesModalComponent,
  ],
  template: `
    <app-ambient-backdrop />
    <app-ambient-duel />
    <main class="app-shell relative z-10 flex min-h-[100dvh] flex-col">
      <div class="absolute right-3 top-3 z-20">
        <app-language-toggle />
      </div>
      <section class="fade-in flex flex-1 flex-col items-center justify-center py-6 text-center">
        <div class="relative w-[210px] sm:w-[280px]">
          <div class="absolute inset-0 -z-10 rounded-full bg-cyan-400/20 blur-3xl"></div>
          <img
            src="assets/logo.webp"
            alt="Element Fights"
            width="560"
            height="389"
            decoding="async"
            class="h-auto w-full object-contain drop-shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          />
        </div>
        <p class="mt-3 text-[10px] font-bold uppercase tracking-[0.38em] text-cyan-300">{{ i18n.t('home.tagline') }}</p>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          {{ i18n.t('home.intro') }}
        </p>

        <div class="mt-6 grid w-full max-w-3xl gap-3 text-left sm:grid-cols-3">
          <button
            type="button"
            class="glass-soft group relative overflow-hidden rounded-3xl border border-violet-300/25 p-4 transition hover:border-violet-300/60 hover:bg-violet-400/10"
            (click)="openCasual()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-400/20 blur-2xl"></span>
            <span class="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <img
                src="assets/modes/casual.webp"
                width="256"
                height="256"
                alt=""
                decoding="async"
                class="h-20 w-20 shrink-0 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-violet-300">
                  {{ i18n.t('home.duelTag') }}
                </span>
                <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                  {{ i18n.t('home.casualMode') }}
                </span>
                <span class="mt-1 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('home.casualIntro') }}
                </span>
              </span>
            </span>
          </button>

          <button
            type="button"
            class="glass-soft group relative overflow-hidden rounded-3xl border border-amber-300/25 p-4 transition hover:border-amber-300/60 hover:bg-amber-400/10"
            (click)="openRoyale()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-400/20 blur-2xl"></span>
            <span class="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <img
                src="assets/modes/royale.webp"
                width="256"
                height="256"
                alt=""
                decoding="async"
                class="h-20 w-20 shrink-0 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-amber-300">
                  {{ i18n.t('home.royaleMode') }}
                </span>
                <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                  {{ i18n.t('home.playRoyale') }}
                </span>
                <span class="mt-1 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('home.royaleIntro') }}
                </span>
              </span>
            </span>
          </button>

          <button
            type="button"
            class="glass-soft group relative overflow-hidden rounded-3xl border border-fuchsia-300/25 p-4 text-left transition hover:border-fuchsia-300/60 hover:bg-fuchsia-400/10"
            (click)="openStory()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl"></span>
            <div class="relative flex items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <img
                src="assets/modes/story.webp"
                width="256"
                height="256"
                alt=""
                decoding="async"
                class="h-20 w-20 shrink-0 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-fuchsia-300">
                  {{ i18n.t('home.storyTag') }}
                </span>
                <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                  {{ i18n.t('home.storyMode') }}
                </span>
                <span class="mt-1 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('home.storyIntro') }}
                </span>
                <span class="mt-2 flex items-center gap-1 text-[10px] font-black text-fuchsia-200">
                  {{ i18n.t('story.enterMap') }}
                  <span aria-hidden="true">›</span>
                </span>
              </span>
            </div>
          </button>
        </div>

        <div class="mt-3 grid w-full max-w-3xl gap-3 text-left sm:grid-cols-2">
          <button
            type="button"
            class="glass-soft relative overflow-hidden rounded-2xl p-3 text-left transition hover:bg-white/10 sm:text-center"
            (click)="openBot()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-violet-400/15 blur-2xl"></span>
            <span class="relative block">
              <img
                src="assets/modes/bot.webp"
                width="256"
                height="256"
                alt=""
                decoding="async"
                class="mx-auto h-20 w-20 object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span class="mt-2 block text-[9px] font-bold uppercase tracking-[0.22em] text-violet-300">
                {{ i18n.t('home.singlePlayerMode') }}
              </span>
              <span class="block text-sm font-black text-white">{{ i18n.t('home.botMode') }}</span>
              <span class="mt-1 block text-[10px] leading-snug text-slate-500">
                {{ i18n.t('home.botIntro') }}
              </span>
              <span class="mt-2 flex items-center justify-center gap-1 text-[10px] font-black text-violet-200">
                {{ i18n.t('home.playBot') }}
                <span aria-hidden="true">›</span>
              </span>
            </span>
          </button>

          <div class="glass-soft relative overflow-hidden rounded-2xl p-3 sm:text-center">
            <div class="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-cyan-400/15 blur-2xl"></div>
            <div class="relative">
              <div class="flex items-center gap-2 sm:flex-col sm:items-center">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center text-cyan-300 sm:h-12 sm:w-12">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-8 w-8 sm:h-10 sm:w-10"
                    aria-hidden="true"
                  >
                    <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
                    <path d="m6.5 9 3 3-3 3" />
                    <path d="M13 15h4.5" />
                  </svg>
                </span>
                <div class="min-w-0">
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">
                    {{ i18n.t('home.testMode') }}
                  </p>
                  <h3 class="text-sm font-black text-white">{{ i18n.t('home.devMode') }}</h3>
                </div>
              </div>
              <p class="mt-2 text-[10px] leading-snug text-slate-500">
                {{ i18n.t('home.devIntro') }}
              </p>
              <div class="mt-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-2 text-[9px] leading-snug text-slate-500">
                {{ i18n.t('home.devHint') }}
              </div>
              <button
                type="button"
                class="mt-2 w-full rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-2.5 text-xs font-black text-cyan-100 transition hover:bg-cyan-400/20"
                (click)="startDev()"
              >
                {{ i18n.t('home.openDev') }}
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="glass-soft mt-3 flex w-full max-w-2xl items-center gap-3 rounded-2xl p-4 text-left transition hover:bg-white/10"
          [attr.aria-label]="i18n.t('home.rulesAria')"
          (click)="rulesOpen.set(true)"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-300/25 bg-cyan-400/10 text-cyan-300"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
              <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
            </svg>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[9px] font-bold uppercase tracking-[0.2em] text-cyan-300">
              {{ i18n.t('home.learn') }}
            </span>
            <span class="block text-sm font-black text-white">{{ i18n.t('home.instructions') }}</span>
            <span class="mt-0.5 block text-[10px] leading-snug text-slate-500">
              {{ i18n.t('home.instructionsHelp') }}
            </span>
          </span>
          <span class="text-lg text-slate-500" aria-hidden="true">›</span>
        </button>
      </section>

      <footer class="pb-2 text-center text-[10px] text-slate-600">
        {{ i18n.t('home.footer') }}
      </footer>
    </main>

    @if (pendingMode(); as mode) {
      <div
        class="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        (click)="pendingMode.set(null)"
      >
        <div
          class="glass fade-in w-full max-w-sm rounded-3xl p-5 text-center"
          role="dialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300">
            {{ i18n.t('home.confirmMatch') }}
          </p>
          <h2 class="mt-1 text-xl font-black text-white">
            {{ mode === 'bot' ? i18n.t('home.botMode') : i18n.t('home.devMode') }}
          </h2>
          <p class="mt-2 text-xs leading-relaxed text-slate-400">
            @if (mode === 'bot') {
              {{ i18n.t('home.chooseDifficulty') }}
            } @else {
              {{ i18n.t('home.confirmDevLine') }}
            }
          </p>
          @if (mode === 'bot') {
            <div
              class="mt-3 grid grid-cols-2 gap-1.5"
              role="group"
              [attr.aria-label]="i18n.t('home.difficultyGroup')"
            >
              @for (option of difficulties; track option.value) {
                <button
                  type="button"
                  [attr.aria-pressed]="difficulty() === option.value"
                  [class]="
                    difficulty() === option.value
                      ? 'rounded-lg border border-violet-300/60 bg-violet-400/20 px-2 py-2 text-[10px] font-black text-violet-100'
                      : 'rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[10px] font-bold text-slate-400 transition hover:bg-white/10'
                  "
                  (click)="setDifficulty(option.value)"
                >
                  {{ difficultyOptionLabel(option.value) }}
                </button>
              }
            </div>
            <p class="mt-2 text-[10px] text-slate-500">
              {{ i18n.t('home.confirmBotLine', { difficulty: difficultyLabel() }) }}
            </p>
          }
          <div class="mt-4 flex flex-col gap-2">
            <button
              type="button"
              class="w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-200"
              (click)="confirmStart(mode)"
            >
              {{ mode === 'bot' ? i18n.t('home.playBot') : i18n.t('home.startYes') }}
            </button>
            <button
              type="button"
              class="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
              (click)="pendingMode.set(null)"
            >
              {{ i18n.t('common.cancel') }}
            </button>
          </div>
        </div>
      </div>
    }

    <app-rules-modal [open]="rulesOpen()" (close)="rulesOpen.set(false)" />
    <app-maniac-credit />
  `,
})
export class HomeComponent {
  protected readonly i18n = inject(I18nService);
  private readonly local = inject(LocalGameService);
  private readonly router = inject(Router);

  private readonly difficultyKeys: Record<BotDifficulty, 'difficulty.easy' | 'difficulty.normal' | 'difficulty.hard' | 'difficulty.expert'> = {
    easy: 'difficulty.easy',
    normal: 'difficulty.normal',
    hard: 'difficulty.hard',
    expert: 'difficulty.expert',
  };

  protected readonly rulesOpen = signal(false);
  protected readonly difficulties = BOT_DIFFICULTIES;
  protected readonly difficulty = signal<BotDifficulty>(this.readDifficulty());
  protected readonly difficultyLabel = computed(() =>
    this.i18n.t(this.difficultyKeys[this.difficulty()]),
  );
  protected readonly pendingMode = signal<'bot' | 'dev' | null>(null);

  protected difficultyOptionLabel(value: BotDifficulty): string {
    return this.i18n.t(this.difficultyKeys[value]);
  }

  protected setDifficulty(value: BotDifficulty): void {
    this.difficulty.set(value);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('elemental.bot.difficulty', value);
    }
  }

  protected openCasual(): void {
    void this.router.navigate(['/online']);
  }

  protected openBot(): void {
    this.pendingMode.set('bot');
  }

  protected startDev(): void {
    this.pendingMode.set('dev');
  }

  protected openRoyale(): void {
    void this.router.navigate(['/royale']);
  }

  protected openStory(): void {
    void this.router.navigate(['/story']);
  }

  protected confirmStart(mode: 'bot' | 'dev'): void {
    this.pendingMode.set(null);
    if (mode === 'bot') {
      this.local.startBotGame(this.difficulty());
    } else {
      this.local.startDevGame();
    }
    void this.router.navigate(['/game']);
  }

  private readDifficulty(): BotDifficulty {
    if (typeof localStorage === 'undefined') return 'normal';
    const stored = localStorage.getItem('elemental.bot.difficulty') ?? '';
    return isBotDifficulty(stored) ? stored : 'normal';
  }
}

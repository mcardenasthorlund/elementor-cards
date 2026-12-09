import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  BOT_DIFFICULTIES,
  isBotDifficulty,
  type BotDifficulty,
} from '@shared/index';
import { LocalGameService } from '../../core/local-game.service';
import { OnlineGameService } from '../../core/online-game.service';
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
            src="assets/logo.png"
            alt="Element Fights"
            class="h-auto w-full object-contain drop-shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
          />
        </div>
        <p class="mt-3 text-[10px] font-bold uppercase tracking-[0.38em] text-cyan-300">{{ i18n.t('home.tagline') }}</p>
        <p class="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          {{ i18n.t('home.intro') }}
        </p>

        <div class="glass relative mt-6 w-full max-w-md overflow-hidden rounded-3xl border-violet-300/20 p-4 text-left sm:p-5">
          <div class="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-violet-400/20 blur-3xl"></div>
          <div class="relative">
            <div class="flex items-center justify-between gap-2">
              <div>
                <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-violet-300">{{ i18n.t('home.mainMode') }}</p>
                <h2 class="text-2xl font-black text-white">{{ i18n.t('home.playOnline') }}</h2>
              </div>
              <span class="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-bold text-emerald-200">
                {{ i18n.t('home.roomsBadge') }}
              </span>
            </div>
            <p class="mt-1 text-[11px] leading-relaxed text-slate-400">
              {{ i18n.t('home.onlineHelp') }}
            </p>

            <label class="mt-4 block">
              <span class="text-[10px] font-bold uppercase tracking-widest text-slate-400">{{ i18n.t('home.yourName') }}</span>
              <input
                type="text"
                maxlength="16"
                [value]="onlineName()"
                (input)="updateOnlineName($event)"
                class="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-white outline-none transition placeholder:text-slate-500 focus:border-violet-300/60 focus:bg-white/10"
                [attr.placeholder]="i18n.t('home.playerPlaceholder')"
              />
            </label>

            <button
              type="button"
              class="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-violet-500/20 transition hover:from-violet-200 hover:to-fuchsia-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              [disabled]="busy()"
              (click)="createOnline()"
            >
              {{ busy() ? i18n.t('home.creating') : i18n.t('home.createRoom') }}
            </button>

            @if (game.hasSession()) {
              <button
                type="button"
                class="mt-2 w-full rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-400/20"
                (click)="continueSession()"
              >
                {{ i18n.t('home.continueSession') }}
              </button>
            }

            <div class="my-4 flex items-center gap-3">
              <span class="h-px flex-1 bg-white/10"></span>
              <span class="text-[9px] font-bold uppercase tracking-widest text-slate-500">{{ i18n.t('home.orJoin') }}</span>
              <span class="h-px flex-1 bg-white/10"></span>
            </div>

            <div class="flex gap-2">
              <input
                type="text"
                maxlength="8"
                [value]="joinCode()"
                (input)="updateCode($event)"
                class="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 font-mono text-sm font-bold uppercase tracking-[0.16em] text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/10"
                placeholder="ELM-49K"
                (keydown.enter)="joinOnline()"
              />
              <button
                type="button"
                class="rounded-xl bg-white px-4 py-2.5 text-xs font-black text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
                [disabled]="busy() || joinCode().trim().length < 3"
                (click)="joinOnline()"
              >
                {{ i18n.t('home.join') }}
              </button>
            </div>

            @if (game.error(); as message) {
              <p class="mt-2 rounded-lg border border-rose-300/20 bg-rose-400/10 px-2.5 py-1.5 text-[10px] font-semibold text-rose-200">
                {{ message }}
              </p>
            }
          </div>
        </div>

        <button
          type="button"
          class="glass-soft mt-3 flex w-full max-w-md items-center gap-3 rounded-2xl border-amber-300/20 p-4 text-left transition hover:bg-white/10"
          (click)="openRoyale()"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/30 bg-amber-400/10 text-lg">
            ⚔️
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[9px] font-bold uppercase tracking-[0.2em] text-amber-300">
              {{ i18n.t('home.royaleMode') }}
            </span>
            <span class="block text-sm font-black text-white">{{ i18n.t('home.playRoyale') }}</span>
            <span class="mt-0.5 block text-[10px] leading-snug text-slate-500">
              {{ i18n.t('home.royaleIntro') }}
            </span>
          </span>
          <span class="text-lg text-slate-500" aria-hidden="true">›</span>
        </button>

        <div class="mt-3 grid w-full max-w-2xl gap-3 text-left sm:grid-cols-2">
          <div class="glass-soft relative overflow-hidden rounded-2xl p-3">
            <div class="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-violet-400/15 blur-2xl"></div>
            <div class="relative">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-violet-300">
                    {{ i18n.t('home.singlePlayerMode') }}
                  </p>
                  <h3 class="text-sm font-black text-white">{{ i18n.t('home.botMode') }}</h3>
                </div>
                <span class="text-lg">🤖</span>
              </div>
              <p class="mt-1 text-[10px] leading-snug text-slate-500">
                {{ i18n.t('home.botIntro') }}
              </p>

              <div class="mt-2 grid grid-cols-2 gap-1.5" role="group" [attr.aria-label]="i18n.t('home.difficultyGroup')">
                @for (option of difficulties; track option.value) {
                  <button
                    type="button"
                    [attr.aria-pressed]="difficulty() === option.value"
                    [class]="
                      difficulty() === option.value
                        ? 'rounded-lg border border-violet-300/60 bg-violet-400/20 px-2 py-1.5 text-[10px] font-black text-violet-100'
                        : 'rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[10px] font-bold text-slate-400 transition hover:bg-white/10'
                    "
                    (click)="setDifficulty(option.value)"
                  >
                    {{ difficultyOptionLabel(option.value) }}
                  </button>
                }
              </div>

              <button
                type="button"
                class="mt-2 w-full rounded-xl border border-violet-300/30 bg-violet-400/10 px-4 py-2.5 text-xs font-black text-violet-100 transition hover:bg-violet-400/20"
                (click)="startBot()"
              >
                {{ i18n.t('home.playBot') }}
              </button>
            </div>
          </div>

          <div class="glass-soft relative overflow-hidden rounded-2xl p-3">
            <div class="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-cyan-400/15 blur-2xl"></div>
            <div class="relative">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <p class="text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">
                    {{ i18n.t('home.testMode') }}
                  </p>
                  <h3 class="text-sm font-black text-white">{{ i18n.t('home.devMode') }}</h3>
                </div>
                <span class="text-lg">🛠️</span>
              </div>
              <p class="mt-1 text-[10px] leading-snug text-slate-500">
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
              {{ i18n.t('home.confirmBotLine', { difficulty: difficultyLabel() }) }}
            } @else {
              {{ i18n.t('home.confirmDevLine') }}
            }
          </p>
          <div class="mt-4 flex flex-col gap-2">
            <button
              type="button"
              class="w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-slate-950 transition hover:bg-cyan-200"
              (click)="confirmStart(mode)"
            >
              {{ i18n.t('home.startYes') }}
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
  protected readonly game = inject(OnlineGameService);
  private readonly local = inject(LocalGameService);
  private readonly router = inject(Router);

  private readonly difficultyKeys: Record<BotDifficulty, 'difficulty.easy' | 'difficulty.normal' | 'difficulty.hard' | 'difficulty.expert'> = {
    easy: 'difficulty.easy',
    normal: 'difficulty.normal',
    hard: 'difficulty.hard',
    expert: 'difficulty.expert',
  };

  protected readonly onlineName = signal(this.readName());
  protected readonly joinCode = signal('');
  protected readonly busy = signal(false);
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

  protected updateOnlineName(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.onlineName.set(value);
    if (typeof localStorage !== 'undefined') localStorage.setItem('elemental.online.name', value);
  }

  protected updateCode(event: Event): void {
    this.joinCode.set((event.target as HTMLInputElement).value.toUpperCase());
  }

  protected async createOnline(): Promise<void> {
    this.busy.set(true);
    this.game.connect();
    const ok = await this.game.createRoom(this.onlineName().trim() || this.i18n.t('common.player'));
    this.busy.set(false);
    if (ok) void this.router.navigate(['/online']);
  }

  protected async joinOnline(): Promise<void> {
    const code = this.joinCode().trim();
    if (code.length < 3) return;
    this.busy.set(true);
    this.game.connect();
    const ok = await this.game.joinRoom(code, this.onlineName().trim() || this.i18n.t('common.player'));
    this.busy.set(false);
    if (ok) void this.router.navigate(['/online']);
  }

  protected continueSession(): void {
    void this.router.navigate(['/online']);
  }

  protected startBot(): void {
    this.pendingMode.set('bot');
  }

  protected startDev(): void {
    this.pendingMode.set('dev');
  }

  protected openRoyale(): void {
    void this.router.navigate(['/royale']);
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

  private readName(): string {
    if (typeof localStorage === 'undefined') return this.i18n.t('common.player');
    return localStorage.getItem('elemental.online.name') ?? this.i18n.t('common.player');
  }
}

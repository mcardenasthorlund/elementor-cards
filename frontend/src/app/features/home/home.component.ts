import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  BOT_DIFFICULTIES,
  isBotDifficulty,
  type BotDifficulty,
} from '@shared/index';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { LocalGameService } from '../../core/local-game.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { OnlineGameService } from '../../core/online-game.service';
import { PROMO_MEDIA } from '../../core/promo-media';
import { AccountChipComponent } from '../../shared/components/account-chip.component';
import { AudioToggleComponent } from '../../shared/components/audio-toggle.component';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { ManiacCreditComponent } from '../../shared/components/maniac-credit.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { OnlineLobbyComponent } from '../online/online-lobby.component';
import { AmbientBackdropComponent } from './ambient-backdrop.component';
import { AmbientDuelComponent } from './ambient-duel.component';
import { ModeIntroService } from './mode-intro.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    AccountChipComponent,
    AmbientBackdropComponent,
    AmbientDuelComponent,
    AudioToggleComponent,
    LanguageToggleComponent,
    ManiacCreditComponent,
    OnlineLobbyComponent,
    RulesModalComponent,
  ],
  template: `
    <app-ambient-backdrop />
    <app-ambient-duel />
    <main class="app-shell relative z-10 flex min-h-[100dvh] flex-col">
      <div class="absolute right-3 top-3 z-20 flex items-center gap-2">
        <app-account-chip />
        <app-audio-toggle />
        <app-language-toggle />
      </div>
      <section class="fade-in flex flex-1 flex-col items-center justify-center py-6 text-center">
        <div class="relative w-[210px] sm:w-[280px]">
          <div class="absolute inset-0 -z-10 rounded-full bg-cyan-400/20 blur-3xl"></div>
          <img
            src="assets/logo.webp"
            alt="Elemental Fights"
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
            class="glass-soft group relative h-full overflow-hidden rounded-3xl border border-violet-300/25 p-4 transition hover:border-violet-300/60 hover:bg-violet-400/10 sm:text-center"
            (click)="openCasual()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-400/20 blur-2xl"></span>
            <span class="relative flex h-full items-start gap-3 sm:flex-col sm:items-center sm:text-center">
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
                @if (onlineNotice(); as notice) {
                  <span
                    class="mt-1 inline-flex rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-wider"
                    [class.border-amber-300/40]="notice === 'maintenance'"
                    [class.bg-amber-400/15]="notice === 'maintenance'"
                    [class.text-amber-200]="notice === 'maintenance'"
                    [class.border-rose-300/40]="notice === 'roomsFull'"
                    [class.bg-rose-400/15]="notice === 'roomsFull'"
                    [class.text-rose-200]="notice === 'roomsFull'"
                  >
                    {{
                      notice === 'maintenance'
                        ? i18n.t('online.badgeMaintenance')
                        : i18n.t('online.badgeRoomsFull')
                    }}
                  </span>
                }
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
            class="glass-soft group relative h-full overflow-hidden rounded-3xl border border-amber-300/25 p-4 transition hover:border-amber-300/60 hover:bg-amber-400/10 sm:text-center"
            (click)="openRoyale()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-amber-400/20 blur-2xl"></span>
            <span class="relative flex h-full items-start gap-3 sm:flex-col sm:items-center sm:text-center">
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
                @if (onlineNotice(); as notice) {
                  <span
                    class="mt-1 inline-flex rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-wider"
                    [class.border-amber-300/40]="notice === 'maintenance'"
                    [class.bg-amber-400/15]="notice === 'maintenance'"
                    [class.text-amber-200]="notice === 'maintenance'"
                    [class.border-rose-300/40]="notice === 'roomsFull'"
                    [class.bg-rose-400/15]="notice === 'roomsFull'"
                    [class.text-rose-200]="notice === 'roomsFull'"
                  >
                    {{
                      notice === 'maintenance'
                        ? i18n.t('online.badgeMaintenance')
                        : i18n.t('online.badgeRoomsFull')
                    }}
                  </span>
                }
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
            class="glass-soft group relative h-full overflow-hidden rounded-3xl border border-fuchsia-300/25 p-4 transition hover:border-fuchsia-300/60 hover:bg-fuchsia-400/10 sm:text-center"
            (click)="openStory()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-fuchsia-400/20 blur-2xl"></span>
            <span class="relative flex h-full items-start gap-3 sm:flex-col sm:items-center sm:text-center">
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
              </span>
            </span>
          </button>
        </div>

        <div class="mt-3 grid w-full max-w-3xl gap-3 text-left sm:grid-cols-2">
          <button
            type="button"
            class="glass-soft group relative h-full overflow-hidden rounded-3xl border border-violet-300/25 p-4 transition hover:border-violet-300/60 hover:bg-violet-400/10 sm:text-center"
            (click)="openBot()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-violet-400/20 blur-2xl"></span>
            <span class="relative flex h-full items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <img
                src="assets/modes/bot.webp"
                width="256"
                height="256"
                alt=""
                decoding="async"
                class="h-20 w-20 shrink-0 object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-violet-300">
                  {{ i18n.t('home.singlePlayerMode') }}
                </span>
                <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                  {{ i18n.t('home.botMode') }}
                </span>
                <span class="mt-1 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('home.botIntro') }}
                </span>
              </span>
            </span>
          </button>

          <button
            type="button"
            class="glass-soft group relative h-full overflow-hidden rounded-3xl border border-cyan-300/25 p-4 transition hover:border-cyan-300/60 hover:bg-cyan-400/10 sm:text-center"
            (click)="startDev()"
          >
            <span class="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-cyan-400/20 blur-2xl"></span>
            <span class="relative flex h-full items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <span class="flex h-20 w-20 shrink-0 items-center justify-center text-cyan-300 sm:h-24 sm:w-24">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="h-full w-full p-1"
                  aria-hidden="true"
                >
                  <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
                  <path d="m6.5 9 3 3-3 3" />
                  <path d="M13 15h4.5" />
                </svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">
                  {{ i18n.t('home.testMode') }}
                </span>
                <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                  {{ i18n.t('home.devMode') }}
                </span>
                <span class="mt-1 block text-[10px] leading-snug text-slate-400">
                  {{ i18n.t('home.devIntro') }}
                </span>
              </span>
            </span>
          </button>
        </div>

        <button
          type="button"
          class="glass-soft group relative mt-3 w-full max-w-3xl overflow-hidden rounded-3xl border border-cyan-300/25 text-left transition hover:border-cyan-300/60"
          (click)="openCinema()"
        >
          <span class="relative block aspect-video w-full overflow-hidden">
            <img
              [src]="promo().cover"
              alt=""
              referrerpolicy="no-referrer"
              decoding="async"
              class="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-[1.02] group-hover:opacity-90"
            />
            <span class="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent"></span>
            <span class="absolute inset-0 flex items-center justify-center">
              <span class="cinema-play" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5L8 5.5Z" />
                </svg>
              </span>
            </span>
            <span class="absolute inset-x-0 bottom-0 p-4">
              <span class="block text-[9px] font-bold uppercase tracking-[0.22em] text-teal-300">
                {{ i18n.t('home.cinemaTag') }}
              </span>
              <span class="mt-0.5 block text-lg font-black leading-tight text-white">
                {{ i18n.t('home.cinemaTitle') }}
              </span>
              <span class="mt-1 block text-[10px] leading-snug text-slate-300">
                {{ i18n.t('home.cinemaIntro') }}
              </span>
            </span>
          </span>
        </button>

        <button
          type="button"
          class="glass-soft mt-3 flex w-full max-w-2xl items-center gap-3 rounded-2xl p-4 text-left transition hover:bg-white/10"
          [attr.aria-label]="i18n.t('home.rulesAria')"
          (click)="openRules()"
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

    @if (onlineModal(); as mode) {
      <div class="online-modal-backdrop" (click)="closeOnlineModal()">
        <div class="online-modal-panel" (click)="$event.stopPropagation()">
          <app-online-lobby
            [modal]="true"
            [mode]="mode"
            (closed)="closeOnlineModal()"
          />
        </div>
      </div>
    }

    @if (cinemaOpen()) {
      <div
        class="cinema-overlay"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="i18n.t('home.cinemaTitle')"
      >
        <div class="cinema-overlay__bar">
          <button type="button" class="cinema-overlay__action" (click)="openFullscreen()">
            ⛶ {{ i18n.t('home.fullscreen') }}
          </button>
          <button type="button" class="cinema-overlay__close" (click)="closeCinema()">
            ✕ {{ i18n.t('home.closeCinema') }}
          </button>
        </div>

        <div id="cinema-player" class="cinema-player">
          @if (!cinemaError()) {
            <video
              [src]="promo().video"
              [poster]="promo().cover"
              controls
              autoplay
              playsinline
              preload="metadata"
              (error)="cinemaError.set(true)"
            ></video>
          } @else {
            <div class="cinema-error">
              <p>{{ i18n.t('home.videoError') }}</p>
              <a [href]="promo().video" target="_blank" rel="noopener noreferrer">
                {{ i18n.t('home.openVideo') }}
              </a>
            </div>
          }
        </div>
      </div>
    }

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
              {{ i18n.t(playerCount() === 3 ? 'home.confirmDevLine3' : 'home.confirmDevLine') }}
            }
          </p>
          <div class="mt-3">
            <p class="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {{ i18n.t('home.playerCountGroup') }}
            </p>
            <div class="mt-1.5 grid grid-cols-2 gap-1.5" role="group">
              <button
                type="button"
                [attr.aria-pressed]="playerCount() === 2"
                [class]="
                  playerCount() === 2
                    ? 'rounded-lg border border-cyan-300/60 bg-cyan-400/20 px-2 py-2 text-[10px] font-black text-cyan-100'
                    : 'rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[10px] font-bold text-slate-400 transition hover:bg-white/10'
                "
                (click)="setPlayerCount(2)"
              >
                {{ i18n.t('home.twoPlayers') }}
              </button>
              <button
                type="button"
                [attr.aria-pressed]="playerCount() === 3"
                [class]="
                  playerCount() === 3
                    ? 'rounded-lg border border-cyan-300/60 bg-cyan-400/20 px-2 py-2 text-[10px] font-black text-cyan-100'
                    : 'rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[10px] font-bold text-slate-400 transition hover:bg-white/10'
                "
                (click)="setPlayerCount(3)"
              >
                {{ i18n.t('home.threePlayers') }}
              </button>
            </div>
          </div>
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
              {{
                i18n.t(
                  playerCount() === 3 ? 'home.confirmBotLine3' : 'home.confirmBotLine',
                  { difficulty: difficultyLabel() }
                )
              }}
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
  private readonly online = inject(OnlineGameService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly modeIntro = inject(ModeIntroService);
  private readonly audio = inject(AudioService);

  protected readonly serverStatus = this.online.serverStatus;
  protected readonly onlineNotice = computed<'maintenance' | 'roomsFull' | null>(() => {
    const status = this.serverStatus();
    if (!status) return null;
    if (status.maintenance) return 'maintenance';
    if (status.activeRooms >= status.maxRooms) return 'roomsFull';
    return null;
  });

  constructor() {
    void this.online.refreshServerStatus();
  }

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
  protected readonly playerCount = signal<2 | 3>(this.readPlayerCount());
  protected readonly onlineModal = signal<'duel' | 'royale' | null>(null);
  protected readonly cinemaOpen = signal(false);
  protected readonly cinemaError = signal(false);
  protected readonly promo = computed(() => PROMO_MEDIA[this.i18n.locale()]);

  @HostListener('document:keydown.escape')
  protected closeCinemaOnEscape(): void {
    if (this.cinemaOpen()) this.closeCinema();
  }

  protected difficultyOptionLabel(value: BotDifficulty): string {
    return this.i18n.t(this.difficultyKeys[value]);
  }

  protected setDifficulty(value: BotDifficulty): void {
    this.audio.playSfx('ui-toggle');
    this.difficulty.set(value);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('elemental.bot.difficulty', value);
    }
  }

  protected setPlayerCount(value: 2 | 3): void {
    this.audio.playSfx('ui-toggle');
    this.playerCount.set(value);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('elemental.local.playerCount', String(value));
    }
  }

  private readPlayerCount(): 2 | 3 {
    if (typeof localStorage === 'undefined') return 2;
    return localStorage.getItem('elemental.local.playerCount') === '3' ? 3 : 2;
  }

  protected openRules(): void {
    this.audio.playSfx('ui-open');
    this.rulesOpen.set(true);
  }

  protected openCasual(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('duel', () => this.onlineModal.set('duel'));
  }

  protected openBot(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('bot', () => this.pendingMode.set('bot'));
  }

  protected startDev(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('dev', () => this.pendingMode.set('dev'));
  }

  protected openRoyale(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('royale', () => this.onlineModal.set('royale'));
  }

  protected closeOnlineModal(): void {
    this.audio.playSfx('ui-close');
    this.onlineModal.set(null);
    this.online.leave();
  }

  protected openStory(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('story', () => this.router.navigate(['/story']));
  }

  protected openCinema(): void {
    this.audio.playSfx('mode-transition');
    void this.modeIntro.play('cinema', () => {
      this.cinemaError.set(false);
      this.cinemaOpen.set(true);
    });
  }

  protected closeCinema(): void {
    this.audio.playSfx('ui-close');
    this.cinemaOpen.set(false);
  }

  protected async openFullscreen(): Promise<void> {
    const player = document.getElementById('cinema-player');
    if (!player) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    await player.requestFullscreen?.().catch(() => undefined);
  }

  protected confirmStart(mode: 'bot' | 'dev'): void {
    this.audio.playSfx('lobby-start');
    this.pendingMode.set(null);
    const playerName = this.auth.user()?.username;
    if (mode === 'bot') {
      this.local.startBotGame(this.difficulty(), playerName, this.playerCount());
    } else {
      this.local.startDevGame(playerName, this.playerCount());
    }
    void this.router.navigate(['/game']);
  }

  private readDifficulty(): BotDifficulty {
    if (typeof localStorage === 'undefined') return 'normal';
    const stored = localStorage.getItem('elemental.bot.difficulty') ?? '';
    return isBotDifficulty(stored) ? stored : 'normal';
  }
}

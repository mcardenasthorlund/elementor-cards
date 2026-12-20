import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DEFAULT_AVATAR } from '@shared/index';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { themeFor } from '../../core/element-theme';
import { AccountModalComponent } from '../../shared/components/account-modal.component';
import { ElementIconComponent } from '../../shared/components/element-icon.component';
import { PlayerAvatarComponent } from '../../shared/components/player-avatar.component';
import { AmbientBackdropComponent } from '../home/ambient-backdrop.component';
import { StoryIntroComponent } from './story-intro.component';
import { StoryMapBackdropComponent } from './story-map-backdrop.component';
import {
  STORY_MAP_PADDING_TOP,
  STORY_MAP_VIEW_HEIGHT,
  STORY_MAP_WIDTH,
  STORY_PHASES,
  storyMapLinkPath,
  type StoryPhase,
} from './story-phases';
import { StoryService } from './story.service';

type PhaseState = 'completed' | 'unlocked' | 'locked';

@Component({
  selector: 'app-story-map',
  standalone: true,
  imports: [
    AccountModalComponent,
    AmbientBackdropComponent,
    ElementIconComponent,
    PlayerAvatarComponent,
    StoryIntroComponent,
    StoryMapBackdropComponent,
  ],
  template: `
    <app-ambient-backdrop />
    <main class="app-shell relative z-10 flex min-h-[100dvh] flex-col">
      <header class="glass grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-2xl px-3 py-2.5">
        <button
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10"
          [attr.aria-label]="i18n.t('story.backHome')"
          [attr.title]="i18n.t('story.backHome')"
          (click)="goHome()"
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
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5" />
            <path d="M21 12H9" />
          </svg>
        </button>
        <div class="min-w-0 text-center">
          <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
            {{ i18n.t('story.tag') }}
          </p>
          <h1 class="text-lg leading-tight font-black text-white">{{ i18n.t('story.title') }}</h1>
          <p class="mx-auto mt-1 max-w-md text-[10px] leading-snug text-slate-400">
            {{ i18n.t('story.subtitle') }}
          </p>
        </div>
        <span class="h-8 w-8" aria-hidden="true"></span>
      </header>

        @if (auth.loading() || progressLoading()) {
          <section class="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <div class="h-10 w-10 animate-spin rounded-full border-2 border-violet-300/30 border-t-violet-300"></div>
            <p class="mt-4 text-sm font-bold text-white">{{ i18n.t('lobby.restoring') }}</p>
          </section>
        } @else if (!auth.user()) {
          <section class="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <div class="glass w-full max-w-md rounded-3xl p-6">
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
                {{ i18n.t('story.tag') }}
              </p>
              <h2 class="mt-2 text-2xl font-black text-white">{{ i18n.t('account.gateTitle') }}</h2>
              <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ i18n.t('account.gateText') }}</p>
              <button
                type="button"
                class="mt-5 w-full rounded-2xl bg-gradient-to-r from-violet-300 to-fuchsia-300 px-5 py-3 text-sm font-black text-slate-950 transition hover:from-violet-200 hover:to-fuchsia-200"
                (click)="openAccount()"
              >
                {{ i18n.t('account.gateButton') }}
              </button>
            </div>
          </section>
        } @else {
        <section class="flex flex-1 flex-col items-center py-4">
        <p class="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
          {{ i18n.t('story.progress', { done: story.progress(), total: story.total }) }}
        </p>

        <div class="story-map mt-3 w-full max-w-[560px]">
          <app-story-map-backdrop />
          <svg
            class="story-map__routes"
            [attr.viewBox]="mapViewBox"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            @for (phase of phases; track phase.id) {
              @for (required of phase.requires; track required) {
                <path
                  class="story-map__path"
                  [class.story-map__path--done]="isCompletedById(required) && isCompleted(phase)"
                  [attr.d]="linkPath(phase, required)"
                />
              }
            }
          </svg>

          @for (phase of phases; track phase.id) {
            <button
              type="button"
              class="story-map__node"
              [class.story-map__node--completed]="stateOf(phase) === 'completed'"
              [class.story-map__node--locked]="stateOf(phase) === 'locked'"
              [class.story-map__node--current]="story.currentPhaseId() === phase.id"
              [style.left.%]="(phase.mapX / mapWidth) * 100"
              [style.top.%]="mapTop(phase.mapY)"
              [style.--phase-color]="colorOf(phase)"
              [attr.aria-disabled]="stateOf(phase) === 'locked'"
              [attr.title]="stateOf(phase) === 'locked' ? i18n.t('story.locked') : phaseName(phase)"
              (click)="openPhase(phase)"
            >
              <span class="story-map__node-ring">
                <app-element-icon [element]="phase.element" [size]="22" />
                @if (stateOf(phase) === 'locked') {
                  <span class="story-map__lock" aria-hidden="true">🔒</span>
                } @else if (stateOf(phase) === 'completed') {
                  <span class="story-map__check" aria-hidden="true">✓</span>
                }
              </span>
              <span class="story-map__label">{{ phaseName(phase) }}</span>
            </button>

            @if (story.currentPhaseId() === phase.id) {
              <span
                class="story-map__hero"
                [style.left.%]="(phase.mapX / mapWidth) * 100"
                [style.top.%]="mapTop(phase.mapY)"
                aria-hidden="true"
              >
                <app-player-avatar [avatar]="avatar()" [size]="34" />
              </span>
            }
          }
        </div>

        <p class="mt-3 max-w-md text-center text-[10px] leading-snug text-slate-500">
          {{ i18n.t('story.mapHint') }}
        </p>
      </section>
        }
    </main>

    <app-account-modal
      [open]="accountModalOpen()"
      [initialTab]="accountTab()"
      (closed)="accountModalOpen.set(false)"
    />

    @if (introActive()) {
      <app-story-intro (finished)="finishIntro()" />
    }
  `,
})
export class StoryMapComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly story = inject(StoryService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly audio = inject(AudioService);

  protected readonly phases = STORY_PHASES;
  protected readonly mapWidth = STORY_MAP_WIDTH;
  protected readonly mapHeight = STORY_MAP_VIEW_HEIGHT;
  protected readonly mapViewBox = `0 -${STORY_MAP_PADDING_TOP} ${STORY_MAP_WIDTH} ${STORY_MAP_VIEW_HEIGHT}`;
  protected readonly progressLoading = signal(false);
  protected readonly avatar = computed(() => this.auth.user()?.avatar ?? DEFAULT_AVATAR);
  protected readonly accountModalOpen = signal(false);
  protected readonly accountTab = signal<'login' | 'register'>('register');
  protected readonly introActive = signal(!this.story.consumeReturnFromWorld());

  private loadedUserId: string | null = null;
  private accountPrompted = false;

  constructor() {
    if (!this.introActive()) {
      this.audio.playMusic('menu', { fadeInMs: 500 });
    }

    effect(() => {
      if (this.introActive()) return;
      if (this.auth.loading()) return;
      const user = this.auth.user();
      if (!user) {
        this.loadedUserId = null;
        this.story.reset();
        if (!this.accountPrompted) {
          this.accountPrompted = true;
          this.openAccount();
        }
        return;
      }
      if (this.loadedUserId === user.id) return;
      this.loadedUserId = user.id;
      this.accountPrompted = false;
      void this.loadProgress();
    });
  }

  protected finishIntro(): void {
    this.introActive.set(false);
  }

  protected openAccount(): void {
    this.accountTab.set('register');
    this.accountModalOpen.set(true);
  }

  private async loadProgress(): Promise<void> {
    this.progressLoading.set(true);
    await this.story.loadRemote();
    this.progressLoading.set(false);
  }

  protected mapTop(y: number): number {
    return ((y + STORY_MAP_PADDING_TOP) / this.mapHeight) * 100;
  }

  protected phaseName(phase: StoryPhase): string {
    return this.i18n.td(`element.${phase.element}`);
  }

  protected colorOf(phase: StoryPhase): string {
    return themeFor(phase.element).color;
  }

  protected stateOf(phase: StoryPhase): PhaseState {
    if (this.story.isCompleted(phase)) return 'completed';
    return this.story.isUnlocked(phase) ? 'unlocked' : 'locked';
  }

  protected isCompleted(phase: StoryPhase): boolean {
    return this.story.isCompleted(phase);
  }

  protected isCompletedById(id: string): boolean {
    const phase = STORY_PHASES.find((candidate) => candidate.id === id);
    return phase ? this.story.isCompleted(phase) : false;
  }

  protected linkPath(phase: StoryPhase, requiredId: string): string {
    const from = STORY_PHASES.find((candidate) => candidate.id === requiredId);
    return from ? storyMapLinkPath(from, phase) : '';
  }

  protected openPhase(phase: StoryPhase): void {
    if (this.stateOf(phase) === 'locked') return;
    this.story.setCurrent(phase.id);
    this.story.markOpeningPhase();
    void this.router.navigate(['/story', phase.id]);
  }

  protected goHome(): void {
    void this.router.navigate(['/']);
  }
}

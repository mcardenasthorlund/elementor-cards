import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { themeFor } from '../../core/element-theme';
import { ElementIconComponent } from '../../shared/components/element-icon.component';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { AmbientBackdropComponent } from '../home/ambient-backdrop.component';
import {
  STORY_MAP_HEIGHT,
  STORY_MAP_WIDTH,
  STORY_PHASES,
  type StoryPhase,
} from './story-phases';
import { StoryService } from './story.service';

type PhaseState = 'completed' | 'unlocked' | 'locked';

@Component({
  selector: 'app-story-map',
  standalone: true,
  imports: [AmbientBackdropComponent, ElementIconComponent, LanguageToggleComponent],
  template: `
    <app-ambient-backdrop />
    <main class="app-shell relative z-10 flex min-h-[100dvh] flex-col">
      <header class="glass flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5">
        <button
          type="button"
          class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:bg-white/10"
          (click)="goHome()"
        >
          ← {{ i18n.t('story.backHome') }}
        </button>
        <div class="min-w-0 text-center">
          <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
            {{ i18n.t('story.tag') }}
          </p>
          <h1 class="text-lg font-black text-white">{{ i18n.t('story.title') }}</h1>
        </div>
        <div class="flex items-center gap-2">
          <span class="hidden rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-bold text-slate-300 sm:inline">
            {{ i18n.t('story.progress', { done: story.progress(), total: story.total }) }}
          </span>
          <app-language-toggle />
        </div>
      </header>

      <section class="flex flex-1 flex-col items-center py-5">
        <p class="max-w-lg text-center text-xs leading-relaxed text-slate-400">
          {{ i18n.t('story.subtitle') }}
        </p>
        <p class="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
          {{ i18n.t('story.progress', { done: story.progress(), total: story.total }) }}
        </p>

        <div class="story-map mt-4 w-full max-w-[560px]">
          <svg
            class="absolute inset-0 h-full w-full"
            [attr.viewBox]="'0 0 ' + mapWidth + ' ' + mapHeight"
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
              [style.top.%]="(phase.mapY / mapHeight) * 100"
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
                [style.top.%]="(phase.mapY / mapHeight) * 100"
                aria-hidden="true"
              >
                <svg viewBox="0 0 32 40" fill="none">
                  <path d="M16 2 8 11l3 4-3 3 8 20 8-20-3-3 3-4-8-9Z" fill="#67e8f9" fill-opacity=".35" />
                  <circle cx="16" cy="10" r="5" fill="#fef9c3" />
                  <path d="M7 19h18l-3 12H10L7 19Z" fill="#312e81" />
                  <path d="m16 7 2.2 4.4L23 12l-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8L9 12l4.8-.6L16 7Z" fill="#c084fc" />
                </svg>
              </span>
            }
          }
        </div>

        <p class="mt-3 max-w-md text-center text-[10px] leading-snug text-slate-500">
          {{ i18n.t('story.mapHint') }}
        </p>
      </section>
    </main>
  `,
})
export class StoryMapComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly story = inject(StoryService);
  private readonly router = inject(Router);

  protected readonly phases = STORY_PHASES;
  protected readonly mapWidth = STORY_MAP_WIDTH;
  protected readonly mapHeight = STORY_MAP_HEIGHT;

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
    if (!from) return '';
    const midY = (from.mapY + phase.mapY) / 2;
    return `M ${from.mapX} ${from.mapY} C ${from.mapX} ${midY}, ${phase.mapX} ${midY}, ${phase.mapX} ${phase.mapY}`;
  }

  protected openPhase(phase: StoryPhase): void {
    if (this.stateOf(phase) === 'locked') return;
    this.story.setCurrent(phase.id);
    void this.router.navigate(['/story', phase.id]);
  }

  protected goHome(): void {
    void this.router.navigate(['/']);
  }
}

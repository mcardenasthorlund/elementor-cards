import {
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { AudioService } from '../../core/audio.service';
import type { TranslationKey } from '../../core/i18n/locales';
import { I18nService } from '../../core/i18n/i18n.service';

export type StoryIntroSlideAnimation =
  | 'enter-left'
  | 'elements-danger'
  | 'enter-exit-left';

export interface StoryIntroSlide {
  id: string;
  image: string;
  sceneryImage?: string;
  characterSize?: 'normal' | 'compact';
  animation?: StoryIntroSlideAnimation;
  textKey: TranslationKey;
  autoAdvanceMs: number;
}

export const STORY_INTRO_BACKGROUND = 'assets/story/intro/intro-fondo.webp';

const CHARACTER_IMAGE = 'assets/story/intro/intro-personaje.webp';
const ELEMENTS_IMAGE = 'assets/story/intro/intro-elementos.webp';

const TYPE_MS = 28;
const EXIT_MS = 480;
const FINISH_MS = 260;

export const STORY_INTRO_SLIDES: readonly StoryIntroSlide[] = [
  {
    id: 'chosen',
    image: CHARACTER_IMAGE,
    animation: 'enter-left',
    textKey: 'story.intro.line1',
    autoAdvanceMs: 2600,
  },
  {
    id: 'villages',
    image: CHARACTER_IMAGE,
    sceneryImage: ELEMENTS_IMAGE,
    characterSize: 'compact',
    animation: 'elements-danger',
    textKey: 'story.intro.line2',
    autoAdvanceMs: 4200,
  },
  {
    id: 'beginning',
    image: CHARACTER_IMAGE,
    animation: 'enter-exit-left',
    textKey: 'story.intro.line3',
    autoAdvanceMs: 2200,
  },
];

@Component({
  selector: 'app-story-intro',
  standalone: true,
  template: `
    <section
      class="story-intro"
      [class.story-intro--leaving]="leaving()"
      [class.story-intro--scenery]="currentSlide().sceneryImage"
      [class.story-intro--elements-danger]="currentSlide().animation === 'elements-danger'"
      [class.story-intro--enter-exit-left]="currentSlide().animation === 'enter-exit-left'"
      [class.story-intro--slide-exiting]="slideExiting()"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="i18n.t('story.intro.aria')"
    >
      <div
        class="story-intro__background"
        [style.background-image]="'url(' + backgroundImage + ')'"
        aria-hidden="true"
      ></div>
      <div class="story-intro__veil" aria-hidden="true"></div>

      @for (scenery of currentScenery(); track scenery) {
        <div class="story-intro__scenery-stack" aria-hidden="true">
          <div
            class="story-intro__scenery-ambient"
            [style.background-image]="'url(' + scenery + ')'"
          ></div>
          <div
            class="story-intro__scenery"
            [style.background-image]="'url(' + scenery + ')'"
          ></div>
        </div>
      }

      <button
        type="button"
        class="story-intro__skip"
        (click)="skip()"
      >
        {{ i18n.t('story.intro.skip') }}
      </button>

      <div class="story-intro__layout">
        <div class="story-intro__scene">
          @for (image of currentImages(); track image) {
            <img
              class="story-intro__character"
              [class.story-intro__character--compact]="currentSlide().characterSize === 'compact'"
              [class.story-intro__character--enter-left]="
                currentSlide().animation === 'enter-left' ||
                currentSlide().animation === 'enter-exit-left'
              "
              [class.story-intro__character--exit-left]="
                slideExiting() && currentSlide().animation === 'enter-exit-left'
              "
              [class.story-intro__character--exit-down]="
                slideExiting() && currentSlide().animation === 'elements-danger'
              "
              [src]="image"
              [alt]="i18n.t('story.intro.imageAlt')"
              draggable="false"
              decoding="async"
            />
          }
        </div>

        <div class="story-intro__panel">
          <div class="story-intro__panel-glow" aria-hidden="true"></div>
          <p class="story-intro__eyebrow">{{ i18n.t('story.tag') }}</p>
          <p class="story-intro__text" aria-live="polite">
            <span class="story-intro__line">{{ displayedText()
              }}<span
                class="story-intro__cursor"
                [class.story-intro__cursor--done]="textComplete()"
                aria-hidden="true"
              ></span
            ></span>
          </p>
          <div class="story-intro__actions">
            <div class="story-intro__dots" aria-hidden="true">
              @for (slide of slides; track slide.id; let i = $index) {
                <span
                  class="story-intro__dot"
                  [class.story-intro__dot--active]="i === index()"
                ></span>
              }
            </div>
            <button
              type="button"
              class="story-intro__next"
              (click)="next()"
            >
              {{ isLastSlide() ? i18n.t('story.intro.finish') : i18n.t('story.intro.next') }}
            </button>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class StoryIntroComponent {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly finished = output<void>();

  protected readonly backgroundImage = STORY_INTRO_BACKGROUND;
  protected readonly slides = STORY_INTRO_SLIDES;
  protected readonly index = signal(0);
  protected readonly leaving = signal(false);
  protected readonly slideExiting = signal(false);
  protected readonly displayedText = signal('');
  protected readonly textComplete = signal(false);
  protected readonly currentSlide = computed(
    () => this.slides[this.index()] ?? this.slides[0]!,
  );
  protected readonly currentImages = computed(() => [this.currentSlide().image]);
  protected readonly currentScenery = computed(() => {
    const scenery = this.currentSlide().sceneryImage;
    return scenery ? [scenery] : [];
  });
  protected readonly isLastSlide = computed(
    () => this.index() >= this.slides.length - 1,
  );

  private typingTimer: ReturnType<typeof setInterval> | null = null;
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;
  private finishTimer: ReturnType<typeof setTimeout> | null = null;
  private completed = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.onDestroy());
    this.audio.transitionMusic('story-intro', { fadeOutMs: 300, fadeInMs: 700 });
    this.startSlide();
  }

  protected next(): void {
    if (this.leaving() || this.slideExiting() || this.completed) return;
    if (!this.textComplete()) {
      this.completeTyping();
      return;
    }
    this.clearAutoAdvance();
    this.advance();
  }

  protected skip(): void {
    this.finishIntro();
  }

  private startSlide(): void {
    this.clearSlideTimers();
    this.slideExiting.set(false);
    if (this.leaving() || this.completed) return;
    this.startTyping();
  }

  private startTyping(): void {
    const full = this.i18n.t(this.currentSlide().textKey);
    this.displayedText.set('');
    this.textComplete.set(false);
    if (this.prefersReducedMotion() || full.length === 0) {
      this.completeTyping();
      return;
    }

    let typed = 0;
    this.typingTimer = setInterval(() => {
      typed += 1;
      this.displayedText.set(full.slice(0, typed));
      if (typed >= full.length) {
        this.clearTyping();
        this.onTextComplete();
      }
    }, TYPE_MS);
  }

  private completeTyping(): void {
    this.clearTyping();
    this.displayedText.set(this.i18n.t(this.currentSlide().textKey));
    this.onTextComplete();
  }

  private onTextComplete(): void {
    this.textComplete.set(true);
    this.scheduleAutoAdvance();
  }

  private scheduleAutoAdvance(): void {
    this.clearAutoAdvance();
    // En la segunda diapositiva el tiempo incluye la salida hacia abajo.
    const delay = Math.max(0, this.currentSlide().autoAdvanceMs - this.preAdvanceExitMs());
    this.autoTimer = setTimeout(() => {
      this.autoTimer = null;
      this.advance();
    }, delay);
  }

  private preAdvanceExitMs(): number {
    if (this.index() + 1 >= this.slides.length) return 0;
    return this.currentSlide().animation === 'elements-danger' ? EXIT_MS : 0;
  }

  private advance(): void {
    if (this.leaving() || this.slideExiting() || this.completed) return;
    this.clearAutoAdvance();
    this.clearTyping();
    if (this.index() + 1 < this.slides.length) {
      if (this.currentSlide().animation === 'elements-danger') {
        this.startSlideExit(() => {
          this.index.update((value) => value + 1);
          this.startSlide();
        });
        return;
      }
      this.index.update((value) => value + 1);
      this.startSlide();
      return;
    }

    if (this.currentSlide().animation === 'enter-exit-left') {
      this.startSlideExit(() => this.finishIntro());
      return;
    }

    this.finishIntro();
  }

  /** Ejecuta la animación de salida antes de continuar; con movimiento reducido avanza al instante. */
  private startSlideExit(onDone: () => void): void {
    this.slideExiting.set(true);
    if (this.prefersReducedMotion()) {
      onDone();
      return;
    }
    if (this.exitTimer) clearTimeout(this.exitTimer);
    this.exitTimer = setTimeout(() => {
      this.exitTimer = null;
      onDone();
    }, EXIT_MS);
  }

  private finishIntro(): void {
    if (this.leaving() || this.completed) return;
    this.leaving.set(true);
    this.clearSlideTimers();
    this.audio.transitionMusic('menu', { fadeOutMs: 300, fadeInMs: 500 });
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = setTimeout(() => {
      this.finishTimer = null;
      this.completed = true;
      this.finished.emit();
    }, FINISH_MS);
  }

  private clearTyping(): void {
    if (!this.typingTimer) return;
    clearInterval(this.typingTimer);
    this.typingTimer = null;
  }

  private clearAutoAdvance(): void {
    if (!this.autoTimer) return;
    clearTimeout(this.autoTimer);
    this.autoTimer = null;
  }

  private clearSlideTimers(): void {
    this.clearTyping();
    this.clearAutoAdvance();
    if (this.exitTimer) clearTimeout(this.exitTimer);
    this.exitTimer = null;
  }

  private clearTimers(): void {
    this.clearSlideTimers();
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = null;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private onDestroy(): void {
    this.clearTimers();
    if (!this.completed && !this.leaving && this.audio.musicTrack() === 'story-intro') {
      this.audio.playMusic('menu', { fadeInMs: 300 });
    }
  }
}

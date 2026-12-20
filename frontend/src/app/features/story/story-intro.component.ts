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

export interface StoryIntroSlide {
  id: string;
  image: string;
  sceneryImage?: string;
  characterSize?: 'normal' | 'compact';
  textKey: TranslationKey;
  audio: { es: string; en: string };
  fallbackMs: number;
}

export const STORY_INTRO_BACKGROUND = 'assets/story/intro/intro-fondo.webp';

const VOICE_DIR = 'assets/story/intro/voice';
const CHARACTER_IMAGE = 'assets/story/intro/intro-personaje.webp';
const ELEMENTS_IMAGE = 'assets/story/intro/intro-elementos.webp';

export const STORY_INTRO_SLIDES: readonly StoryIntroSlide[] = [
  {
    id: 'chosen',
    image: CHARACTER_IMAGE,
    textKey: 'story.intro.line1',
    audio: {
      es: `${VOICE_DIR}/line-1-es.mp3`,
      en: `${VOICE_DIR}/line-1-en.mp3`,
    },
    fallbackMs: 4200,
  },
  {
    id: 'villages',
    image: CHARACTER_IMAGE,
    sceneryImage: ELEMENTS_IMAGE,
    characterSize: 'compact',
    textKey: 'story.intro.line2',
    audio: {
      es: `${VOICE_DIR}/line-2-es.mp3`,
      en: `${VOICE_DIR}/line-2-en.mp3`,
    },
    fallbackMs: 6800,
  },
  {
    id: 'beginning',
    image: CHARACTER_IMAGE,
    textKey: 'story.intro.line3',
    audio: {
      es: `${VOICE_DIR}/line-3-es.mp3`,
      en: `${VOICE_DIR}/line-3-en.mp3`,
    },
    fallbackMs: 3200,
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
        <div
          class="story-intro__scenery"
          [style.background-image]="'url(' + scenery + ')'"
          aria-hidden="true"
        ></div>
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
            @for (slide of currentSlides(); track slide.id) {
              <span class="story-intro__line">{{ i18n.t(slide.textKey) }}</span>
            }
          </p>
          <div class="story-intro__dots" aria-hidden="true">
            @for (slide of slides; track slide.id; let i = $index) {
              <span
                class="story-intro__dot"
                [class.story-intro__dot--active]="i === index()"
              ></span>
            }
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
  protected readonly currentSlide = computed(
    () => this.slides[this.index()] ?? this.slides[0]!,
  );
  protected readonly currentSlides = computed(() => [this.currentSlide()]);
  protected readonly currentImages = computed(() => [this.currentSlide().image]);
  protected readonly currentScenery = computed(() => {
    const scenery = this.currentSlide().sceneryImage;
    return scenery ? [scenery] : [];
  });

  private voice: HTMLAudioElement | null = null;
  private advanceTimer: ReturnType<typeof setTimeout> | null = null;
  private finishTimer: ReturnType<typeof setTimeout> | null = null;
  private completed = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.onDestroy());
    this.audio.transitionMusic('story-intro', { fadeOutMs: 300, fadeInMs: 700 });
    this.startSlide();
  }

  protected skip(): void {
    this.finishIntro();
  }

  private startSlide(): void {
    this.clearAdvance();
    this.stopVoice();
    if (this.leaving() || this.completed) return;
    const slide = this.currentSlide();
    const locale = this.i18n.locale();
    this.playVoice(slide.audio[locale], slide.fallbackMs);
  }

  private playVoice(url: string, fallbackMs: number): void {
    const fallback = (): void => {
      if (this.leaving() || this.completed) return;
      this.scheduleAdvance(fallbackMs);
    };

    if (!this.audio.sfxEnabled() || typeof Audio === 'undefined') {
      fallback();
      return;
    }

    let voice: HTMLAudioElement;
    try {
      voice = new Audio(url);
      voice.preload = 'auto';
      voice.volume = 0.95;
    } catch {
      fallback();
      return;
    }

    this.voice = voice;
    let handled = false;
    const finish = (delayMs: number): void => {
      if (handled || this.leaving() || this.completed) return;
      handled = true;
      if (this.voice === voice) this.voice = null;
      this.scheduleAdvance(delayMs);
    };
    const fail = (): void => {
      if (handled || this.leaving() || this.completed) return;
      handled = true;
      if (this.voice === voice) this.voice = null;
      this.scheduleAdvance(fallbackMs);
    };

    voice.onended = () => finish(650);
    voice.onerror = fail;

    try {
      const playback = voice.play();
      if (playback && typeof playback.catch === 'function') {
        void playback.catch(fail);
      }
      this.scheduleAdvance(Math.max(12000, fallbackMs + 6000));
    } catch {
      fail();
    }
  }

  private scheduleAdvance(delayMs: number): void {
    if (this.advanceTimer) clearTimeout(this.advanceTimer);
    this.advanceTimer = setTimeout(() => {
      this.advanceTimer = null;
      this.advance();
    }, delayMs);
  }

  private advance(): void {
    if (this.leaving() || this.completed) return;
    this.stopVoice();
    if (this.index() + 1 < this.slides.length) {
      this.index.update((value) => value + 1);
      this.startSlide();
    } else {
      this.finishIntro();
    }
  }

  private finishIntro(): void {
    if (this.leaving() || this.completed) return;
    this.leaving.set(true);
    this.clearAdvance();
    this.stopVoice();
    this.audio.transitionMusic('menu', { fadeOutMs: 300, fadeInMs: 500 });
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = setTimeout(() => {
      this.finishTimer = null;
      this.completed = true;
      this.finished.emit();
    }, 260);
  }

  private stopVoice(): void {
    const voice = this.voice;
    if (!voice) return;
    this.voice = null;
    voice.onended = null;
    voice.onerror = null;
    try {
      voice.pause();
      voice.currentTime = 0;
    } catch {
      // Audio ya detenido o no disponible.
    }
  }

  private clearAdvance(): void {
    if (!this.advanceTimer) return;
    clearTimeout(this.advanceTimer);
    this.advanceTimer = null;
  }

  private clearTimers(): void {
    this.clearAdvance();
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = null;
  }

  private onDestroy(): void {
    this.clearTimers();
    this.stopVoice();
    if (!this.completed && !this.leaving && this.audio.musicTrack() === 'story-intro') {
      this.audio.playMusic('menu', { fadeInMs: 300 });
    }
  }
}

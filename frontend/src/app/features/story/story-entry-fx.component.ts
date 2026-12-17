import {
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DomSanitizer, type SafeStyle } from '@angular/platform-browser';
import type { Element } from '@shared/models/card.model';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { I18nService } from '../../core/i18n/i18n.service';
import { ElementIconComponent } from '../../shared/components/element-icon.component';
import { buildStoryEntryMask } from './story-entry-mask';

/** 650 ms de carta + 300 ms de aparición + 2000 ms de lectura + 1600 ms de zoom + 450 ms de fade. */
export const STORY_ENTRY_MS = 5_000;
export const STORY_ENTRY_REDUCED_MS = 2_000;

@Component({
  selector: 'app-story-entry-fx',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    <div
      class="story-entry"
      role="status"
      [style.--entry-color]="color()"
      [attr.aria-label]="i18n.t('story.entering', { element: name() })"
      (click)="skip()"
    >
      <div class="story-entry__prelude" aria-hidden="true"></div>
      <div class="story-entry__glow" aria-hidden="true"></div>

      <div class="story-entry__title-layer" aria-hidden="true">
        <div
          class="story-entry__letter-window"
          [style.maskImage]="maskStyle()"
          [style.webkitMaskImage]="maskStyle()"
        ></div>
      </div>

      <div class="story-entry__card" aria-hidden="true">
        @if (element() === 'arcoiris') {
          <span class="story-entry__prism">
            <app-element-icon element="arcoiris" [size]="72" />
          </span>
        } @else {
          <img [src]="art()" [alt]="name()" draggable="false" />
        }
        <span class="story-entry__card-name">{{ name() }}</span>
      </div>

      <button type="button" class="story-entry__skip" (click)="$event.stopPropagation(); skip()">
        {{ i18n.t('story.skipIntro') }}
      </button>
    </div>
  `,
})
export class StoryEntryFxComponent implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);

  readonly element = input.required<Element>();
  readonly name = input.required<string>();
  readonly done = output<void>();

  protected readonly color = computed(() => themeFor(this.element()).color);
  protected readonly art = computed(() => cardArtFor(this.element()));
  protected readonly viewport = signal(this.measureViewport());
  protected readonly maskStyle = computed<SafeStyle>(() => {
    const { width, height } = this.viewport();
    return this.sanitizer.bypassSecurityTrustStyle(
      buildStoryEntryMask(this.name(), width, height),
    );
  });

  @HostListener('window:resize')
  protected onResize(): void {
    this.viewport.set(this.measureViewport());
  }

  private measureViewport(): { width: number; height: number } {
    if (typeof window === 'undefined') return { width: 1440, height: 900 };
    return {
      width: Math.max(1, window.innerWidth || 1440),
      height: Math.max(1, window.innerHeight || 900),
    };
  }
  protected readonly reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private timer: ReturnType<typeof setTimeout> | null = null;
  private finished = false;

  ngOnInit(): void {
    const duration = this.reduced ? STORY_ENTRY_REDUCED_MS : STORY_ENTRY_MS;
    this.timer = setTimeout(() => this.finish(), duration);
    this.destroyRef.onDestroy(() => this.clearTimer());
  }

  protected skip(): void {
    this.finish();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.clearTimer();
    this.done.emit();
  }

  private clearTimer(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
  }
}

import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type { Element } from '@shared/models/card.model';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { I18nService } from '../../core/i18n/i18n.service';
import { ElementIconComponent } from '../../shared/components/element-icon.component';

export const STORY_ENTRY_MS = 3_400;
export const STORY_ENTRY_REDUCED_MS = 1_200;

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
      <div class="story-entry__backdrop" aria-hidden="true"></div>
      <div class="story-entry__glow" aria-hidden="true"></div>

      <div class="story-entry__content">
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

        <p class="story-entry__title">{{ i18n.t('story.worldOf', { element: name() }) }}</p>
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

  readonly element = input.required<Element>();
  readonly name = input.required<string>();
  readonly done = output<void>();

  protected readonly color = computed(() => themeFor(this.element()).color);
  protected readonly art = computed(() => cardArtFor(this.element()));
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

import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type { CurseFxData } from '../../core/curse-fx';
import { I18nService } from '../../core/i18n/i18n.service';

interface CurseGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

@Component({
  selector: 'app-curse-fx',
  standalone: true,
  template: `
    @if (geometry(); as g) {
      <div class="curse-fx" aria-hidden="true">
        <span
          class="curse-fx__burst"
          [style.left.px]="g.x"
          [style.top.px]="g.y"
        ></span>
        <div
          class="curse-fx__skull"
          [style.left.px]="g.x"
          [style.top.px]="g.y"
        >
          <svg class="curse-fx__icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              d="M12 2.5c-4.6 0-8 3.3-8 7.7 0 2.1.8 3.8 2.1 5v3.1c0 .9.7 1.6 1.6 1.6h1.6v-2.2h1.4v2.2h2.6v-2.2h1.4v2.2h1.6c.9 0 1.6-.7 1.6-1.6v-3.1c1.3-1.2 2.1-2.9 2.1-5 0-4.4-3.4-7.7-8-7.7Zm-2.6 8.8a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2Zm5.2 0a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2ZM12 13.4l1.1 1.8h-2.2L12 13.4Z"
            />
          </svg>
          <div class="curse-fx__labels">
            <span class="curse-fx__title">{{ i18n.t('curse.title') }}</span>
            <span class="curse-fx__amount">-{{ fx()?.amount }}</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class CurseFxComponent {
  protected readonly i18n = inject(I18nService);
  readonly fx = input<CurseFxData | null>(null);
  protected readonly geometry = signal<CurseGeometry | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect((onCleanup) => {
      const data = this.fx();
      this.geometry.set(null);
      if (!data) return;
      this.timer = setTimeout(() => {
        this.measure(data);
        this.timer = null;
      }, 0);
      onCleanup(() => {
        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
        }
      });
    });

    if (typeof window === 'undefined') return;
    const relayout = (): void => this.schedule();
    window.addEventListener('resize', relayout);
    window.addEventListener('scroll', relayout, true);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('resize', relayout);
      window.removeEventListener('scroll', relayout, true);
      if (this.timer) clearTimeout(this.timer);
    });
  }

  private schedule(): void {
    const data = this.fx();
    if (!data) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.measure(data);
      this.timer = null;
    }, 30);
  }

  private measure(data: CurseFxData): void {
    const target = document.querySelector<HTMLElement>(
      `[data-card-id="${escapeAttribute(data.instanceId)}"]`,
    );
    const fallback = document.querySelector<HTMLElement>(
      `[data-player-panel="${data.playerId}"]`,
    );
    const rect = (target ?? fallback)?.getBoundingClientRect() ?? null;
    const width = rect ? Math.min(rect.width, 160) : 110;
    const height = rect ? Math.min(rect.height, 200) : 155;
    this.geometry.set({
      x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
      width,
      height,
    });
  }
}

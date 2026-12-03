import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type { DeathFx, DeathFxCard } from '../../core/animation';
import { themeFor } from '../../core/element-theme';
import { ElementIconComponent } from './element-icon.component';

interface DeathGhost {
  instanceId: string;
  card: DeathFxCard['card'];
  amount: number;
  mode: DeathFxCard['mode'];
  color: string;
  gradient: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DeathGeometry {
  cards: DeathGhost[];
}

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function centerOf(rect: DOMRect | null): { x: number; y: number } {
  if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

@Component({
  selector: 'app-death-fx',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    @if (geometry(); as g) {
      <div class="death-fx" aria-hidden="true">
        @for (ghost of g.cards; track ghost.instanceId) {
          <div
            class="death-ghost"
            [style.left.px]="ghost.left"
            [style.top.px]="ghost.top"
            [style.width.px]="ghost.width"
            [style.height.px]="ghost.height"
          >
            <div
              class="death-ghost__card"
              [style.border-color]="ghost.color"
              [style.background-image]="ghost.gradient"
            >
              <div class="death-ghost__element">
                <app-element-icon [element]="ghost.card.definition.element" [size]="16" [style.color]="ghost.color" />
                <span>{{ ghost.card.definition.name }}</span>
              </div>
              <div class="death-ghost__hp">VID 0/{{ ghost.card.maxHp }}</div>
            </div>
            <div class="death-ghost__burst" [style.background]="ghost.color"></div>
            <div class="death-ghost__label">
              <span class="death-ghost__title">
                {{ ghost.mode === 'penalty' ? '¡Destruida!' : '¡Eliminada!' }}
              </span>
              @if (ghost.amount > 0) {
                <span class="death-ghost__amount">-{{ ghost.amount }}</span>
              }
              <span class="death-ghost__life">-1 vida</span>
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class DeathFxComponent {
  readonly death = input<DeathFx | null>(null);
  readonly geometry = signal<DeathGeometry | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect((onCleanup) => {
      const death = this.death();
      this.geometry.set(null);
      if (!death) return;
      this.timer = setTimeout(() => {
        this.measure(death);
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
    const death = this.death();
    if (!death) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.measure(death);
      this.timer = null;
    }, 30);
  }

  private measure(death: DeathFx): void {
    const cards: DeathGhost[] = death.cards.map((item) => {
      const target = item.targetInstanceId
        ? document.querySelector<HTMLElement>(
            `[data-card-id="${escapeAttribute(item.targetInstanceId)}"]`,
          )
        : null;
      const fallback = document.querySelector<HTMLElement>(
        `[data-player-panel="${death.playerId}"]`,
      );
      const rect = (target ?? fallback)?.getBoundingClientRect() ?? null;
      const center = centerOf(rect);
      const theme = themeFor(item.card.definition.element);
      const width = rect ? Math.min(rect.width, 140) : 110;
      const height = rect ? Math.min(rect.height, 190) : 155;

      return {
        instanceId: item.instanceId,
        card: item.card,
        amount: item.amount,
        mode: item.mode,
        color: theme.color,
        gradient: theme.gradient,
        left: center.x - width / 2,
        top: center.y - height / 2,
        width,
        height,
      };
    });

    this.geometry.set({ cards });
  }
}

import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type { DeathFx, DeathFxCard } from '../../core/animation';
import { cardName } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  deathDuration,
  deathHitDelay,
} from '../../core/death-timing';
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
  lifeLoss: number;
  reduced: boolean;
  width: number;
  height: number;
  hitMs: number;
  totalMs: number;
  boltDelayMs: number;
  hp: { x: number; y: number };
  boltPath: string;
}

const SHARDS = [0, 1, 2, 3, 4, 5, 6, 7];

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function centerOf(rect: DOMRect | null): { x: number; y: number } {
  if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Relámpago determinista a partir del id del efecto. */
function lightningPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seedValue: number,
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / length;
  const uy = dy / length;
  const nx = -uy;
  const ny = ux;
  const segments = Math.max(4, Math.min(14, Math.round(length / 34)));

  let seed = (seedValue * 9301 + 49297) % 233280;
  const next = (): number => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const points: Array<[number, number]> = [[x1, y1]];
  for (let index = 1; index < segments; index += 1) {
    const t = index / segments;
    const baseX = x1 + dx * t;
    const baseY = y1 + dy * t;
    const offset = (next() * 2 - 1) * Math.min(16, 6 + length * 0.025);
    points.push([baseX + nx * offset, baseY + ny * offset]);
  }
  points.push([x2, y2]);

  return points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
}

@Component({
  selector: 'app-death-fx',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    @if (geometry(); as g) {
      <div
        class="death-fx"
        [class.death-fx--reduced]="g.reduced"
        [style.--death-hit-ms]="g.hitMs + 'ms'"
        [style.--death-total-ms]="g.totalMs + 'ms'"
        [style.--death-bolt-delay-ms]="g.boltDelayMs + 'ms'"
        aria-hidden="true"
      >
        @for (ghost of g.cards; track ghost.instanceId) {
          <div
            class="death-ghost"
            [style.left.px]="ghost.left"
            [style.top.px]="ghost.top"
            [style.width.px]="ghost.width"
            [style.height.px]="ghost.height"
          >
            <div class="death-ghost__half death-ghost__half--left">
              <div
                class="death-ghost__card"
                [style.border-color]="ghost.color"
                [style.background-image]="ghost.gradient"
              >
                <div class="death-ghost__element">
                  <app-element-icon
                    [element]="ghost.card.definition.element"
                    [size]="16"
                    [style.color]="ghost.color"
                  />
                  <span>{{ nameOf(ghost.card) }}</span>
                </div>
                <div class="death-ghost__hp">{{ i18n.t('common.hp') }} 0/{{ ghost.card.maxHp }}</div>
              </div>
            </div>

            <div class="death-ghost__half death-ghost__half--right">
              <div
                class="death-ghost__card"
                [style.border-color]="ghost.color"
                [style.background-image]="ghost.gradient"
              >
                <div class="death-ghost__element">
                  <app-element-icon
                    [element]="ghost.card.definition.element"
                    [size]="16"
                    [style.color]="ghost.color"
                  />
                  <span>{{ nameOf(ghost.card) }}</span>
                </div>
                <div class="death-ghost__hp">{{ i18n.t('common.hp') }} 0/{{ ghost.card.maxHp }}</div>
              </div>
            </div>

            <div
              class="death-ghost__burst"
              [style.background]="
                'radial-gradient(circle, #ffffff 0%, ' +
                ghost.color +
                ' 34%, transparent 70%)'
              "
              [style.box-shadow]="'0 0 42px 14px ' + ghost.color + '66'"
            ></div>
            <div class="death-ghost__ring" [style.border-color]="ghost.color"></div>

            @for (shard of shards; track shard) {
              <span
                class="death-ghost__shard"
                [style.background]="ghost.color"
                [style.--shard-angle]="shard * 45 + 'deg'"
              ></span>
            }

            <div class="death-ghost__label">
              <span class="death-ghost__title">
                {{ ghost.mode === 'penalty' ? i18n.t('death.destroyed') : i18n.t('death.eliminated') }}
              </span>
              @if (ghost.amount > 0) {
                <span class="death-ghost__amount">-{{ ghost.amount }}</span>
              }
            </div>
          </div>
        }

        @if (g.lifeLoss > 0) {
          <svg
            class="death-fx__svg"
            [attr.viewBox]="'0 0 ' + g.width + ' ' + g.height"
            preserveAspectRatio="none"
          >
            <defs>
              <filter id="death-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path
              class="death-bolt death-bolt--glow"
              [attr.d]="g.boltPath"
              pathLength="1"
            />
            <path class="death-bolt death-bolt--core" [attr.d]="g.boltPath" pathLength="1" />
          </svg>

          <div
            class="death-fx__impact"
            [style.left.px]="g.hp.x"
            [style.top.px]="g.hp.y"
          ></div>

          <div
            class="death-fx__life"
            [style.left.px]="g.hp.x"
            [style.top.px]="g.hp.y"
          >
            -{{ g.lifeLoss }}
          </div>

          <div class="death-fx__flash"></div>
        }
      </div>
    }
  `,
})
export class DeathFxComponent {
  protected readonly i18n = inject(I18nService);
  readonly death = input<DeathFx | null>(null);
  readonly geometry = signal<DeathGeometry | null>(null);

  protected readonly shards = SHARDS;

  protected nameOf(card: DeathGhost['card']): string {
    return cardName(this.i18n, card.definition);
  }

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

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private measure(death: DeathFx): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const cards: DeathGhost[] = death.cards.map((item) => {
      const anchorId = item.anchorInstanceId ?? item.targetInstanceId;
      const target = anchorId
        ? document.querySelector<HTMLElement>(
            `[data-card-id="${escapeAttribute(anchorId)}"]`,
          )
        : null;
      const fallback = document.querySelector<HTMLElement>(
        `[data-player-panel="${death.playerId}"]`,
      );
      const rect = (target ?? fallback)?.getBoundingClientRect() ?? null;
      const center = centerOf(rect);
      const theme = themeFor(item.card.definition.element);
      const cardWidth = rect ? Math.min(rect.width, 140) : 110;
      const cardHeight = rect ? Math.min(rect.height, 190) : 155;

      return {
        instanceId: item.instanceId,
        card: item.card,
        amount: item.amount,
        mode: item.mode,
        color: theme.color,
        gradient: theme.gradient,
        left: center.x - cardWidth / 2,
        top: center.y - cardHeight / 2,
        width: cardWidth,
        height: cardHeight,
      };
    });

    const hpElement = document.querySelector<HTMLElement>(
      `[data-player-hp="${death.playerId}"]`,
    );
    const hpRect = hpElement?.getBoundingClientRect() ?? null;
    const hp = hpRect
      ? { x: hpRect.left + hpRect.width / 2, y: hpRect.top + hpRect.height / 2 }
      : { x: width / 2, y: height / 2 };

    const reduced = this.prefersReducedMotion();
    const hitMs = deathHitDelay(reduced);
    const totalMs = deathDuration(reduced);
    const drawMs = reduced ? 120 : 260;
    const boltDelayMs = Math.max(0, hitMs - drawMs);
    // Rayo vertical: cae desde arriba de la barra de vida.
    const sourceY = Math.max(-30, hp.y - 260);

    this.geometry.set({
      cards,
      lifeLoss: death.lifeLoss,
      reduced,
      width,
      height,
      hitMs,
      totalMs,
      boltDelayMs,
      hp,
      boltPath: lightningPath(hp.x, sourceY, hp.x, hp.y, death.id),
    });
  }
}

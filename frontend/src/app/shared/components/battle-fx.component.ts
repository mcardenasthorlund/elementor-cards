import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import type { Element } from '@shared/models/card.model';
import type { BattleFx } from '../../core/battle-fx';
import { I18nService } from '../../core/i18n/i18n.service';
import { themeFor } from '../../core/element-theme';

interface FxExtraImpact {
  key: string;
  targetInstanceId: string;
  sourceInstanceId?: string;
  x: number;
  y: number;
  damage: number;
  delayMs?: number;
}

interface FxLane {
  key: string;
  x1: number;
  y1: number;
  distance: number;
  angle: number;
  delayMs: number;
  zigzag: string;
  viscous: string;
}

interface FxGeometry {
  width: number;
  height: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
  labelBelow: boolean;
  lanes: FxLane[];
  extras: FxExtraImpact[];
}

const IMPACT_PARTICLES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const GRAVITY_RINGS = [0, 1, 2, 3];
/** Desfase entre la trayectoria principal y cada objetivo extra. */
const LANE_STAGGER_MS = 80;

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function seededRandom(seedValue: number): () => number {
  let seed = (seedValue * 9301 + 49297) % 233280;
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

/** Relámpago en coordenadas locales: de (0, 60) a (distance, 60). */
function zigzagPath(distance: number, seedValue: number): string {
  const length = Math.max(1, distance);
  const segments = Math.max(5, Math.min(16, Math.round(length / 28)));
  const next = seededRandom(seedValue);
  const amplitude = Math.min(26, 10 + length * 0.045);
  const centerY = 60;

  const points: Array<[number, number]> = [[0, centerY]];
  for (let index = 1; index < segments; index += 1) {
    const t = index / segments;
    points.push([
      length * t,
      centerY + (next() * 2 - 1) * amplitude,
    ]);
  }
  points.push([length, centerY]);

  return points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
}

/** Masa viscosa: una curva gruesa y ondulada de origen a destino. */
function viscousPath(distance: number, seedValue: number): string {
  const length = Math.max(1, distance);
  const next = seededRandom(seedValue + 17);
  const centerY = 60;
  const bend = 16 + next() * 20;
  const y1 = centerY - bend;
  const y2 = centerY + bend;

  return [
    `M 0 ${centerY}`,
    `C ${length * 0.14} ${y1}, ${length * 0.28} ${y2}, ${length * 0.42} ${centerY}`,
    `S ${length * 0.72} ${y1}, ${length * 0.82} ${centerY}`,
    `S ${length * 0.94} ${y2}, ${length} ${centerY}`,
  ].join(' ');
}

@Component({
  selector: 'app-battle-fx',
  standalone: true,
  template: `
    @if (geometry(); as g) {
      <div
        class="battle-fx"
        [attr.data-effect]="effect()"
        [attr.data-element]="element()"
        [class.battle-fx--miss]="!isHit()"
        [style.--fx-color]="color()"
      >
        @for (lane of g.lanes; track lane.key) {
          @if (visibleLanes().has(lane.key)) {
        <div
          class="fx-lane"
          [style.left.px]="lane.x1"
          [style.top.px]="lane.y1"
          [style.transform]="'rotate(' + lane.angle + 'deg)'"
          [style.--fx-distance]="lane.distance + 'px'"
          [style.--fx-ring-scale]="lane.distance / 90 + 0.4"
        >
          @switch (effect()) {
            @case ('rayo') {
              <svg
                class="fx-lane-svg"
                [attr.viewBox]="'0 0 ' + lane.distance + ' 120'"
                [style.width.px]="lane.distance"
              >
                <path
                  class="fx-beam fx-beam--glow"
                  [attr.d]="lane.zigzag"
                  [attr.stroke]="color()"
                  pathLength="1"
                />
                <path class="fx-beam fx-beam--core" [attr.d]="lane.zigzag" pathLength="1" />
              </svg>
            }

            @case ('luz') {
              <span class="fx-light-beam" [style.width.px]="lane.distance"></span>
              <div class="fx-mover fx-mover--fast">
                <span class="fx-light-head"></span>
              </div>
            }

            @case ('arcoiris') {
              <span class="fx-rainbow-beam" [style.width.px]="lane.distance"></span>
              <div class="fx-mover fx-mover--fast">
                <span class="fx-rainbow-head"></span>
              </div>
            }

            @case ('oscuridad') {
              <svg
                class="fx-lane-svg"
                [attr.viewBox]="'0 0 ' + lane.distance + ' 120'"
                [style.width.px]="lane.distance"
              >
                <path class="fx-darkness-glow" [attr.d]="lane.viscous" pathLength="1" />
                <path class="fx-darkness-mass" [attr.d]="lane.viscous" pathLength="1" />
                <path class="fx-darkness-core" [attr.d]="lane.viscous" pathLength="1" />
              </svg>
            }

            @case ('gravedad') {
              @for (ring of gravityRings; track ring) {
                <span
                  class="fx-gravity-ring"
                  [style.animation-delay]="ring * 90 + 'ms'"
                ></span>
              }
            }

            @case ('fuego') {
              <div class="fx-mover fx-mover--fire">
                <span class="fx-fire-arrow"></span>
              </div>
            }

            @case ('agua') {
              <div class="fx-mover fx-mover--water">
                <svg class="fx-water-wave" viewBox="-60 -60 120 120">
                  <path
                    class="fx-water-body"
                    d="M 46 0 Q 18 -46 -34 -40 Q 6 -20 6 0 Q 6 20 -34 40 Q 18 46 46 0 Z"
                  />
                  <path
                    class="fx-water-foam"
                    d="M 46 0 Q 18 -46 -34 -40 Q 6 -20 6 0 Q 6 20 -34 40 Q 18 46 46 0"
                  />
                  <circle class="fx-water-drop" cx="-34" cy="-30" r="4" />
                  <circle class="fx-water-drop" cx="-40" cy="-12" r="3" />
                  <circle class="fx-water-drop" cx="-38" cy="16" r="4" />
                </svg>
              </div>
            }

            @case ('viento') {
              <div class="fx-mover fx-mover--cloud">
                <span class="fx-wind-streak fx-wind-streak--one"></span>
                <span class="fx-wind-streak fx-wind-streak--two"></span>
                <span class="fx-cloud"></span>
              </div>
            }

            @case ('tierra') {
              <div class="fx-mover fx-mover--rock">
                <span class="fx-rock"></span>
              </div>
            }

            @case ('hielo') {
              <div class="fx-mover fx-mover--ice">
                <span class="fx-ice-trail"></span>
                <span class="fx-ice-shard fx-ice-shard--top"></span>
                <span class="fx-ice-shard fx-ice-shard--mid"></span>
                <span class="fx-ice-shard fx-ice-shard--bottom"></span>
              </div>
            }
          }
        </div>
          }
        }

        <div
          class="fx-source"
          [style.left.px]="g.x1"
          [style.top.px]="g.y1"
          [style.border-color]="color()"
          [style.box-shadow]="'0 0 26px 8px ' + color() + '66'"
        ></div>

        <div
          class="fx-impact"
          [style.left.px]="g.x2"
          [style.top.px]="g.y2"
        >
          <span class="fx-blast"></span>

          @if (effect() === 'gravedad') {
            @for (ring of gravityRings; track ring) {
              <span
                class="fx-impact-ring"
                [style.animation-delay]="ring * 55 + 'ms'"
              ></span>
            }
          }

          @for (particle of particles; track particle) {
            <span
              class="fx-particle"
              [class]="'fx-particle fx-particle--' + effect()"
              [style.background]="particleColor(particle)"
              [style.--fx-angle]="particle * 36 + 'deg'"
              [style.animation-delay]="particle * 16 + 'ms'"
            ></span>
          }
        </div>

        @for (extra of g.extras; track extra.key) {
          @if (visibleLanes().has(extra.key) && extra.damage > 0) {
            <span
              class="fx-extra-impact"
              [style.left.px]="extra.x"
              [style.top.px]="extra.y"
            >
              <span class="fx-extra-impact__ring"></span>
              <span class="fx-extra-impact__damage">-{{ extra.damage }}</span>
            </span>
          }
        }

        <div
          class="fx-label"
          [class.fx-label--below]="g.labelBelow"
          [style.left.px]="g.labelX"
          [style.top.px]="g.labelY"
        >
          <div class="fx-label__title" [class.fx-label__title--fail]="isFail()">
            {{ title() }}
          </div>
          <div class="fx-label__amount" [style.color]="isFail() ? '#fda4af' : color()">
            {{ amount() }}
          </div>
          @for (line of secondary(); track line) {
            <div class="fx-label__extra">{{ line }}</div>
          }
        </div>
      </div>
    }
  `,
})
export class BattleFxComponent {
  protected readonly i18n = inject(I18nService);
  readonly battle = input<BattleFx | null>(null);

  protected readonly particles = IMPACT_PARTICLES;
  protected readonly gravityRings = GRAVITY_RINGS;
  protected readonly geometry = signal<FxGeometry | null>(null);
  protected readonly visibleLanes = signal<ReadonlySet<string>>(new Set());

  protected readonly element = computed<Element>(() => this.battle()?.sourceElement ?? 'rayo');
  protected readonly effect = computed(() => this.element());
  protected readonly color = computed(() => themeFor(this.element()).color);

  protected readonly isFail = computed(() => {
    const outcome = this.battle()?.outcome;
    return outcome === 'miss' || outcome === 'blocked' || outcome === 'counter-miss';
  });

  protected readonly isHit = computed(() => {
    const outcome = this.battle()?.outcome;
    return outcome === 'hit' || outcome === 'blocked' || outcome === 'counter-hit';
  });

  protected readonly title = computed(() => {
    const battle = this.battle();
    if (!battle) return '';
    switch (battle.outcome) {
      case 'miss':
        return this.i18n.t('fx.miss');
      case 'blocked':
        return battle.damage > 0 ? this.i18n.t('fx.hit') : this.i18n.t('fx.blocked');
      case 'counter-hit':
        return this.i18n.t('fx.counterHit');
      case 'counter-miss':
        return this.i18n.t('fx.counterMiss');
      default:
        return this.i18n.t('fx.hit');
    }
  });

  protected readonly amount = computed(() => {
    const battle = this.battle();
    if (!battle) return '';
    switch (battle.outcome) {
      case 'miss':
      case 'counter-miss':
        return '0';
      case 'blocked':
        return battle.damage > 0 ? `-${battle.damage}` : '0';
      default:
        return `-${battle.damage}`;
    }
  });

  protected readonly secondary = computed<string[]>(() => {
    const battle = this.battle();
    if (!battle) return [];
    const lines: string[] = [];
    if (battle.blocked > 0) lines.push(this.i18n.t('fx.blockedAmount', { amount: battle.blocked }));
    return lines;
  });

  private timer: ReturnType<typeof setTimeout> | null = null;
  private laneTimers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
      this.clearLaneTimers();
    });

    effect(() => {
      const battle = this.battle();
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.clearLaneTimers();
      if (!battle) {
        this.geometry.set(null);
        this.visibleLanes.set(new Set());
        return;
      }
      // Esperamos a que el navegador tenga el layout del estado anterior.
      this.geometry.set(null);
      this.visibleLanes.set(new Set());
      this.timer = setTimeout(() => {
        const geometry = this.measure(battle);
        this.geometry.set(geometry);
        this.visibleLanes.set(new Set(['primary']));
        for (const lane of geometry.lanes) {
          if (lane.delayMs <= 0) continue;
          this.laneTimers.push(
            setTimeout(() => {
              this.visibleLanes.update((current) => {
                const next = new Set(current);
                next.add(lane.key);
                return next;
              });
            }, lane.delayMs),
          );
        }
        this.timer = null;
      }, 0);
    });
  }

  protected particleColor(index: number): string {
    switch (this.effect()) {
      case 'arcoiris':
        return `hsl(${index * 36} 90% 62%)`;
      case 'fuego':
        return index % 2 === 0 ? '#fb923c' : '#facc15';
      case 'tierra':
        return index % 2 === 0 ? '#a8a29e' : '#78716c';
      case 'hielo':
        return index % 2 === 0 ? '#e0f2fe' : '#67e8f9';
      case 'oscuridad':
        return index % 2 === 0 ? '#0b0614' : '#6d28d9';
      case 'viento':
        return index % 2 === 0 ? '#e2e8f0' : '#a7f3d0';
      case 'agua':
        return index % 2 === 0 ? '#93c5fd' : '#3b82f6';
      case 'luz':
        return index % 2 === 0 ? '#ffffff' : '#fef9c3';
      default:
        return this.color();
    }
  }

  private measure(battle: BattleFx): FxGeometry {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const source = document.querySelector<HTMLElement>(
      `[data-card-id="${escapeAttribute(battle.sourceInstanceId)}"]`,
    );
    const target = battle.targetInstanceId
      ? document.querySelector<HTMLElement>(
          `[data-card-id="${escapeAttribute(battle.targetInstanceId)}"]`,
        )
      : (document.querySelector<HTMLElement>(`[data-player-hp="${battle.targetPlayerId}"]`) ??
        document.querySelector<HTMLElement>(`[data-player-panel="${battle.targetPlayerId}"]`));

    const sourceRect = source?.getBoundingClientRect();
    const targetRect = target?.getBoundingClientRect();

    const x1 = sourceRect ? sourceRect.left + sourceRect.width / 2 : width / 2;
    const y1 = sourceRect ? sourceRect.top + sourceRect.height / 2 : height * 0.32;
    const x2 = targetRect ? targetRect.left + targetRect.width / 2 : width / 2;
    const y2 = targetRect ? targetRect.top + targetRect.height / 2 : height * 0.68;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const labelX = Math.min(Math.max(x2, 92), width - 92);
    const labelY = Math.min(Math.max(y2, 80), height - 40);

    const extras: FxExtraImpact[] = (battle.extraTargets ?? []).map((extra, index) => {
      const element = document.querySelector<HTMLElement>(
        `[data-card-id="${escapeAttribute(extra.targetInstanceId)}"]`,
      );
      const rect = element?.getBoundingClientRect();
      return {
        key: `extra:${extra.targetInstanceId}:${index}`,
        targetInstanceId: extra.targetInstanceId,
        sourceInstanceId: extra.sourceInstanceId,
        x: rect ? rect.left + rect.width / 2 : width / 2,
        y: rect ? rect.top + rect.height / 2 : height / 2,
        damage: extra.damage,
        delayMs: extra.delayMs,
      };
    });

    const lanes: FxLane[] = [
      {
        key: 'primary',
        x1,
        y1,
        distance,
        angle,
        delayMs: 0,
        zigzag: zigzagPath(distance, battle.id),
        viscous: viscousPath(distance, battle.id),
      },
    ];

    extras.forEach((extra, index) => {
      const sourceId = extra.sourceInstanceId ?? battle.sourceInstanceId;
      const sourceElement = document.querySelector<HTMLElement>(
        `[data-card-id="${escapeAttribute(sourceId)}"]`,
      );
      const sourceRect = sourceElement?.getBoundingClientRect();
      const sx = sourceRect ? sourceRect.left + sourceRect.width / 2 : x1;
      const sy = sourceRect ? sourceRect.top + sourceRect.height / 2 : y1;
      const extraDx = extra.x - sx;
      const extraDy = extra.y - sy;
      const extraDistance = Math.max(1, Math.hypot(extraDx, extraDy));
      const extraAngle = (Math.atan2(extraDy, extraDx) * 180) / Math.PI;
      const seed = battle.id * 97 + index + 1;
      lanes.push({
        key: extra.key,
        x1: sx,
        y1: sy,
        distance: extraDistance,
        angle: extraAngle,
        delayMs: extra.delayMs ?? LANE_STAGGER_MS * (index + 1),
        zigzag: zigzagPath(extraDistance, seed),
        viscous: viscousPath(extraDistance, seed),
      });
    });

    return {
      width,
      height,
      x1,
      y1,
      x2,
      y2,
      labelX,
      labelY,
      labelBelow: false,
      lanes,
      extras,
    };
  }

  private clearLaneTimers(): void {
    for (const laneTimer of this.laneTimers) clearTimeout(laneTimer);
    this.laneTimers = [];
  }
}

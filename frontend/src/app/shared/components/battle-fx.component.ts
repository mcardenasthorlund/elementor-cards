import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import type { BattleFx } from '../../core/battle-fx';
import { themeFor } from '../../core/element-theme';

interface FxGeometry {
  width: number;
  height: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  path: string;
  labelX: number;
  labelY: number;
  labelBelow: boolean;
}

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** Relampago determinista a partir del id del efecto. */
function lightningPath(x1: number, y1: number, x2: number, y2: number, seedValue: number): string {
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
  selector: 'app-battle-fx',
  standalone: true,
  template: `
    @if (geometry(); as g) {
      <div class="battle-fx" aria-hidden="true">
        <svg
          class="battle-fx__svg"
          [attr.viewBox]="'0 0 ' + g.width + ' ' + g.height"
          preserveAspectRatio="none"
        >
          <defs>
            <filter id="fx-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            class="fx-beam fx-beam--glow"
            [attr.d]="g.path"
            [attr.stroke]="color()"
            pathLength="1"
          />
          <path class="fx-beam fx-beam--core" [attr.d]="g.path" pathLength="1" />
        </svg>

        <div
          class="fx-source"
          [style.left.px]="g.x1"
          [style.top.px]="g.y1"
          [style.border-color]="color()"
          [style.box-shadow]="'0 0 26px 8px ' + color() + '66'"
        ></div>

        <div
          class="fx-blast"
          [style.left.px]="g.x2"
          [style.top.px]="g.y2"
          [style.border-color]="color()"
          [style.background]="
            'radial-gradient(circle, ' + color() + '66 0%, ' + color() + '1a 42%, transparent 72%)'
          "
        ></div>

        @for (particle of particles; track particle) {
          <span
            class="fx-particle"
            [style.left.px]="g.x2"
            [style.top.px]="g.y2"
            [style.background]="color()"
            [style.transform]="'translate(-50%, -50%) rotate(' + particle * 45 + 'deg)'"
            [style.animation-delay]="particle * 12 + 'ms'"
          ></span>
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
  readonly battle = input<BattleFx | null>(null);

  protected readonly particles = [0, 1, 2, 3, 4, 5, 6, 7];
  protected readonly geometry = signal<FxGeometry | null>(null);
  protected readonly color = computed(() =>
    themeFor(this.battle()?.sourceElement ?? 'rayo').color,
  );

  protected readonly isFail = computed(() => {
    const outcome = this.battle()?.outcome;
    return outcome === 'miss' || outcome === 'blocked' || outcome === 'counter-miss';
  });

  protected readonly title = computed(() => {
    const battle = this.battle();
    if (!battle) return '';
    switch (battle.outcome) {
      case 'miss':
        return '¡Fallo!';
      case 'blocked':
        return battle.damage > 0 ? '¡Acierto!' : '¡Bloqueado!';
      case 'counter-hit':
        return '¡Contraataque!';
      case 'counter-miss':
        return 'Contraataque fallido';
      case 'direct':
        return 'Daño directo';
      default:
        return '¡Acierto!';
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
      case 'direct':
        return `+${battle.direct}`;
      default:
        return `-${battle.damage}`;
    }
  });

  protected readonly secondary = computed<string[]>(() => {
    const battle = this.battle();
    if (!battle || battle.outcome === 'direct') return [];
    const lines: string[] = [];
    if (battle.overflow > 0) lines.push(`${battle.overflow} a la vida`);
    if (battle.direct > 0) lines.push(`+${battle.direct} directo`);
    if (battle.blocked > 0 && battle.outcome === 'hit') lines.push(`Bloqueado ${battle.blocked}`);
    if (battle.outcome === 'blocked' && battle.blocked > 0) {
      lines.push(`Bloqueado ${battle.blocked}`);
    }
    if (battle.targetInstanceId === null && battle.damage > 0) lines.push('a la vida');
    return lines;
  });

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      if (this.timer) clearTimeout(this.timer);
    });

    effect(() => {
      const battle = this.battle();
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (!battle) {
        this.geometry.set(null);
        return;
      }
      // Esperamos a que el navegador tenga el layout del estado anterior.
      this.geometry.set(null);
      this.timer = setTimeout(() => {
        this.geometry.set(this.measure(battle));
        this.timer = null;
      }, 0);
    });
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
    const labelBelow = y2 < height / 2;
    const rawLabelY = targetRect
      ? labelBelow
        ? targetRect.bottom + 8
        : targetRect.top - 10
      : labelBelow
        ? y2 + 50
        : y2 - 60;

    return {
      width,
      height,
      x1,
      y1,
      x2,
      y2,
      path: lightningPath(x1, y1, x2, y2, battle.id),
      labelX: Math.min(Math.max(x2, 92), width - 92),
      labelY: labelBelow
        ? Math.min(Math.max(rawLabelY, 100), height - 80)
        : Math.min(Math.max(rawLabelY, 80), height - 40),
      labelBelow,
    };
  }
}

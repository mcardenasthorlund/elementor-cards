import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

interface ArrowGeometry {
  width: number;
  height: number;
  path: string;
  head: string;
}

function escapeAttribute(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function measureCard(id: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(
    `[data-card-id="${escapeAttribute(id)}"]`,
  );
  return element?.getBoundingClientRect() ?? null;
}

@Component({
  selector: 'app-selection-arrow',
  standalone: true,
  template: `
    @if (geometry(); as g) {
      <svg
        class="selection-arrow"
        [attr.viewBox]="'0 0 ' + g.width + ' ' + g.height"
        [style.color]="color()"
        aria-hidden="true"
      >
        <path class="selection-arrow__path" [attr.d]="g.path" [attr.stroke]="color()" />
        <polygon class="selection-arrow__head" [attr.points]="g.head" [attr.fill]="color()" />
      </svg>
    }
  `,
})
export class SelectionArrowComponent {
  readonly attackerId = input<string | null>(null);
  readonly targetId = input<string | null>(null);
  readonly tone = input<'self' | 'rival'>('self');

  readonly color = computed(() => (this.tone() === 'rival' ? '#c4b5fd' : '#22d3ee'));
  readonly geometry = signal<ArrowGeometry | null>(null);

  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect((onCleanup) => {
      const attackerId = this.attackerId();
      const targetId = this.targetId();
      this.geometry.set(null);
      if (!attackerId || !targetId) return;

      // Espera al layout del estado actual antes de medir.
      this.timer = setTimeout(() => {
        this.measure(attackerId, targetId);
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
    const attackerId = this.attackerId();
    const targetId = this.targetId();
    if (!attackerId || !targetId) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.measure(attackerId, targetId);
      this.timer = null;
    }, 30);
  }

  private measure(attackerId: string, targetId: string): void {
    const from = measureCard(attackerId);
    const to = measureCard(targetId);
    if (!from || !to) {
      this.geometry.set(null);
      return;
    }

    const x1 = from.left + from.width / 2;
    const y1 = from.top + from.height / 2;
    const x2 = to.left + to.width / 2;
    const y2 = to.top + to.height / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / length;
    const uy = dy / length;
    const px = -uy;
    const py = ux;

    const startOffset = Math.min(34, length * 0.22);
    const endOffset = Math.min(44, length * 0.22);
    const sx = x1 + ux * startOffset;
    const sy = y1 + uy * startOffset;
    const ex = x2 - ux * endOffset;
    const ey = y2 - uy * endOffset;

    const headLength = 12;
    const headWidth = 6;
    const baseX = ex - ux * headLength;
    const baseY = ey - uy * headLength;

    this.geometry.set({
      width: window.innerWidth,
      height: window.innerHeight,
      path: `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      head: [
        `${ex.toFixed(1)},${ey.toFixed(1)}`,
        `${(baseX + px * headWidth).toFixed(1)},${(baseY + py * headWidth).toFixed(1)}`,
        `${(baseX - px * headWidth).toFixed(1)},${(baseY - py * headWidth).toFixed(1)}`,
      ].join(' '),
    });
  }
}

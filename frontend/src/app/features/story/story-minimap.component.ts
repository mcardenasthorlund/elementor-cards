import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  computed,
  input,
  signal,
} from '@angular/core';
import type { StoryWorldConfig, StoryWorldSprite } from './story-phases';

type Facing = 'up' | 'down' | 'left' | 'right';

interface MiniBlock {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'structure' | 'landmark' | 'rock';
}

const FACING_ANGLE: Record<Facing, number> = {
  up: 0,
  right: 90,
  down: 180,
  left: -90,
};

@Component({
  selector: 'app-story-minimap',
  standalone: true,
  template: `
    <aside
      class="story-minimap"
      [class.story-minimap--collapsed]="collapsed()"
      [attr.aria-label]="'Mapa'"
    >
      <button
        type="button"
        class="story-minimap__toggle"
        [attr.title]="collapsed() ? 'Mostrar mapa (M)' : 'Ocultar mapa (M)'"
        [attr.aria-label]="collapsed() ? 'Mostrar mapa' : 'Ocultar mapa'"
        (click)="toggle()"
      >
        M
      </button>
      <svg
        class="story-minimap__svg"
        [attr.viewBox]="'0 0 ' + world().width + ' ' + world().height"
        aria-hidden="true"
      >
          <rect
            x="0"
            y="0"
            [attr.width]="world().width"
            [attr.height]="world().height"
            fill="#170d0c"
          />
          @for (path of world().paths ?? []; track path.id) {
            <path
              [attr.d]="path.d"
              fill="none"
              stroke="#6b4a36"
              [attr.stroke-width]="path.width"
              stroke-linecap="round"
              stroke-linejoin="round"
              opacity="0.85"
            />
          }
          @for (block of blocks(); track block.id) {
            <rect
              [attr.x]="block.x"
              [attr.y]="block.y"
              [attr.width]="block.width"
              [attr.height]="block.height"
              rx="18"
              [attr.fill]="block.kind === 'landmark' ? '#b45309' : block.kind === 'structure' ? '#64748b' : '#3f3f46'"
              [attr.opacity]="block.kind === 'rock' ? 0.55 : 0.9"
            />
          }
          @if (world().gate; as gate) {
            <circle
              [attr.cx]="gate.x"
              [attr.cy]="gate.y"
              r="58"
              fill="#f97316"
              opacity="0.32"
            />
            <circle [attr.cx]="gate.x" [attr.cy]="gate.y" r="30" fill="#fdba74" />
          }
          @for (npc of world().npcs; track npc.id) {
            <circle
              [attr.cx]="npc.x"
              [attr.cy]="npc.y"
              r="27"
              fill="#fde68a"
              stroke="#0f172a"
              stroke-width="8"
            />
          }
          <g #player class="story-minimap__player">
            <circle r="58" fill="#22d3ee" opacity="0.24" />
            <polygon
              points="0,-62 42,46 0,24 -42,46"
              fill="#67e8f9"
              stroke="#083344"
              stroke-width="10"
              stroke-linejoin="round"
            />
          </g>
      </svg>
    </aside>
  `,
})
export class StoryMiniMapComponent {
  readonly world = input.required<StoryWorldConfig>();
  protected readonly collapsed = signal(false);
  @ViewChild('player') private playerRef?: ElementRef<SVGGElement>;

  protected readonly blocks = computed<MiniBlock[]>(() => {
    const world = this.world();
    if ((world.sprites ?? []).length > 0) {
      return (world.sprites ?? [])
        .filter(
          (sprite: StoryWorldSprite) =>
            sprite.layer === 'structure' || sprite.layer === 'landmark',
        )
        .map((sprite) => ({
          id: sprite.id,
          x: sprite.x + sprite.width * 0.12,
          y: sprite.y + sprite.height * 0.22,
          width: sprite.width * 0.76,
          height: sprite.height * 0.66,
          kind: sprite.layer === 'landmark' ? ('landmark' as const) : ('structure' as const),
        }));
    }
    return world.obstacles.map((obstacle, index) => ({
      id: `obstacle-${index}`,
      x: obstacle.x,
      y: obstacle.y,
      width: obstacle.width,
      height: obstacle.height,
      kind: 'rock' as const,
    }));
  });

  updatePlayer(x: number, y: number, facing: Facing): void {
    const player = this.playerRef?.nativeElement;
    if (!player) return;
    player.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${FACING_ANGLE[facing]})`,
    );
  }

  protected toggle(): void {
    this.collapsed.update((value) => !value);
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'm' && event.key !== 'M') return;
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    this.toggle();
  }
}

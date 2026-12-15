import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { themeFor } from '../../core/element-theme';
import { AccountChipComponent } from '../../shared/components/account-chip.component';
import { StoryService } from './story.service';
import { StoryEntryFxComponent } from './story-entry-fx.component';
import {
  phaseById,
  storyWorldFor,
  type StoryObstacle,
  type StoryWorldConfig,
} from './story-phases';

type Direction = 'up' | 'down' | 'left' | 'right';

const PLAYER_RADIUS = 14;
const PLAYER_SPEED = 230;
const NPC_RANGE = 115;

@Component({
  selector: 'app-story-world',
  standalone: true,
  imports: [AccountChipComponent, StoryEntryFxComponent],
  template: `
    @if (phase(); as current) {
      <main class="app-shell flex min-h-[100dvh] flex-col">
        <header class="glass flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5">
          <button
            type="button"
            class="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-300 transition hover:bg-white/10"
            (click)="backToMap()"
          >
            ← {{ i18n.t('story.backMap') }}
          </button>
          <div class="min-w-0 text-center">
            <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
              {{ i18n.t('story.worldTag') }}
            </p>
            <h1 class="text-lg font-black text-white">{{ phaseName() }}</h1>
          </div>
          <div class="flex items-center gap-2">
            <app-account-chip />
            <span class="hidden rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-bold text-slate-400 sm:inline">
              {{ i18n.t('story.moveHint') }}
            </span>
          </div>
        </header>

        <section
          #viewport
          class="story-world-viewport relative mt-3 min-h-[420px] flex-1 overflow-hidden rounded-3xl border border-white/10"
          [style.--world-accent]="accent()"
        >
          @if (world(); as map) {
            <div
              class="story-world"
              [style.width.px]="map.width"
              [style.height.px]="map.height"
              [style.background]="worldBackground()"
              [style.transform]="'translate(' + -camera().x + 'px, ' + -camera().y + 'px)'"
            >
              @for (obstacle of map.obstacles; track $index) {
                <div
                  class="story-obstacle"
                  [class]="'story-obstacle story-obstacle--' + obstacle.kind"
                  [style.left.px]="obstacle.x"
                  [style.top.px]="obstacle.y"
                  [style.width.px]="obstacle.width"
                  [style.height.px]="obstacle.height"
                  aria-hidden="true"
                ></div>
              }

              <div
                class="story-npc"
                [style.left.px]="map.npc.x"
                [style.top.px]="map.npc.y"
                [class.story-npc--near]="nearNpc()"
              >
                <span class="story-npc__figure" aria-hidden="true">
                  <svg viewBox="0 0 48 60" fill="none">
                    <path d="M24 3 9 17l4 8-3 6 14 26 14-26-3-6 4-8L24 3Z" fill="currentColor" fill-opacity=".28" />
                    <circle cx="24" cy="17" r="7" fill="#fde68a" />
                    <path d="M11 28h26l-4 20H15l-4-20Z" fill="#1e1b4b" />
                    <path d="m24 12 3 6 7 .9-5 4.7 1.2 6.9L24 27.2l-6.2 3.3L19 23.6l-5-4.7 7-.9 3-6Z" fill="#c084fc" />
                  </svg>
                </span>
                <span class="story-npc__name">{{ i18n.t('story.npcName') }}</span>
                @if (nearNpc() && !dialogueOpen()) {
                  <span class="story-npc__prompt">{{ i18n.t('story.talk') }}</span>
                }
              </div>

              <div
                class="story-player"
                [class.story-player--left]="facing() === 'left'"
                [class.story-player--moving]="moving()"
                [style.left.px]="player().x"
                [style.top.px]="player().y"
                aria-hidden="true"
              >
                <svg viewBox="0 0 32 44" fill="none">
                  <ellipse cx="16" cy="41" rx="10" ry="3" fill="rgba(0,0,0,.45)" />
                  <path d="M16 3 7 13l3 5-3 4 9 19 9-19-3-4 3-5L16 3Z" fill="currentColor" fill-opacity=".36" />
                  <circle cx="16" cy="12" r="5.5" fill="#fef9c3" />
                  <path d="M12 8c2-2 6-2 8 0" stroke="#c084fc" stroke-width="2" stroke-linecap="round" />
                  <path d="M7 22h18l-3 14H10L7 22Z" fill="#312e81" />
                  <path d="m16 9 2 4 4.3.6-3.1 3 .7 4.3L16 19l-3.9 1.9.7-4.3-3.1-3L14 13l2-4Z" fill="#c084fc" />
                </svg>
              </div>
            </div>
          }

          <div class="story-world__vignette" aria-hidden="true"></div>

          <div class="absolute bottom-3 left-3 grid grid-cols-3 gap-1.5 sm:hidden">
            <span></span>
            <button type="button" class="story-dpad" (pointerdown)="press('up', $event)" (pointerup)="release('up')" (pointerleave)="release('up')" (pointercancel)="release('up')" aria-label="Arriba">▲</button>
            <span></span>
            <button type="button" class="story-dpad" (pointerdown)="press('left', $event)" (pointerup)="release('left')" (pointerleave)="release('left')" (pointercancel)="release('left')" aria-label="Izquierda">◀</button>
            <button type="button" class="story-dpad" (pointerdown)="press('down', $event)" (pointerup)="release('down')" (pointerleave)="release('down')" (pointercancel)="release('down')" aria-label="Abajo">▼</button>
            <button type="button" class="story-dpad" (pointerdown)="press('right', $event)" (pointerup)="release('right')" (pointerleave)="release('right')" (pointercancel)="release('right')" aria-label="Derecha">▶</button>
          </div>

          @if (nearNpc() && !dialogueOpen()) {
            <button
              type="button"
              class="story-talk absolute bottom-4 right-4 rounded-2xl border border-emerald-300/40 bg-emerald-400/20 px-4 py-2.5 text-xs font-black text-emerald-100 shadow-lg transition hover:bg-emerald-400/30"
              (click)="openDialogue()"
            >
              💬 {{ i18n.t('story.talk') }} <span class="opacity-60">(E)</span>
            </button>
          }

          @if (dialogueOpen()) {
            <div class="absolute inset-x-3 bottom-3 z-20 sm:inset-x-6">
              <div class="glass rounded-2xl border-white/15 p-4">
                <p class="text-[9px] font-bold uppercase tracking-[0.24em] text-fuchsia-300">
                  {{ i18n.t('story.npcName') }}
                </p>
                <p class="mt-1 text-sm leading-relaxed text-slate-200">
                  {{ i18n.t('story.npcLine', { element: phaseName() }) }}
                </p>
                <div class="mt-3 flex justify-end">
                  <button
                    type="button"
                    class="rounded-xl bg-white px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-slate-200"
                    (click)="closeDialogue()"
                  >
                    {{ i18n.t('common.close') }}
                  </button>
                </div>
              </div>
            </div>
          }
        </section>

        <p class="mt-2 text-center text-[10px] text-slate-500">
          {{ i18n.t('story.worldHint') }}
        </p>
      </main>

      @if (entryActive()) {
        <app-story-entry-fx
          [element]="current.element"
          [name]="phaseName()"
          (done)="finishEntry()"
        />
      }
    }
  `,
})
export class StoryWorldComponent implements AfterViewInit, OnDestroy {
  protected readonly i18n = inject(I18nService);
  private readonly story = inject(StoryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('viewport')
  private viewport!: ElementRef<HTMLElement>;

  private readonly phaseId = this.route.snapshot.paramMap.get('phaseId');
  protected readonly phase = computed(() => phaseById(this.phaseId));
  protected readonly world = computed<StoryWorldConfig | null>(() => {
    const phase = this.phase();
    return phase ? storyWorldFor(phase) : null;
  });

  protected readonly player = signal({ x: 190, y: 1000 });
  protected readonly camera = signal({ x: 0, y: 0 });
  protected readonly facing = signal<Direction>('down');
  protected readonly moving = signal(false);
  protected readonly nearNpc = signal(false);
  protected readonly dialogueOpen = signal(false);
  protected readonly entryActive = signal(true);

  protected readonly accent = computed(() =>
    this.phase() ? themeFor(this.phase()!.element).color : '#67e8f9',
  );

  private readonly directions = new Set<Direction>();
  private frame: number | null = null;
  private lastFrame = 0;
  private viewWidth = 0;
  private viewHeight = 0;
  private observer: ResizeObserver | null = null;

  constructor() {
    const phase = this.phase();
    if (!phase || !this.auth.user() || !this.story.isUnlocked(phase)) {
      void this.router.navigate(['/story']);
      return;
    }
    this.story.setCurrent(phase.id);
    const world = storyWorldFor(phase);
    this.player.set({ x: world.spawn.x, y: world.spawn.y });
  }

  ngAfterViewInit(): void {
    const element = this.viewport?.nativeElement;
    if (!element) return;
    this.measure(element);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.measure(element));
      this.observer.observe(element);
    }
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  ngOnDestroy(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.observer?.disconnect();
    this.observer = null;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.dialogueOpen()) {
      this.closeDialogue();
      return;
    }
    if ((event.key === 'e' || event.key === 'E') && this.nearNpc() && !this.dialogueOpen()) {
      this.openDialogue();
      return;
    }
    const direction = this.directionForKey(event.key);
    if (!direction) return;
    event.preventDefault();
    if (this.dialogueOpen()) return;
    this.directions.add(direction);
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    const direction = this.directionForKey(event.key);
    if (direction) this.directions.delete(direction);
  }

  @HostListener('window:blur')
  onBlur(): void {
    this.directions.clear();
  }

  protected press(direction: Direction, event: PointerEvent): void {
    event.preventDefault();
    this.directions.add(direction);
  }

  protected release(direction: Direction): void {
    this.directions.delete(direction);
  }

  protected openDialogue(): void {
    if (!this.nearNpc()) return;
    this.directions.clear();
    this.moving.set(false);
    this.dialogueOpen.set(true);
  }

  protected closeDialogue(): void {
    this.dialogueOpen.set(false);
  }

  protected finishEntry(): void {
    this.entryActive.set(false);
  }

  protected backToMap(): void {
    const phase = this.phase();
    if (phase) {
      this.story.completePhase(phase.id);
      void this.story.saveRemote();
    }
    void this.router.navigate(['/story']);
  }

  protected phaseName(): string {
    const phase = this.phase();
    return phase ? this.i18n.td(`element.${phase.element}`) : '';
  }

  protected worldBackground(): string {
    const color = this.accent();
    return [
      `radial-gradient(circle at 28% 22%, ${color}33, transparent 42%)`,
      `radial-gradient(circle at 76% 74%, ${color}22, transparent 48%)`,
      'linear-gradient(160deg, #0b1220, #050912 58%, #070b14)',
    ].join(', ');
  }

  private tick = (now: number): void => {
    const delta = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.update(delta);
    this.frame = requestAnimationFrame(this.tick);
  };

  private update(delta: number): void {
    const world = this.world();
    if (!world) return;

    if ((this.viewWidth === 0 || this.viewHeight === 0) && this.viewport?.nativeElement) {
      this.measure(this.viewport.nativeElement);
    }

    let dx = 0;
    let dy = 0;
    if (!this.dialogueOpen() && !this.entryActive()) {
      dx = (this.directions.has('right') ? 1 : 0) - (this.directions.has('left') ? 1 : 0);
      dy = (this.directions.has('down') ? 1 : 0) - (this.directions.has('up') ? 1 : 0);
      if (dx !== 0 && dy !== 0) dy = 0;
    }

    this.moving.set(dx !== 0 || dy !== 0);
    if (dx !== 0 || dy !== 0) {
      this.facing.set(dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up');
      const position = this.player();
      const step = PLAYER_SPEED * delta;
      const nextX = this.clamp(position.x + dx * step, PLAYER_RADIUS, world.width - PLAYER_RADIUS);
      if (!this.collides(world, nextX, position.y)) {
        position.x = nextX;
      }
      const nextY = this.clamp(position.y + dy * step, PLAYER_RADIUS, world.height - PLAYER_RADIUS);
      if (!this.collides(world, position.x, nextY)) {
        position.y = nextY;
      }
      this.player.set({ ...position });
    }

    const position = this.player();
    this.nearNpc.set(
      Math.hypot(position.x - world.npc.x, position.y - world.npc.y) <= NPC_RANGE,
    );

    const maxX = Math.max(0, world.width - this.viewWidth);
    const maxY = Math.max(0, world.height - this.viewHeight);
    this.camera.set({
      x: this.clamp(position.x - this.viewWidth / 2, 0, maxX),
      y: this.clamp(position.y - this.viewHeight / 2, 0, maxY),
    });
  }

  private collides(world: StoryWorldConfig, x: number, y: number): boolean {
    return world.obstacles.some((obstacle) => this.hitsObstacle(obstacle, x, y));
  }

  private hitsObstacle(obstacle: StoryObstacle, x: number, y: number): boolean {
    return (
      x - PLAYER_RADIUS < obstacle.x + obstacle.width &&
      x + PLAYER_RADIUS > obstacle.x &&
      y - PLAYER_RADIUS < obstacle.y + obstacle.height &&
      y + PLAYER_RADIUS > obstacle.y
    );
  }

  private measure(element: HTMLElement): void {
    this.viewWidth = element.clientWidth;
    this.viewHeight = element.clientHeight;
  }

  private directionForKey(key: string): Direction | null {
    switch (key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        return 'up';
      case 'ArrowDown':
      case 's':
      case 'S':
        return 'down';
      case 'ArrowLeft':
      case 'a':
      case 'A':
        return 'left';
      case 'ArrowRight':
      case 'd':
      case 'D':
        return 'right';
      default:
        return null;
    }
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}

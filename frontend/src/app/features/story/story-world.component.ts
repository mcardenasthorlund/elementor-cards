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
import { DEFAULT_AVATAR } from '@shared/index';
import { AssetPreloadService } from '../../core/asset-preload.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { themeFor } from '../../core/element-theme';
import { PlayerAvatarComponent } from '../../shared/components/player-avatar.component';
import { StoryService } from './story.service';
import { StoryEntryFxComponent } from './story-entry-fx.component';
import { StoryMiniMapComponent } from './story-minimap.component';
import {
  combineMoveVectors,
  computeJoystick,
  normalizeMoveVector,
  movementFacing,
  type MoveVector,
} from './story-joystick';
import { storyWorldBackground } from './story-world-background';
import {
  phaseById,
  storyWorldFor,
  type StoryObstacle,
  type StoryWorldConfig,
  type StoryWorldNpc,
} from './story-phases';

type Direction = 'up' | 'down' | 'left' | 'right';

const PLAYER_RADIUS = 14;
const PLAYER_SPEED = 230;
const NPC_RANGE = 140;
const GATE_RANGE = 125;

@Component({
  selector: 'app-story-world',
  standalone: true,
  imports: [PlayerAvatarComponent, StoryEntryFxComponent, StoryMiniMapComponent],
  template: `
    @if (phase(); as current) {
      <main
        class="story-world-page app-shell flex flex-col"
        [class.story-world-page--entering]="entryActive()"
      >
        <header class="story-world__header glass grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl px-3 py-2.5">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10"
            [attr.aria-label]="i18n.t('story.backMap')"
            [attr.title]="i18n.t('story.backMap')"
            (click)="backToMap()"
          >
            <svg
              class="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="M16 17l5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
          </button>
          <div class="min-w-0 text-center">
            <p class="text-[9px] font-bold uppercase tracking-[0.28em] text-fuchsia-300">
              {{ i18n.t('story.worldTag') }}
            </p>
            <h1 class="text-lg font-black text-white">{{ worldTitle() }}</h1>
          </div>
          <span class="h-8 w-8" aria-hidden="true"></span>
        </header>

        <section
          #viewport
          class="story-world-viewport relative mt-3 flex-1 overflow-hidden rounded-3xl border border-white/10"
          [style.--world-accent]="accent()"
        >
          @if (world(); as map) {
            <div
              #world
              class="story-world"
              [class.story-world--fuego]="map.custom"
              [class.story-world--loading]="!assetsReady()"
              [style]="worldStyle()"
            >
              @for (sprite of map.sprites ?? []; track sprite.id) {
                <div
                  class="story-world__sprite"
                  [class.story-world__sprite--flip]="sprite.flip"
                  [class.story-world__sprite--structure]="sprite.layer === 'structure'"
                  [class.story-world__sprite--decor]="sprite.layer === 'decor'"
                  [class.story-world__sprite--landmark]="sprite.layer === 'landmark'"
                  [class.story-world__sprite--ground]="sprite.layer === 'ground'"
                  [style.left.px]="sprite.x"
                  [style.top.px]="sprite.y"
                  [style.width.px]="sprite.width"
                  [style.height.px]="sprite.height"
                  [style.opacity]="sprite.opacity ?? 1"
                  [style.background-image]="'url(' + sprite.src + ')'"
                  [style.transform]="
                    sprite.rotation ? 'rotate(' + sprite.rotation + 'deg)' : null
                  "
                  aria-hidden="true"
                ></div>
              }

              @if (map.gate; as gate) {
                <div
                  class="story-world__gate"
                  [style.left.px]="gate.x"
                  [style.top.px]="gate.y"
                >
                  <span class="story-world__gate-glow" aria-hidden="true"></span>
                  <span class="story-world__gate-label">{{ i18n.td(gate.labelKey) }}</span>
                </div>
              }

              @if (!map.custom) {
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
              }

              @for (npc of map.npcs; track npc.id) {
                <div
                  class="story-npc"
                  [style.left.px]="npc.x"
                  [style.top.px]="npc.y"
                  [class.story-npc--near]="nearNpc()?.id === npc.id"
                >
                  @if (npc.sprite) {
                    <span
                      class="story-npc__sprite"
                      [style.background-image]="'url(' + npc.sprite + ')'"
                      aria-hidden="true"
                    ></span>
                  } @else {
                    <span class="story-npc__figure" aria-hidden="true">
                      <svg viewBox="0 0 48 60" fill="none">
                        <path d="M24 3 9 17l4 8-3 6 14 26 14-26-3-6 4-8L24 3Z" fill="currentColor" fill-opacity=".28" />
                        <circle cx="24" cy="17" r="7" fill="#fde68a" />
                        <path d="M11 28h26l-4 20H15l-4-20Z" fill="#1e1b4b" />
                        <path d="m24 12 3 6 7 .9-5 4.7 1.2 6.9L24 27.2l-6.2 3.3L19 23.6l-5-4.7 7-.9 3-6Z" fill="#c084fc" />
                      </svg>
                    </span>
                  }
                  <span class="story-npc__name">{{ i18n.td(npc.nameKey) }}</span>
                  @if (nearNpc()?.id === npc.id && !dialogueOpen()) {
                    <span class="story-npc__prompt">{{ i18n.t('story.talk') }}</span>
                  }
                </div>
              }

              <div
                #player
                class="story-player"
                [class.story-player--moving]="moving()"
                aria-hidden="true"
              >
                <app-player-avatar [avatar]="avatar()" [size]="34" />
              </div>
            </div>
            <app-story-minimap [world]="map" />
          }

          <div class="story-world__vignette" aria-hidden="true"></div>

          @if (!assetsReady()) {
            <div class="story-world__loader" role="status" aria-live="polite">
              <span class="story-world__spinner" aria-hidden="true"></span>
              <span>{{ i18n.t('story.worldLoading') }}</span>
            </div>
          }

          @if (assetsReady()) {
          <div class="story-joystick" aria-hidden="false">
            <div
              class="story-joystick__base"
              [class.story-joystick__base--active]="joystickActive()"
              role="group"
              [attr.aria-label]="i18n.t('story.joystickAria')"
              (pointerdown)="onJoystickDown($event)"
              (pointermove)="onJoystickMove($event)"
              (pointerup)="onJoystickUp($event)"
              (pointercancel)="onJoystickUp($event)"
              (lostpointercapture)="onJoystickUp($event)"
            >
              <span class="story-joystick__arrow story-joystick__arrow--up" aria-hidden="true"></span>
              <span class="story-joystick__arrow story-joystick__arrow--down" aria-hidden="true"></span>
              <span class="story-joystick__arrow story-joystick__arrow--left" aria-hidden="true"></span>
              <span class="story-joystick__arrow story-joystick__arrow--right" aria-hidden="true"></span>
              <span
                class="story-joystick__knob"
                [style.transform]="
                  'translate(' + joystickKnob().x + 'px, ' + joystickKnob().y + 'px)'
                "
                aria-hidden="true"
              ></span>
            </div>
          </div>

          @if (assetsReady() && nearGate() && !nearNpc() && !dialogueOpen()) {
            <button
              type="button"
              class="story-talk story-talk--gate"
              [attr.aria-label]="i18n.t('story.fire.volcanoEnter')"
              (click)="enterVolcano()"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3c2.5 3.4 5.4 5.4 5.4 9.1a5.4 5.4 0 0 1-10.8 0C6.6 8.4 9.5 6.4 12 3Z" />
                <path d="M12 21v-5" />
              </svg>
              <span>{{ i18n.t('story.fire.volcanoEnter') }}</span>
              <kbd class="story-talk__key">E</kbd>
            </button>
          }

          @if (assetsReady() && nearNpc() && !dialogueOpen()) {
            <button
              type="button"
              class="story-talk"
              [attr.aria-label]="i18n.t('story.talk')"
              (click)="openDialogue()"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />
                <path d="M8 10h8M8 14h5" />
              </svg>
              <span>{{ i18n.t('story.talk') }}</span>
              <kbd class="story-talk__key">E</kbd>
            </button>
          }
          }

          @if (assetsReady() && dialogueOpen()) {
            @if (nearNpc(); as npc) {
              <div class="absolute inset-x-3 bottom-3 z-40 sm:inset-x-6">
                <div class="glass rounded-2xl border-white/15 p-4">
                  <p class="text-[9px] font-bold uppercase tracking-[0.24em] text-fuchsia-300">
                    {{ i18n.td(npc.nameKey) }}
                  </p>
                  <p class="mt-1 text-sm leading-relaxed text-slate-200">
                    {{ i18n.td(npc.lineKey, { element: phaseName() }) }}
                  </p>
                  @if (npc.practice) {
                    <p class="mt-3 text-sm font-bold leading-relaxed text-amber-200">
                      {{ i18n.t('story.practice.question') }}
                    </p>
                    <div class="mt-3 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        class="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
                        (click)="closeDialogue()"
                      >
                        {{ i18n.t('story.practice.no') }}
                      </button>
                      <button
                        type="button"
                        class="rounded-xl bg-gradient-to-r from-amber-300 to-orange-300 px-4 py-2 text-xs font-black text-slate-950 transition hover:from-amber-200 hover:to-orange-200"
                        (click)="startPractice()"
                      >
                        {{ i18n.t('story.practice.yes') }}
                      </button>
                    </div>
                  } @else {
                    <div class="mt-3 flex justify-end">
                      <button
                        type="button"
                        class="rounded-xl bg-white px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-slate-200"
                        (click)="closeDialogue()"
                      >
                        {{ i18n.t('common.close') }}
                      </button>
                    </div>
                  }
                </div>
              </div>
            }
          }
        </section>

        <p class="story-world__hint mt-2 text-center text-[10px] text-slate-500">
          {{ i18n.t('story.worldHint') }}
        </p>
      </main>

      @if (entryActive() && assetsReady()) {
        <app-story-entry-fx
          [element]="current.element"
          [name]="worldTitle()"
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
  private readonly preload = inject(AssetPreloadService);

  @ViewChild('viewport')
  private viewport!: ElementRef<HTMLElement>;
  @ViewChild('world')
  private worldRef?: ElementRef<HTMLElement>;
  @ViewChild('player')
  private playerRef?: ElementRef<HTMLElement>;
  @ViewChild(StoryMiniMapComponent)
  private miniMap?: StoryMiniMapComponent;

  private readonly phaseId = this.route.snapshot.paramMap.get('phaseId');
  protected readonly phase = computed(() => phaseById(this.phaseId));
  protected readonly world = computed<StoryWorldConfig | null>(() => {
    const phase = this.phase();
    return phase ? storyWorldFor(phase) : null;
  });

  protected readonly assetsReady = signal(false);
  protected readonly moving = signal(false);
  protected readonly nearNpc = signal<StoryWorldNpc | null>(null);
  protected readonly nearGate = signal(false);
  protected readonly dialogueOpen = signal(false);
  protected readonly entryActive = signal(true);
  protected readonly joystickActive = signal(false);
  protected readonly joystickKnob = signal<MoveVector>({ x: 0, y: 0 });

  protected readonly accent = computed(() =>
    this.phase() ? themeFor(this.phase()!.element).color : '#67e8f9',
  );
  protected readonly avatar = computed(
    () => this.auth.user()?.avatar ?? DEFAULT_AVATAR,
  );

  private readonly directions = new Set<Direction>();
  private readonly playerPosition = { x: 190, y: 1000 };
  private readonly cameraPosition = { x: 0, y: 0 };
  private facing: Direction = 'down';
  private joystickPointerId: number | null = null;
  private joystickVector: MoveVector = { x: 0, y: 0 };
  private frame: number | null = null;
  private lastFrame = 0;
  private viewWidth = 0;
  private viewHeight = 0;
  private observer: ResizeObserver | null = null;
  private renderedPlayerX = Number.NaN;
  private renderedPlayerY = Number.NaN;
  private renderedFacing: Direction | null = null;

  constructor() {
    const phase = this.phase();
    if (!phase || !this.auth.user() || !this.story.isUnlocked(phase)) {
      void this.router.navigate(['/story']);
      return;
    }
    this.story.setCurrent(phase.id);
    const world = storyWorldFor(phase);
    const savedPosition = this.restorePracticeReturnPosition();
    if (savedPosition) {
      this.playerPosition.x = Math.max(PLAYER_RADIUS, Math.min(world.width - PLAYER_RADIUS, savedPosition.x));
      this.playerPosition.y = Math.max(PLAYER_RADIUS, Math.min(world.height - PLAYER_RADIUS, savedPosition.y));
      this.entryActive.set(false);
    } else {
      this.playerPosition.x = world.spawn.x;
      this.playerPosition.y = world.spawn.y;
    }
    void this.preload.ensureImagesLoaded(this.worldImageUrls(world)).finally(() => {
      this.assetsReady.set(true);
    });
  }

  ngAfterViewInit(): void {
    const element = this.viewport?.nativeElement;
    if (!element) return;
    this.measure(element);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.measure(element);
        this.updateCamera();
      });
      this.observer.observe(element);
    }
    this.renderPlayer();
    this.updateCamera();
    this.miniMap?.updatePlayer(this.playerPosition.x, this.playerPosition.y, this.facing);
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  ngOnDestroy(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.observer?.disconnect();
    this.observer = null;
    this.resetJoystick();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.dialogueOpen()) {
      this.closeDialogue();
      return;
    }
    if ((event.key === 'e' || event.key === 'E') && !this.dialogueOpen()) {
      if (this.nearNpc()) {
        this.openDialogue();
        return;
      }
      if (this.nearGate()) {
        this.enterVolcano();
        return;
      }
    }
    const direction = this.directionForKey(event.key);
    if (!direction) return;
    event.preventDefault();
    if (this.dialogueOpen() || !this.assetsReady()) return;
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
    this.resetJoystick();
  }

  protected onJoystickDown(event: PointerEvent): void {
    event.preventDefault();
    if (this.dialogueOpen() || this.entryActive() || !this.assetsReady()) return;
    const element = event.currentTarget as HTMLElement;
    element.setPointerCapture?.(event.pointerId);
    this.joystickPointerId = event.pointerId;
    this.joystickActive.set(true);
    this.updateJoystick(event);
  }

  protected onJoystickMove(event: PointerEvent): void {
    if (this.joystickPointerId !== event.pointerId) return;
    event.preventDefault();
    this.updateJoystick(event);
  }

  protected onJoystickUp(event: PointerEvent): void {
    if (this.joystickPointerId !== null && this.joystickPointerId !== event.pointerId) return;
    const element = event.currentTarget as HTMLElement | null;
    if (element?.hasPointerCapture?.(event.pointerId)) {
      element.releasePointerCapture(event.pointerId);
    }
    this.resetJoystick();
  }

  protected openDialogue(): void {
    if (!this.nearNpc()) return;
    this.directions.clear();
    this.resetJoystick();
    this.moving.set(false);
    this.dialogueOpen.set(true);
  }

  protected closeDialogue(): void {
    this.dialogueOpen.set(false);
  }

  protected startPractice(): void {
    const phase = this.phase();
    if (!phase) return;
    this.savePracticeReturnPosition();
    this.dialogueOpen.set(false);
    void this.router.navigate(['/story', phase.id, 'practica']);
  }

  protected enterVolcano(): void {
    const phase = this.phase();
    if (!phase) return;
    this.savePracticeReturnPosition();
    this.directions.clear();
    this.resetJoystick();
    this.moving.set(false);
    void this.router.navigate(['/story', phase.id, 'volcan']);
  }

  private practicePositionKey(): string | null {
    const phase = this.phase();
    return phase ? `elemental.story.position.${phase.id}` : null;
  }

  private savePracticeReturnPosition(): void {
    const key = this.practicePositionKey();
    if (!key) return;
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({ x: this.playerPosition.x, y: this.playerPosition.y, at: Date.now() }),
      );
    } catch {
      // Sin sessionStorage se vuelve al punto de aparición por defecto.
    }
  }

  private restorePracticeReturnPosition(): { x: number; y: number } | null {
    const key = this.practicePositionKey();
    if (!key) return null;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      sessionStorage.removeItem(key);
      const parsed = JSON.parse(raw) as { x?: number; y?: number; at?: number };
      if (
        typeof parsed.x !== 'number' ||
        typeof parsed.y !== 'number' ||
        typeof parsed.at !== 'number' ||
        Date.now() - parsed.at > 15 * 60 * 1000
      ) {
        return null;
      }
      return { x: parsed.x, y: parsed.y };
    } catch {
      return null;
    }
  }

  private clearPracticeReturnPosition(): void {
    const key = this.practicePositionKey();
    if (!key) return;
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nada que limpiar.
    }
  }

  protected finishEntry(): void {
    this.entryActive.set(false);
  }

  protected backToMap(): void {
    this.clearPracticeReturnPosition();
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

  protected worldTitle(): string {
    const phase = this.phase();
    if (!phase) return '';
    return phase.worldTitleKey
      ? this.i18n.td(phase.worldTitleKey)
      : this.i18n.t('story.worldOf', { element: this.phaseName() });
  }

  protected worldStyle(): Record<string, string> {
    const map = this.world();
    if (!map) return {};
    const styles: Record<string, string> = {
      width: `${map.width}px`,
      height: `${map.height}px`,
    };
    if (map.backgroundImage) {
      styles['background-color'] = '#140b0d';
      styles['background-image'] = `url("${map.backgroundImage}")`;
      styles['background-size'] = `${map.width}px ${map.height}px`;
      styles['background-position'] = '0 0';
      styles['background-repeat'] = 'no-repeat';
    } else {
      styles['background'] = storyWorldBackground(this.accent());
    }
    return styles;
  }

  private worldImageUrls(world: StoryWorldConfig): string[] {
    const urls = new Set<string>();
    if (world.backgroundImage) urls.add(world.backgroundImage);
    else if (world.floorTexture) urls.add(world.floorTexture);
    for (const sprite of world.sprites ?? []) urls.add(sprite.src);
    for (const npc of world.npcs) {
      if (npc.sprite) urls.add(npc.sprite);
    }
    return Array.from(urls);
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
    if (!this.dialogueOpen() && !this.entryActive() && this.assetsReady()) {
      const keyX = (this.directions.has('right') ? 1 : 0) - (this.directions.has('left') ? 1 : 0);
      const keyY = (this.directions.has('down') ? 1 : 0) - (this.directions.has('up') ? 1 : 0);
      const keyboard = normalizeMoveVector(keyX, keyY);
      const combined = combineMoveVectors(keyboard, this.joystickVector);
      dx = combined.x;
      dy = combined.y;
    }

    const magnitude = Math.hypot(dx, dy);
    const isMoving = magnitude > 0.001;
    if (this.moving() !== isMoving) this.moving.set(isMoving);
    if (isMoving) {
      const nextFacing = movementFacing({ x: dx, y: dy });
      if (nextFacing !== this.facing) this.facing = nextFacing;
      const position = this.playerPosition;
      const step = PLAYER_SPEED * delta;
      const nextX = this.clamp(position.x + dx * step, PLAYER_RADIUS, world.width - PLAYER_RADIUS);
      if (!this.collides(world, nextX, position.y)) {
        position.x = nextX;
      }
      const nextY = this.clamp(position.y + dy * step, PLAYER_RADIUS, world.height - PLAYER_RADIUS);
      if (!this.collides(world, position.x, nextY)) {
        position.y = nextY;
      }
      this.renderPlayer();
    }

    const position = this.playerPosition;
    let nearestNpc: StoryWorldNpc | null = null;
    let nearestDistance = NPC_RANGE;
    for (const npc of world.npcs) {
      const distance = Math.hypot(position.x - npc.x, position.y - npc.y);
      if (distance <= nearestDistance) {
        nearestDistance = distance;
        nearestNpc = npc;
      }
    }
    if (this.nearNpc()?.id !== nearestNpc?.id) {
      this.nearNpc.set(nearestNpc);
    }

    const gate = world.gate;
    const gateNear = Boolean(
      gate && Math.hypot(position.x - gate.x, position.y - gate.y) <= GATE_RANGE,
    );
    if (this.nearGate() !== gateNear) this.nearGate.set(gateNear);

    this.updateCamera();
  }

  private renderPlayer(): void {
    this.miniMap?.updatePlayer(this.playerPosition.x, this.playerPosition.y, this.facing);
    const element = this.playerRef?.nativeElement;
    if (!element) return;
    const { x, y } = this.playerPosition;
    if (
      this.renderedPlayerX === x &&
      this.renderedPlayerY === y &&
      this.renderedFacing === this.facing
    ) {
      return;
    }
    this.renderedPlayerX = x;
    this.renderedPlayerY = y;
    this.renderedFacing = this.facing;
    const flip = this.facing === 'left' ? ' scaleX(-1)' : '';
    element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -82%)${flip}`;
  }

  private updateCamera(): void {
    const world = this.world();
    if (!world) return;
    const maxX = Math.max(0, world.width - this.viewWidth);
    const maxY = Math.max(0, world.height - this.viewHeight);
    const x = this.clamp(this.playerPosition.x - this.viewWidth / 2, 0, maxX);
    const y = this.clamp(this.playerPosition.y - this.viewHeight / 2, 0, maxY);
    if (this.cameraPosition.x === x && this.cameraPosition.y === y) return;
    this.cameraPosition.x = x;
    this.cameraPosition.y = y;
    const element = this.worldRef?.nativeElement;
    if (!element) return;
    element.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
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

  private updateJoystick(event: PointerEvent): void {
    const element = event.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.3);
    const result = computeJoystick(event.clientX - cx, event.clientY - cy, radius);
    this.joystickKnob.set({ x: result.knobX, y: result.knobY });
    this.joystickVector = result.vector;
  }

  private resetJoystick(): void {
    this.joystickPointerId = null;
    this.joystickVector = { x: 0, y: 0 };
    this.joystickKnob.set({ x: 0, y: 0 });
    this.joystickActive.set(false);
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

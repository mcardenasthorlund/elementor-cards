import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { Element } from '@shared/models/card.model';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { I18nService } from '../../core/i18n/i18n.service';
import type { TranslationKey } from '../../core/i18n/locales';
import { phaseById } from './story-phases';
import {
  PRACTICE_ENEMY_SPRITES,
  type PracticeCard,
} from './story-practice.model';
import { spawnShotFx } from './story-shot-fx';
import { StoryService } from './story.service';
import {
  VOLCANO_BOSS_HP,
  VOLCANO_MAX_HP,
  VOLCANO_SPRITES,
  VOLCANO_SPRITE_ASPECT,
  advanceVolcano,
  castRay,
  createVolcanoState,
  fireVolcanoCard,
  moveVolcanoPlayer,
  normalizeAngle,
  projectVolcanoSprite,
  rotateVolcanoPlayer,
  selectVolcanoCard,
  volcanoFovForViewport,
  volcanoRenderProfile,
  volcanoVerticalScale,
  type VolcanoEvent,
  type VolcanoFireResult,
  type VolcanoState,
} from './story-volcano.model';

interface SpriteImage {
  image: HTMLImageElement;
  ready: boolean;
}

interface JoystickVector {
  x: number;
  y: number;
}

interface TextureData {
  size: number;
  data: Uint32Array;
}

interface DrawSprite {
  x: number;
  y: number;
  heightUnits: number;
  image?: HTMLImageElement;
  color?: string;
  glow?: string;
  alpha?: number;
  shadow?: boolean;
  flash?: boolean;
}

const LOOK_SENSITIVITY_MOUSE = 0.0026;
const LOOK_SENSITIVITY_TOUCH = 0.006;

@Component({
  selector: 'app-story-volcano',
  standalone: true,
  template: `
    <main
      #page
      class="volcano-page practice-page"
      [class.practice-page--hurt]="hurt()"
      [class.volcano-page--victory]="victory()"
    >
      <canvas
        #canvas
        class="volcano-canvas"
        (pointerdown)="onCanvasPointerDown($event)"
        (pointermove)="onCanvasPointerMove($event)"
        (pointerup)="onCanvasPointerUp($event)"
        (pointercancel)="onCanvasPointerUp($event)"
        (contextmenu)="$event.preventDefault()"
      ></canvas>
      <div class="volcano-vignette" aria-hidden="true"></div>
      <div class="practice-embers volcano-embers" aria-hidden="true">
        @for (ember of embers; track ember.id) {
          <span
            class="practice-ember"
            [style.left.%]="ember.left"
            [style.width.px]="ember.size"
            [style.height.px]="ember.size"
            [style.animation-delay.s]="ember.delay"
            [style.animation-duration.s]="ember.duration"
          ></span>
        }
      </div>

      <div #fxLayer class="practice-fx volcano-fx" aria-hidden="true"></div>

      <div #crosshair class="practice-crosshair volcano-crosshair" aria-hidden="true">
        <span class="practice-crosshair__ring"></span>
        <span class="practice-crosshair__dot"></span>
        <span class="practice-crosshair__tick practice-crosshair__tick--top"></span>
        <span class="practice-crosshair__tick practice-crosshair__tick--bottom"></span>
        <span class="practice-crosshair__tick practice-crosshair__tick--left"></span>
        <span class="practice-crosshair__tick practice-crosshair__tick--right"></span>
      </div>

      <header class="practice-hud volcano-hud">
        <div class="practice-hud__brand">
          <p class="practice-hud__eyebrow">{{ i18n.t('story.world.fuego') }}</p>
          <h1 class="practice-hud__title">{{ i18n.t('volcano.title') }}</h1>
        </div>

        <div class="practice-hud__hp" role="status" [attr.aria-label]="i18n.t('practice.hp') + ' ' + hp() + '/' + maxHp">
          <div class="practice-hud__hp-row">
            <span class="practice-hud__hp-label">{{ i18n.t('practice.hp') }}</span>
            <strong class="practice-hud__hp-value">{{ hp() }}<span>/{{ maxHp }}</span></strong>
          </div>
          <div class="practice-hud__hp-track">
            <div class="practice-hud__hp-fill" [style.width.%]="hp() * 10"></div>
          </div>
        </div>

        <div class="practice-hud__right">
          <div class="practice-hud__kills">
            <span>{{ i18n.t('practice.kills') }}</span>
            <strong>{{ kills() }}</strong>
          </div>
          <button
            type="button"
            class="practice-hud__exit"
            [attr.aria-label]="i18n.t('practice.exitAria')"
            (pointerdown)="$event.stopPropagation()"
            (click)="openExitConfirm()"
          >
            {{ i18n.t('practice.exit') }}
          </button>
        </div>
      </header>

      <p class="practice-hint volcano-hint">{{ i18n.t('volcano.hint') }}</p>

      @if (bossEngaged() && bossAlive()) {
        <div class="volcano-boss" role="status">
          <div class="volcano-boss__row">
            <span class="volcano-boss__name">{{ i18n.t('volcano.bossName') }}</span>
            <strong>{{ bossHp() }}/{{ bossMaxHp }}</strong>
          </div>
          <div class="volcano-boss__track">
            <div class="volcano-boss__fill" [style.width.%]="(bossHp() / bossMaxHp) * 100"></div>
          </div>
        </div>
      }

      @if (notice(); as message) {
        <div class="volcano-notice" role="status">{{ message }}</div>
      }

      @if (doorOpen() && bossAlive() === false && !victory()) {
        <div class="volcano-objective">{{ i18n.t('volcano.altarHint') }}</div>
      }

      <aside class="volcano-minimap" [class.volcano-minimap--collapsed]="minimapCollapsed()">
        <button
          type="button"
          class="story-minimap__toggle"
          [attr.title]="minimapCollapsed() ? 'Mostrar mapa (M)' : 'Ocultar mapa (M)'"
          [attr.aria-label]="minimapCollapsed() ? 'Mostrar mapa' : 'Ocultar mapa'"
          (pointerdown)="$event.stopPropagation()"
          (click)="toggleMinimap()"
        >
          M
        </button>
        <canvas #minimap class="volcano-minimap__canvas" width="150" height="150"></canvas>
      </aside>

      <div
        class="volcano-joystick"
        [class.volcano-joystick--active]="joystickActive()"
        aria-hidden="true"
        (pointerdown)="onJoystickDown($event)"
        (pointermove)="onJoystickMove($event)"
        (pointerup)="onJoystickUp($event)"
        (pointercancel)="onJoystickUp($event)"
      >
        <span
          class="volcano-joystick__knob"
          [style.transform]="'translate(' + joystickKnob().x + 'px, ' + joystickKnob().y + 'px)'"
        ></span>
      </div>

      <footer class="practice-hand">
        @for (card of cards(); track card.id; let i = $index) {
          <button
            type="button"
            class="practice-card"
            [class.practice-card--selected]="selected() === i"
            [style.--card-accent]="cardColor(card)"
            [attr.aria-label]="cardAria(card, i)"
            [attr.aria-pressed]="selected() === i"
            (pointerdown)="$event.stopPropagation()"
            (click)="selectCard(i, $event)"
          >
            <span class="practice-card__hotkey">{{ i + 1 }}</span>
            <span class="practice-card__cooldown" aria-hidden="true"></span>
            <span class="practice-card__art">
              <img [src]="cardArt(card)" alt="" draggable="false" decoding="async" />
            </span>
            <span class="practice-card__name">{{ elementName(card.element) }}</span>
            <span class="practice-card__stats">
              <span class="practice-card__stat">
                <span>{{ i18n.t('practice.damage') }}</span>
                <strong>{{ card.damage }}</strong>
              </span>
              <span class="practice-card__stat">
                <span>{{ i18n.t('practice.reload') }}</span>
                <strong>{{ card.reloadMs / 1000 }} s</strong>
              </span>
            </span>
          </button>
        }
      </footer>

      @if (gameOver()) {
        <div class="practice-overlay" role="dialog" aria-modal="true">
          <div class="practice-modal">
            <p class="practice-modal__eyebrow">{{ i18n.t('volcano.title') }}</p>
            <h2 class="practice-modal__title">{{ i18n.t('volcano.gameOverTitle') }}</h2>
            <p class="practice-modal__text">{{ i18n.t('volcano.gameOverText', { kills: kills() }) }}</p>
            <div class="practice-modal__actions">
              <button type="button" class="practice-modal__button" (click)="retry()">
                {{ i18n.t('practice.retry') }}
              </button>
              <button type="button" class="practice-modal__button practice-modal__button--primary" (click)="returnToWorld()">
                {{ i18n.t('volcano.backToWorld') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (victory()) {
        <div class="practice-overlay" role="dialog" aria-modal="true">
          <div class="practice-modal">
            <p class="practice-modal__eyebrow">{{ i18n.t('story.world.fuego') }}</p>
            <h2 class="practice-modal__title">{{ i18n.t('volcano.victoryTitle') }}</h2>
            <p class="practice-modal__text">{{ i18n.t('volcano.victoryText') }}</p>
            <p class="practice-modal__text">{{ i18n.t('practice.gameOverText', { kills: kills() }) }}</p>
            <div class="practice-modal__actions">
              <button type="button" class="practice-modal__button practice-modal__button--primary" (click)="finishPhase()">
                {{ i18n.t('volcano.victoryButton') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (exitConfirm()) {
        <div class="practice-overlay" role="dialog" aria-modal="true">
          <div class="practice-modal">
            <p class="practice-modal__eyebrow">{{ i18n.t('volcano.title') }}</p>
            <h2 class="practice-modal__title">{{ i18n.t('volcano.pausedTitle') }}</h2>
            <p class="practice-modal__text">{{ i18n.t('volcano.pausedText') }}</p>
            <div class="practice-modal__actions">
              <button type="button" class="practice-modal__button" (click)="closeExitConfirm()">
                {{ i18n.t('practice.continue') }}
              </button>
              <button type="button" class="practice-modal__button practice-modal__button--danger" (click)="returnToWorld()">
                {{ i18n.t('volcano.confirmExit') }}
              </button>
            </div>
          </div>
        </div>
      }
    </main>
  `,
})
export class StoryVolcanoComponent implements AfterViewInit, OnDestroy {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  private readonly auth = inject(AuthService);
  private readonly story = inject(StoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('canvas') private canvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('fxLayer') private fxLayerRef?: ElementRef<HTMLElement>;
  @ViewChild('crosshair') private crosshairRef?: ElementRef<HTMLElement>;
  @ViewChild('page') private pageRef?: ElementRef<HTMLElement>;
  @ViewChild('minimap') private minimapRef?: ElementRef<HTMLCanvasElement>;

  protected readonly maxHp = VOLCANO_MAX_HP;
  protected readonly embers = Array.from({ length: 14 }, (_, index) => ({
    id: index,
    left: (index * 41 + 9) % 100,
    size: 3 + (index % 4),
    delay: (index * 0.53) % 3.6,
    duration: 3.8 + (index % 5) * 0.65,
  }));
  protected readonly cards = signal<PracticeCard[]>([]);
  protected readonly selected = signal<0 | 1 | 2>(1);
  protected readonly hp = signal(VOLCANO_MAX_HP);
  protected readonly kills = signal(0);
  protected readonly bossHp = signal(VOLCANO_BOSS_HP);
  protected readonly bossMaxHp = VOLCANO_BOSS_HP;
  protected readonly bossAlive = signal(true);
  protected readonly bossEngaged = signal(false);
  protected readonly doorOpen = signal(false);
  protected readonly gameOver = signal(false);
  protected readonly victory = signal(false);
  protected readonly exitConfirm = signal(false);
  protected readonly hurt = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly joystickActive = signal(false);
  protected readonly joystickKnob = signal<JoystickVector>({ x: 0, y: 0 });
  protected readonly minimapCollapsed = signal(false);

  private readonly phaseId = this.route.snapshot.paramMap.get('phaseId') ?? 'fuego';
  private readonly allowed: boolean;
  private state!: VolcanoState;
  private readonly keys = new Set<string>();
  private readonly images = new Map<string, SpriteImage>();
  private cardElements: HTMLElement[] = [];
  private frame: number | null = null;
  private lastFrame = 0;
  private cssWidth = 0;
  private cssHeight = 0;
  private canvasWidth = 0;
  private canvasHeight = 0;
  private zBuffer = new Float32Array(0);
  private paused = false;
  private leaving = false;
  private completedVictory = false;
  private bossMusicOn = false;
  private hurtTimer: ReturnType<typeof setTimeout> | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;
  private hurtFrame: number | null = null;
  private joystickPointerId: number | null = null;
  private joystickVector: JoystickVector = { x: 0, y: 0 };
  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private fireHeld = false;
  private firePointerId: number | null = null;
  private readonly explored = new Set<string>();
  private lastExploredCell = '';
  private lastExploredAngle = 999;
  private readonly renderProfile = volcanoRenderProfile(
    typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches,
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : 8,
  );
  private qualityFactor = 1;
  private frameTimeAvg = 16;
  private frameCounter = 0;
  private lastMinimapDraw = 0;
  private bossMinimapShown = false;
  private readonly textureCache = new Map<string, TextureData>();
  private pixelBuffer: {
    width: number;
    height: number;
    imageData: ImageData;
    pixels: Uint32Array;
  } | null = null;

  constructor() {
    const phase = phaseById(this.phaseId);
    this.allowed = Boolean(
      phase && phase.id === 'fuego' && this.auth.user() && this.story.isUnlocked(phase),
    );
    if (!this.allowed || !phase) {
      void this.router.navigate(['/story']);
      return;
    }

    this.loadImages();
    this.resetState();
    this.audio.transitionMusic('game-calm', { fadeOutMs: 300, fadeInMs: 700 });
  }

  ngAfterViewInit(): void {
    if (!this.allowed) return;
    this.measure();
    this.cacheCardElements();
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.exitConfirm()) this.closeExitConfirm();
      else if (!this.gameOver() && !this.victory()) this.openExitConfirm();
      return;
    }
    if (this.gameOver() || this.victory() || this.exitConfirm()) return;
    if (event.key === 'm' || event.key === 'M') {
      this.minimapCollapsed.update((value) => !value);
      return;
    }
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      event.preventDefault();
      this.selectCard(Number(event.key) - 1);
      return;
    }
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(
        event.key,
      )
    ) {
      event.preventDefault();
      this.keys.add(event.key.toLowerCase());
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    this.keys.delete(event.key.toLowerCase());
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.keys.clear();
    this.resetJoystick();
    this.lookPointerId = null;
    this.fireHeld = false;
    this.firePointerId = null;
  }

  @HostListener('window:pointerup', ['$event'])
  onWindowPointerUp(event: PointerEvent): void {
    if (this.firePointerId === null || this.firePointerId === event.pointerId) {
      this.fireHeld = false;
      this.firePointerId = null;
    }
  }

  @HostListener('window:pointercancel', ['$event'])
  onWindowPointerCancel(event: PointerEvent): void {
    this.onWindowPointerUp(event);
  }

  @HostListener('window:mouseup')
  onWindowMouseUp(): void {
    this.fireHeld = false;
    this.firePointerId = null;
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    const canvas = this.canvasRef?.nativeElement;
    if (canvas && document.pointerLockElement === canvas) {
      rotateVolcanoPlayer(this.state, event.movementX * LOOK_SENSITIVITY_MOUSE);
    }
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (typeof document === 'undefined') return;
    this.paused = document.hidden;
    this.lastFrame = performance.now();
  }

  protected cardArt(card: PracticeCard): string {
    return cardArtFor(card.element);
  }

  protected cardColor(card: PracticeCard): string {
    return themeFor(card.element).color;
  }

  protected elementName(element: Element): string {
    return this.i18n.t(`element.${element}` as TranslationKey);
  }

  protected cardAria(card: PracticeCard, index: number): string {
    return this.i18n.t('practice.cardAria', {
      index: index + 1,
      element: this.elementName(card.element),
      damage: card.damage,
      reload: card.reloadMs / 1000,
    });
  }

  protected selectCard(index: number, event?: Event): void {
    event?.stopPropagation();
    if (this.gameOver() || this.victory() || this.exitConfirm()) return;
    if (selectVolcanoCard(this.state, index)) {
      this.selected.set(this.state.selected);
      this.audio.playSfx('card-select');
    }
  }

  protected toggleMinimap(): void {
    this.minimapCollapsed.update((value) => !value);
  }

  protected openExitConfirm(): void {
    this.exitConfirm.set(true);
    this.keys.clear();
    this.resetJoystick();
    this.fireHeld = false;
    this.firePointerId = null;
    this.releasePointerLock();
  }

  protected closeExitConfirm(): void {
    this.exitConfirm.set(false);
    this.lastFrame = performance.now();
  }

  protected retry(): void {
    this.releasePointerLock();
    this.resetState();
    this.cacheCardElements();
    this.measure();
    this.lastFrame = performance.now();
  }

  protected returnToWorld(): void {
    this.leaving = true;
    this.stopLoop();
    this.releasePointerLock();
    this.audio.transitionMusic('menu', { fadeOutMs: 300, fadeInMs: 500 });
    void this.router.navigate(['/story', this.phaseId], {
      queryParams: { from: 'volcano' },
    });
  }

  protected finishPhase(): void {
    this.leaving = true;
    this.stopLoop();
    this.releasePointerLock();
    this.audio.transitionMusic('menu', { fadeOutMs: 300, fadeInMs: 500 });
    void this.router.navigate(['/story']);
  }

  protected onCanvasPointerDown(event: PointerEvent): void {
    if (this.gameOver() || this.victory() || this.exitConfirm()) return;
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    if (event.pointerType === 'mouse') {
      if (document.pointerLockElement !== canvas && typeof canvas.requestPointerLock === 'function') {
        canvas.requestPointerLock();
      }
      this.lookPointerId = event.pointerId;
      this.lookLastX = event.clientX;
      if (event.button === 0) {
        this.fireHeld = true;
        this.firePointerId = event.pointerId;
      }
      return;
    }
    this.lookPointerId = event.pointerId;
    this.lookLastX = event.clientX;
    this.fireHeld = true;
    this.firePointerId = event.pointerId;
    canvas.setPointerCapture?.(event.pointerId);
  }

  protected onCanvasPointerMove(event: PointerEvent): void {
    if (this.lookPointerId !== event.pointerId) return;
    if (event.pointerType === 'mouse' && document.pointerLockElement === this.canvasRef?.nativeElement) {
      return;
    }
    if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) return;
    const dx = event.clientX - this.lookLastX;
    this.lookLastX = event.clientX;
    rotateVolcanoPlayer(
      this.state,
      dx * (event.pointerType === 'touch' ? LOOK_SENSITIVITY_TOUCH : LOOK_SENSITIVITY_MOUSE),
    );
  }

  protected onCanvasPointerUp(event: PointerEvent): void {
    if (this.lookPointerId !== event.pointerId) return;
    this.lookPointerId = null;
    const canvas = this.canvasRef?.nativeElement;
    if (canvas?.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }

  protected onJoystickDown(event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.gameOver() || this.victory() || this.exitConfirm()) return;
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
    if (this.joystickPointerId !== event.pointerId) return;
    this.resetJoystick();
  }

  private updateJoystick(event: PointerEvent): void {
    const element = event.currentTarget as HTMLElement;
    const rect = element.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.32);
    let dx = (event.clientX - cx) / radius;
    let dy = (event.clientY - cy) / radius;
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    this.joystickVector = { x: dx, y: dy };
    this.joystickKnob.set({ x: dx * radius, y: dy * radius });
  }

  private resetJoystick(): void {
    this.joystickPointerId = null;
    this.joystickVector = { x: 0, y: 0 };
    this.joystickKnob.set({ x: 0, y: 0 });
    this.joystickActive.set(false);
  }

  private resetState(): void {
    this.state = createVolcanoState();
    this.cards.set(this.state.cards.map((card) => ({ ...card })));
    this.selected.set(1);
    this.hp.set(VOLCANO_MAX_HP);
    this.kills.set(0);
    this.bossHp.set(VOLCANO_BOSS_HP);
    this.bossAlive.set(true);
    this.bossEngaged.set(false);
    this.doorOpen.set(false);
    this.gameOver.set(false);
    this.victory.set(false);
    this.exitConfirm.set(false);
    this.hurt.set(false);
    this.notice.set(null);
    this.completedVictory = false;
    this.bossMusicOn = false;
    this.explored.clear();
    this.lastExploredCell = '';
    this.lastExploredAngle = 999;
    this.lastMinimapDraw = 0;
    this.bossMinimapShown = false;
    this.qualityFactor = 1;
    this.frameTimeAvg = 16;
    this.frameCounter = 0;
    this.keys.clear();
    this.resetJoystick();
    this.lookPointerId = null;
    this.fireHeld = false;
    this.firePointerId = null;
    this.fxLayerRef?.nativeElement.replaceChildren();
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    this.hurtTimer = null;
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = null;
    if (this.hurtFrame !== null) cancelAnimationFrame(this.hurtFrame);
    this.hurtFrame = null;
  }

  private loadImages(): void {
    const urls = [
      PRACTICE_ENEMY_SPRITES.brute,
      PRACTICE_ENEMY_SPRITES.hound,
      VOLCANO_SPRITES.boss,
      VOLCANO_SPRITES.door,
      VOLCANO_SPRITES.wallTexture,
      VOLCANO_SPRITES.floorTexture,
    ];
    for (const url of urls) {
      const image = new Image();
      const entry: SpriteImage = { image, ready: false };
      image.onload = () => {
        entry.ready = true;
      };
      image.src = url;
      this.images.set(url, entry);
    }
  }

  private cacheCardElements(): void {
    const host = this.pageRef?.nativeElement;
    if (!host) return;
    this.cardElements = Array.from(host.querySelectorAll<HTMLElement>('.practice-card'));
    this.renderCardCooldowns();
  }

  private measure(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
  }

  private tick = (now: number): void => {
    if (this.frame === null) return;
    this.frame = requestAnimationFrame(this.tick);
    const rawDt = now - this.lastFrame;
    const interval = 1000 / this.renderProfile.targetFps;
    if (rawDt < interval - 2) return;
    this.lastFrame = now;
    const dt = Math.max(0, Math.min(100, rawDt));

    if (this.cssWidth <= 0 || this.cssHeight <= 0) this.measure();
    if (this.cssWidth <= 0) return;

    if (this.paused) {
      return;
    }

    this.frameTimeAvg = this.frameTimeAvg * 0.9 + rawDt * 0.1;
    this.frameCounter += 1;
    if (this.frameCounter % 50 === 0) {
      if (this.frameTimeAvg > 34 && this.qualityFactor > 0.65) {
        this.qualityFactor = Math.max(0.65, this.qualityFactor - 0.15);
      } else if (this.frameTimeAvg < 20 && this.qualityFactor < 1) {
        this.qualityFactor = Math.min(1, this.qualityFactor + 0.1);
      }
    }

    if (!this.gameOver() && !this.victory() && !this.exitConfirm()) {
      this.updateMovement(dt);
      const events = advanceVolcano(this.state, dt);
      this.handleEvents(events);
      this.syncSignals();
      if (this.fireHeld && !this.gameOver() && !this.victory()) {
        const shot = fireVolcanoCard(this.state, {
          width: this.cssWidth,
          height: this.cssHeight,
        });
        if (shot) {
          this.fireFeedback(shot);
          this.syncSignals();
        }
      }
    }

    this.renderScene();
    this.renderCardCooldowns();
    this.renderMinimap(now);
  };

  private updateMovement(dtMs: number): void {
    const keys = this.keys;
    const turn = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
    if (turn !== 0) rotateVolcanoPlayer(this.state, turn * 2.2 * (dtMs / 1000));

    const forward =
      (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
      (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
      this.joystickVector.y;
    const strafe =
      (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + this.joystickVector.x;
    if (Math.abs(forward) > 0.01 || Math.abs(strafe) > 0.01) {
      moveVolcanoPlayer(this.state, forward, strafe, dtMs);
    }
  }

  private syncSignals(): void {
    if (this.hp() !== this.state.hp) this.hp.set(this.state.hp);
    if (this.kills() !== this.state.kills) this.kills.set(this.state.kills);
    if (this.bossHp() !== this.state.boss.hp) this.bossHp.set(this.state.boss.hp);
    if (this.bossAlive() !== this.state.boss.alive) this.bossAlive.set(this.state.boss.alive);
    if (this.bossEngaged() !== this.state.boss.engaged) this.bossEngaged.set(this.state.boss.engaged);
    if (this.doorOpen() !== this.state.doorOpen) this.doorOpen.set(this.state.doorOpen);
    const shouldStress = this.state.boss.engaged && this.state.boss.alive && !this.state.victory;
    if (shouldStress !== this.bossMusicOn) {
      this.bossMusicOn = shouldStress;
      if (shouldStress) this.audio.transitionMusic('game-stress', { fadeOutMs: 500, fadeInMs: 900 });
      else this.audio.transitionMusic('game-calm', { fadeOutMs: 500, fadeInMs: 700 });
    }
  }

  private handleEvents(events: readonly VolcanoEvent[]): void {
    for (const event of events) {
      if (event.type === 'playerHit') {
        this.hp.set(event.hp);
        this.triggerHurt();
      } else if (event.type === 'bossShot') {
        this.audio.playAttack('fuego');
      } else if (event.type === 'bossDefeated') {
        this.audio.playSfx('elimination');
        this.showNotice(this.i18n.t('volcano.doorOpen'));
      } else if (event.type === 'gameOver') {
        this.gameOver.set(true);
        this.releasePointerLock();
        this.audio.playSfx('defeat');
      } else if (event.type === 'victory') {
        this.victory.set(true);
        this.releasePointerLock();
        this.audio.playSfx('victory');
        this.completeFirePhase();
      }
    }
  }

  private fireFeedback(shot: VolcanoFireResult): void {
    this.spawnShot(shot.card);
    this.recoilSelectedCard();
    this.audio.playAttack(shot.card.element);
    if (shot.hit) {
      const theme = themeFor(shot.card.element);
      this.spawnBurst(this.cssWidth / 2, this.cssHeight / 2, theme.color);
      this.spawnDamageNumber(
        `-${shot.damage}`,
        this.cssWidth / 2,
        this.cssHeight * 0.5 - 26,
        theme.color,
      );
      this.audio.playSfx('hit');
    }
    if (shot.bossDefeated) {
      this.showNotice(this.i18n.t('volcano.doorOpen'));
    }
  }

  private spawnShot(card: PracticeCard): void {
    const fxLayer = this.fxLayerRef?.nativeElement;
    const page = this.pageRef?.nativeElement;
    if (!fxLayer || !page) return;
    const pageRect = page.getBoundingClientRect();
    const cardElement = this.cardElements[this.selected()];
    let originX = this.cssWidth / 2;
    let originY = this.cssHeight;
    if (cardElement) {
      const rect = cardElement.getBoundingClientRect();
      originX = rect.left + rect.width / 2 - pageRect.left;
      originY = rect.top + rect.height * 0.24 - pageRect.top;
    }
    spawnShotFx(
      fxLayer,
      { x: originX, y: originY },
      { x: this.cssWidth / 2, y: this.cssHeight * 0.5 },
      card.element,
    );
  }

  private recoilSelectedCard(): void {
    const cardElement = this.cardElements[this.selected()];
    if (!cardElement || typeof cardElement.animate !== 'function') return;
    cardElement.animate(
      [
        { transform: 'translateY(0) rotate(0deg)' },
        { transform: 'translateY(18px) rotate(-1.5deg) scale(0.98)' },
        { transform: 'translateY(0) rotate(0deg)' },
      ],
      { duration: 140, easing: 'ease-out' },
    );
  }

  private spawnBurst(x: number, y: number, color: string): void {
    const fxLayer = this.fxLayerRef?.nativeElement;
    if (!fxLayer) return;
    const burst = document.createElement('span');
    burst.className = 'practice-burst';
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    burst.style.setProperty('--burst-color', color);
    for (let index = 0; index < 10; index += 1) {
      const ember = document.createElement('i');
      ember.style.setProperty('--ember-index', String(index));
      ember.style.setProperty('--ember-distance', `${42 + (index % 3) * 18}px`);
      burst.appendChild(ember);
    }
    fxLayer.appendChild(burst);
    window.setTimeout(() => burst.remove(), 640);
  }

  private spawnDamageNumber(text: string, x: number, y: number, color: string): void {
    const fxLayer = this.fxLayerRef?.nativeElement;
    if (!fxLayer) return;
    const label = document.createElement('span');
    label.className = 'shot-damage';
    label.textContent = text;
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    label.style.setProperty('--shot-color', color);
    fxLayer.appendChild(label);
    window.setTimeout(() => label.remove(), 760);
  }

  private triggerHurt(): void {
    this.hurt.set(false);
    if (this.hurtFrame !== null) cancelAnimationFrame(this.hurtFrame);
    this.hurtFrame = requestAnimationFrame(() => {
      this.hurtFrame = null;
      this.hurt.set(true);
    });
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    this.hurtTimer = setTimeout(() => {
      this.hurt.set(false);
      this.hurtTimer = null;
    }, 480);
    this.audio.playSfx('hit-heavy');
  }

  private showNotice(message: string): void {
    this.notice.set(message);
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      this.notice.set(null);
      this.noticeTimer = null;
    }, 3600);
  }

  private renderCardCooldowns(): void {
    for (let index = 0; index < this.cardElements.length; index += 1) {
      const element = this.cardElements[index];
      const card = this.state.cards[index];
      if (!element || !card) continue;
      const ratio = card.reloadMs > 0 ? Math.max(0, Math.min(1, card.cooldownMs / card.reloadMs)) : 0;
      element.style.setProperty('--cooldown', ratio.toFixed(3));
      element.classList.toggle('practice-card--cooling', ratio > 0);
    }
  }

  private renderMinimap(now = 0): void {
    if (this.minimapCollapsed()) return;
    const canvas = this.minimapRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const state = this.state;
    const grid = state.grid;
    const cellKey = `${Math.floor(state.x)},${Math.floor(state.y)}`;
    const cellChanged = cellKey !== this.lastExploredCell;
    const angleChanged = Math.abs(normalizeAngle(state.angle - this.lastExploredAngle)) > 0.12;
    const bossChanged = state.boss.alive && state.boss.engaged && !this.bossMinimapShown;
    if (!cellChanged && !angleChanged && !bossChanged && now - this.lastMinimapDraw < 260) return;
    this.lastMinimapDraw = now;
    const size = canvas.width;
    const cell = size / grid.width;
    if (cellChanged || angleChanged) {
      this.lastExploredCell = cellKey;
      this.lastExploredAngle = state.angle;
      this.updateExploration();
    }
    if (state.boss.alive && state.boss.engaged) this.bossMinimapShown = true;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#07050c';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < grid.height; y += 1) {
      for (let x = 0; x < grid.width; x += 1) {
        if (!this.explored.has(`${x},${y}`)) continue;
        const value = grid.cells[y]![x]!;
        ctx.fillStyle = value === 0 ? '#3f221a' : value === 2 ? '#f97316' : '#8a5a42';
        ctx.fillRect(x * cell, y * cell, cell + 0.4, cell + 0.4);
        if (value === 1) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.fillRect(x * cell + cell * 0.65, y * cell + cell * 0.65, cell * 0.35, cell * 0.35);
        }
      }
    }

    const doorKey = `${grid.door.x},${grid.door.y}`;
    if (this.explored.has(doorKey) || state.boss.engaged) {
      ctx.fillStyle = state.doorOpen ? '#fbbf24' : '#ef4444';
      ctx.beginPath();
      ctx.arc((grid.door.x + 0.5) * cell, (grid.door.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    const altarKey = `${grid.altar.x},${grid.altar.y}`;
    if (state.doorOpen || this.explored.has(altarKey)) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc((grid.altar.x + 0.5) * cell, (grid.altar.y + 0.5) * cell, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    const bossKey = `${Math.floor(state.grid.bossSpawn.x)},${Math.floor(state.grid.bossSpawn.y)}`;
    if (state.boss.alive && (state.boss.engaged || this.explored.has(bossKey))) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(state.boss.x * cell, state.boss.y * cell, cell * 0.46, 0, Math.PI * 2);
      ctx.fill();
    }

    const px = state.x * cell;
    const py = state.y * cell;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(state.angle + Math.PI / 2);
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#083344';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -cell * 0.95);
    ctx.lineTo(cell * 0.65, cell * 0.7);
    ctx.lineTo(0, cell * 0.34);
    ctx.lineTo(-cell * 0.65, cell * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  }

  private updateExploration(): void {
    const state = this.state;
    const grid = state.grid;
    const cx = Math.floor(state.x);
    const cy = Math.floor(state.y);
    for (let y = cy - 2; y <= cy + 2; y += 1) {
      for (let x = cx - 2; x <= cx + 2; x += 1) {
        if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) continue;
        if (Math.hypot(x + 0.5 - state.x, y + 0.5 - state.y) <= 2.45) {
          this.explored.add(`${x},${y}`);
        }
      }
    }
    const wall = castRay(grid, state.x, state.y, state.angle, 6);
    const maxDist = Math.min(6, wall.distance);
    for (let dist = 0.6; dist < maxDist; dist += 0.55) {
      const x = Math.floor(state.x + Math.cos(state.angle) * dist);
      const y = Math.floor(state.y + Math.sin(state.angle) * dist);
      this.explored.add(`${x},${y}`);
    }
    if (wall.hit && wall.distance <= 6) {
      this.explored.add(`${wall.cellX},${wall.cellY}`);
    }
  }

  private textureFor(url: string): TextureData | null {
    const cached = this.textureCache.get(url);
    if (cached) return cached;
    const entry = this.images.get(url);
    if (!entry?.ready) return null;
    const size = 256;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const context = offscreen.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(entry.image, 0, 0, size, size);
    const raw = context.getImageData(0, 0, size, size).data;
    const data = new Uint32Array(raw.buffer.slice(0));
    const texture: TextureData = { size, data };
    this.textureCache.set(url, texture);
    return texture;
  }

  /**
   * Raycaster por buffer de píxeles: calcula suelo, techo y paredes en un
   * ImageData de baja resolución y lo sube de una sola vez. Los sprites se
   * pintan encima con drawImage usando la misma proyección que la mira.
   */
  private renderScene(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) this.cssWidth = rect.width;
    if (rect.height > 0) this.cssHeight = rect.height;
    const profile = this.renderProfile;
    const baseWidth = Math.min(
      profile.maxInternalWidth,
      Math.max(200, Math.round(this.cssWidth * (profile.targetFps < 60 ? 0.95 : 1))),
    );
    let targetW = Math.max(140, Math.round(baseWidth * this.qualityFactor));
    let targetH = Math.max(90, Math.round(targetW * (this.cssHeight / Math.max(1, this.cssWidth))));
    const desiredPixels = targetW * targetH;
    if (desiredPixels > profile.maxPixels) {
      const scale = Math.sqrt(profile.maxPixels / desiredPixels);
      targetW = Math.max(120, Math.floor(targetW * scale));
      targetH = Math.max(80, Math.floor(targetH * scale));
    }
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    this.canvasWidth = targetW;
    this.canvasHeight = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = targetW;
    const h = targetH;

    if (!this.pixelBuffer || this.pixelBuffer.width !== w || this.pixelBuffer.height !== h) {
      const imageData = ctx.createImageData(w, h);
      this.pixelBuffer = {
        width: w,
        height: h,
        imageData,
        pixels: new Uint32Array(imageData.data.buffer),
      };
    }
    const buffer = this.pixelBuffer.pixels;
    const state = this.state;
    const viewport = { width: w, height: h };
    const fov = volcanoFovForViewport(viewport);
    const verticalScale = volcanoVerticalScale(viewport);
    const planeDistance = w / 2 / Math.tan(fov / 2);
    const horizon = h * 0.5;
    const dirX = Math.cos(state.angle);
    const dirY = Math.sin(state.angle);
    const planeLength = Math.tan(fov / 2);
    const planeX = -dirY * planeLength;
    const planeY = dirX * planeLength;

    const wallTexture = this.textureFor(VOLCANO_SPRITES.wallTexture);
    const floorTexture = this.textureFor(VOLCANO_SPRITES.floorTexture);
    const wallSize = wallTexture?.size ?? 0;
    const wallMask = wallSize - 1;
    const wallPixels = wallTexture?.data;
    const floorSize = floorTexture?.size ?? 0;
    const floorMask = floorSize - 1;
    const floorPixels = floorTexture?.data;

    // Suelo y techo por filas (floor casting).
    const rayDirLeftX = dirX - planeX;
    const rayDirLeftY = dirY - planeY;
    const rayDirRightX = dirX + planeX;
    const rayDirRightY = dirY + planeY;
    for (let y = 0; y < h; y += 1) {
      const rowOffset = y * w;
      if (y === horizon) {
        buffer.fill(0xff080c12, rowOffset, rowOffset + w);
        continue;
      }
      const isFloor = y > horizon;
      const delta = isFloor ? y - horizon : horizon - y;
      const rowDistance = (planeDistance * verticalScale) / (2 * Math.max(0.5, delta));
      const shade = Math.max(0.18, Math.min(1.15, 1.28 - rowDistance / 15));
      const stepX = (rowDistance * (rayDirRightX - rayDirLeftX)) / w;
      const stepY = (rowDistance * (rayDirRightY - rayDirLeftY)) / w;
      let worldX = state.x + rowDistance * rayDirLeftX;
      let worldY = state.y + rowDistance * rayDirLeftY;

      if (isFloor) {
        const redShade = shade * 1.24;
        const greenShade = shade * 1.02;
        const blueShade = shade * 0.84;
        if (floorPixels) {
          for (let x = 0; x < w; x += 1) {
            const tx = (Math.floor(worldX * floorSize) & floorMask);
            const ty = (Math.floor(worldY * floorSize) & floorMask);
            const color = floorPixels[ty * floorSize + tx]!;
            const red = Math.min(255, ((color & 255) * redShade) | 0);
            const green = Math.min(255, (((color >>> 8) & 255) * greenShade) | 0);
            const blue = Math.min(255, (((color >>> 16) & 255) * blueShade) | 0);
            buffer[rowOffset + x] = 0xff000000 | (blue << 16) | (green << 8) | red;
            worldX += stepX;
            worldY += stepY;
          }
        } else {
          const red = Math.min(255, (112 * shade) | 0);
          const green = Math.min(255, (58 * shade) | 0);
          const blue = Math.min(255, (42 * shade) | 0);
          buffer.fill(0xff000000 | (blue << 16) | (green << 8) | red, rowOffset, rowOffset + w);
        }
      } else {
        const redShade = shade * 0.58;
        const greenShade = shade * 0.5;
        const blueShade = shade * 0.64;
        if (wallPixels) {
          for (let x = 0; x < w; x += 1) {
            const tx = (Math.floor(worldX * wallSize) & wallMask);
            const ty = (Math.floor(worldY * wallSize) & wallMask);
            const color = wallPixels[ty * wallSize + tx]!;
            const red = Math.min(255, ((color & 255) * redShade) | 0);
            const green = Math.min(255, (((color >>> 8) & 255) * greenShade) | 0);
            const blue = Math.min(255, (((color >>> 16) & 255) * blueShade) | 0);
            buffer[rowOffset + x] = 0xff000000 | (blue << 16) | (green << 8) | red;
            worldX += stepX;
            worldY += stepY;
          }
        } else {
          const red = Math.min(255, (42 * shade) | 0);
          const green = Math.min(255, (24 * shade) | 0);
          const blue = Math.min(255, (30 * shade) | 0);
          buffer.fill(0xff000000 | (blue << 16) | (green << 8) | red, rowOffset, rowOffset + w);
        }
      }
    }

    // Paredes por columna con DDA y z-buffer.
    if (this.zBuffer.length !== w) this.zBuffer = new Float32Array(w);
    const zbuffer = this.zBuffer;
    const grid = state.grid;
    for (let x = 0; x < w; x += 1) {
      const cameraX = (2 * (x + 0.5)) / w - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;
      let mapX = Math.floor(state.x);
      let mapY = Math.floor(state.y);
      const deltaX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);
      const stepX = rayDirX < 0 ? -1 : 1;
      const stepY = rayDirY < 0 ? -1 : 1;
      let sideDistX = rayDirX < 0 ? (state.x - mapX) * deltaX : (mapX + 1 - state.x) * deltaX;
      let sideDistY = rayDirY < 0 ? (state.y - mapY) * deltaY : (mapY + 1 - state.y) * deltaY;
      let side: 0 | 1 = 0;
      let value = 1;
      for (let guard = 0; guard < 120; guard += 1) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaY;
          mapY += stepY;
          side = 1;
        }
        const cell = grid.cells[mapY]?.[mapX] ?? 1;
        if (cell !== 0) {
          value = cell;
          break;
        }
      }
      const perpDistance = Math.max(
        0.02,
        side === 0 ? sideDistX - deltaX : sideDistY - deltaY,
      );
      zbuffer[x] = perpDistance;
      const lineHeight = (planeDistance * verticalScale) / perpDistance;
      const top = horizon - lineHeight / 2;
      const bottom = horizon + lineHeight / 2;
      const yStart = Math.max(0, Math.ceil(top));
      const yEnd = Math.min(h - 1, Math.floor(bottom));
      let wallX = side === 0 ? state.y + perpDistance * rayDirY : state.x + perpDistance * rayDirX;
      wallX -= Math.floor(wallX);
      let texX = Math.floor(wallX * wallSize) & wallMask;
      if ((side === 0 && rayDirX > 0) || (side === 1 && rayDirY < 0)) {
        texX = wallMask - texX;
      }
      const baseShade =
        Math.max(0.16, Math.min(1.08, 1.28 - perpDistance / 16)) * (side === 1 ? 0.74 : 1);
      const doorBoost = value === 2 ? 1 : 0;
      const texStep = lineHeight > 0 ? wallSize / lineHeight : 0;
      let texPos = (yStart - top) * texStep;
      const wallRedShade = baseShade;
      const wallGreenShade = baseShade * (side === 1 ? 0.92 : 1);
      const wallBlueShade = baseShade * (side === 1 ? 0.98 : 1);
      for (let y = yStart; y <= yEnd; y += 1) {
        let red: number;
        let green: number;
        let blue: number;
        if (wallPixels) {
          const texY = Math.floor(texPos) & wallMask;
          texPos += texStep;
          const color = wallPixels[texY * wallSize + texX]!;
          red = Math.min(255, ((color & 255) * wallRedShade) | 0);
          green = Math.min(255, (((color >>> 8) & 255) * wallGreenShade) | 0);
          blue = Math.min(255, (((color >>> 16) & 255) * wallBlueShade) | 0);
        } else {
          red = Math.min(255, (96 * baseShade) | 0);
          green = Math.min(255, (62 * baseShade) | 0);
          blue = Math.min(255, (54 * baseShade) | 0);
          texPos += texStep;
        }
        if (doorBoost) {
          red = Math.min(255, red + 48);
          green = Math.min(255, green + 20);
        }
        buffer[y * w + x] = 0xff000000 | (blue << 16) | (green << 8) | red;
      }
      // Base luminosa de la pared para marcar el borde del pasillo.
      const rimY = Math.min(h - 1, Math.max(0, Math.floor(bottom) - 1));
      if (rimY > yStart && perpDistance < 10) {
        buffer[rimY * w + x] = 0xff2c54aa;
      }
    }

    ctx.putImageData(this.pixelBuffer.imageData, 0, 0);

    const sprites = this.collectSprites();
    for (const sprite of sprites.sort((a, b) => {
      const da = (a.x - state.x) ** 2 + (a.y - state.y) ** 2;
      const db = (b.x - state.x) ** 2 + (b.y - state.y) ** 2;
      return db - da;
    })) {
      const aspect = sprite.image
        ? sprite.image.naturalWidth / Math.max(1, sprite.image.naturalHeight)
        : 0.8;
      const projection = projectVolcanoSprite(
        state.x,
        state.y,
        state.angle,
        sprite.x,
        sprite.y,
        sprite.heightUnits,
        aspect,
        viewport,
      );
      if (!projection.visible) continue;
      const dist = projection.distance;
      const screenX = projection.screenX;
      const spriteW = projection.halfWidth * 2;
      const spriteH = projection.bottom - projection.top;
      const top = projection.top;
      const bottom = projection.bottom;
      const left = screenX - projection.halfWidth;
      const centerCol = Math.max(0, Math.min(w - 1, Math.round(screenX)));
      const leftCol = Math.max(0, Math.min(w - 1, Math.round(left)));
      const rightCol = Math.max(0, Math.min(w - 1, Math.round(left + spriteW)));
      if (
        zbuffer[centerCol]! < dist - 0.08 &&
        zbuffer[leftCol]! < dist - 0.08 &&
        zbuffer[rightCol]! < dist - 0.08
      ) {
        continue;
      }
      const fade = Math.max(0.35, Math.min(1, 1.35 - dist / 22));
      if (sprite.shadow) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
        ctx.beginPath();
        ctx.ellipse(
          screenX,
          bottom - spriteH * 0.01,
          spriteW * 0.32,
          Math.max(2, spriteW * 0.065),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }
      if (sprite.flash) {
        const flashY = top + spriteH * 0.45;
        const flash = ctx.createRadialGradient(
          screenX,
          flashY,
          0,
          screenX,
          flashY,
          Math.max(spriteW, spriteH) * 0.7,
        );
        flash.addColorStop(0, 'rgba(255, 244, 214, 0.7)');
        flash.addColorStop(0.45, 'rgba(251, 146, 60, 0.35)');
        flash.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = (sprite.alpha ?? 1) * fade;
      if (sprite.image) {
        ctx.drawImage(sprite.image, left, top, spriteW, spriteH);
      } else {
        const cy = top + spriteH / 2;
        const radius = Math.max(2, spriteH * 0.3);
        const glow = ctx.createRadialGradient(screenX, cy, 0, screenX, cy, radius * 2.4);
        glow.addColorStop(0, sprite.glow ?? '#fff7cc');
        glow.addColorStop(0.35, sprite.color ?? '#fb923c');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(screenX, cy, radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff7cc';
        ctx.beginPath();
        ctx.arc(screenX, cy, radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const projectile of state.projectiles) {
      const projection = projectVolcanoSprite(
        state.x,
        state.y,
        state.angle,
        projectile.x,
        projectile.y,
        0.28,
        1,
        viewport,
      );
      if (!projection.visible) continue;
      const col = Math.max(0, Math.min(w - 1, Math.round(projection.screenX)));
      if (zbuffer[col]! < projection.distance - 0.05) continue;
      const radius = Math.max(2, projection.halfWidth * 1.4);
      const cy = projection.bottom - projection.halfWidth * 1.4;
      const glow = ctx.createRadialGradient(projection.screenX, cy, 0, projection.screenX, cy, radius * 2.6);
      glow.addColorStop(0, '#fff7cc');
      glow.addColorStop(0.3, '#fb923c');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(projection.screenX, cy, radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private collectSprites(): DrawSprite[] {
    const state = this.state;
    const sprites: DrawSprite[] = [];
    for (const enemy of state.enemies) {
      const entry = this.images.get(PRACTICE_ENEMY_SPRITES[enemy.kind]);
      if (entry?.ready) {
        sprites.push({
          x: enemy.x,
          y: enemy.y,
          heightUnits: enemy.kind === 'brute' ? 1.15 : 0.9,
          image: entry.image,
          shadow: true,
        });
      }
    }
    if (state.boss.alive) {
      const entry = this.images.get(VOLCANO_SPRITES.boss);
      if (entry?.ready) {
        sprites.push({
          x: state.boss.x,
          y: state.boss.y,
          heightUnits: 2.35,
          image: entry.image,
          shadow: true,
          flash: state.boss.hitFlashMs > 0,
        });
      }
    }
    if (!state.doorOpen) {
      const entry = this.images.get(VOLCANO_SPRITES.door);
      if (entry?.ready) {
        sprites.push({
          x: state.grid.door.x + 0.5,
          y: state.grid.door.y + 0.55,
          heightUnits: 2.15,
          image: entry.image,
        });
      }
    }
    if (state.doorOpen) {
      sprites.push({
        x: state.grid.altar.x + 0.5,
        y: state.grid.altar.y + 0.5,
        heightUnits: 1.1,
        color: '#fbbf24',
        glow: '#fff7cc',
        alpha: 0.95,
      });
    }
    return sprites;
  }

  private completeFirePhase(): void {
    if (this.completedVictory) return;
    this.completedVictory = true;
    this.story.completePhase('fuego');
    void this.story.saveRemote();
  }

  private releasePointerLock(): void {
    if (document.pointerLockElement === this.canvasRef?.nativeElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  private stopLoop(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private cleanup(): void {
    this.stopLoop();
    this.releasePointerLock();
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    this.hurtTimer = null;
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = null;
    if (this.hurtFrame !== null) cancelAnimationFrame(this.hurtFrame);
    this.hurtFrame = null;
    if (!this.leaving) {
      const track = this.audio.musicTrack();
      if (track === 'game-calm' || track === 'game-stress') {
        this.audio.playMusic('menu', { fadeInMs: 300 });
      }
    }
  }
}

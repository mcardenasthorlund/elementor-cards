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
import { AssetPreloadService } from '../../core/asset-preload.service';
import { AudioService } from '../../core/audio.service';
import { AuthService } from '../../core/auth.service';
import { cardArtFor } from '../../core/card-art';
import { themeFor } from '../../core/element-theme';
import { I18nService } from '../../core/i18n/i18n.service';
import type { TranslationKey } from '../../core/i18n/locales';
import { phaseById } from './story-phases';
import {
  PRACTICE_ENEMY_SPRITES,
  PRACTICE_MAX_HP,
  advancePractice,
  createPracticeState,
  enemyNormalizedX,
  enemyNormalizedY,
  enemyScreenBox,
  findEnemyAt,
  fireSelectedCard,
  selectPracticeCard,
  type PracticeCard,
  type PracticeEnemy,
  type PracticeEvent,
  type PracticeState,
} from './story-practice.model';
import { spawnShotFx } from './story-shot-fx';
import { StoryService } from './story.service';

const TOUCH_AIM_OFFSET = 58;

@Component({
  selector: 'app-story-practice',
  standalone: true,
  template: `
    <main
      #page
      class="practice-page"
      [class.practice-page--hurt]="hurt()"
      [class.practice-page--over]="gameOver()"
    >
      <div class="practice-backdrop" aria-hidden="true">
        <img class="practice-backdrop__image" src="assets/story/fuego/practice/camp-background.webp" alt="" />
        <div class="practice-backdrop__glow"></div>
        <div class="practice-backdrop__fog"></div>
        <div class="practice-embers">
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
      </div>

      <section
        #arena
        class="practice-arena"
        (pointermove)="onArenaPointerMove($event)"
        (pointerdown)="onArenaPointerDown($event)"
        (pointerup)="onArenaPointerUp($event)"
        (pointercancel)="onArenaPointerUp($event)"
        (contextmenu)="$event.preventDefault()"
      >
        <header class="practice-hud">
          <div class="practice-hud__brand">
            <p class="practice-hud__eyebrow">{{ i18n.t('story.world.fuego') }}</p>
            <h1 class="practice-hud__title">{{ i18n.t('practice.title') }}</h1>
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

        <div #enemyLayer class="practice-enemies" aria-hidden="true"></div>
        <div #fxLayer class="practice-fx" aria-hidden="true"></div>

        <div #crosshair class="practice-crosshair" aria-hidden="true">
          <span class="practice-crosshair__ring"></span>
          <span class="practice-crosshair__dot"></span>
          <span class="practice-crosshair__tick practice-crosshair__tick--top"></span>
          <span class="practice-crosshair__tick practice-crosshair__tick--bottom"></span>
          <span class="practice-crosshair__tick practice-crosshair__tick--left"></span>
          <span class="practice-crosshair__tick practice-crosshair__tick--right"></span>
        </div>

        <p class="practice-hint">{{ i18n.t('practice.hint') }}</p>
      </section>

      <button
        type="button"
        class="practice-fire-button"
        [attr.aria-label]="i18n.t('practice.fire')"
        (pointerdown)="onFireButtonDown($event)"
        (pointerup)="onFireButtonUp($event)"
        (pointercancel)="onFireButtonUp($event)"
        (contextmenu)="$event.preventDefault()"
      >
        <span class="practice-fire-button__icon" aria-hidden="true"></span>
        <span>{{ i18n.t('practice.fire') }}</span>
      </button>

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
            <p class="practice-modal__eyebrow">{{ i18n.t('practice.title') }}</p>
            <h2 class="practice-modal__title">{{ i18n.t('practice.gameOverTitle') }}</h2>
            <p class="practice-modal__text">{{ i18n.t('practice.gameOverText', { kills: kills() }) }}</p>
            <div class="practice-modal__actions">
              <button type="button" class="practice-modal__button" (click)="retry()">
                {{ i18n.t('practice.retry') }}
              </button>
              <button type="button" class="practice-modal__button practice-modal__button--primary" (click)="returnToCamp()">
                {{ i18n.t('practice.backToCamp') }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (exitConfirm()) {
        <div class="practice-overlay" role="dialog" aria-modal="true">
          <div class="practice-modal">
            <p class="practice-modal__eyebrow">{{ i18n.t('practice.title') }}</p>
            <h2 class="practice-modal__title">{{ i18n.t('practice.pausedTitle') }}</h2>
            <p class="practice-modal__text">{{ i18n.t('practice.pausedText') }}</p>
            <div class="practice-modal__actions">
              <button type="button" class="practice-modal__button" (click)="closeExitConfirm()">
                {{ i18n.t('practice.continue') }}
              </button>
              <button type="button" class="practice-modal__button practice-modal__button--danger" (click)="returnToCamp()">
                {{ i18n.t('practice.confirmExit') }}
              </button>
            </div>
          </div>
        </div>
      }
    </main>
  `,
})
export class StoryPracticeComponent implements AfterViewInit, OnDestroy {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  private readonly auth = inject(AuthService);
  private readonly story = inject(StoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly preload = inject(AssetPreloadService);

  @ViewChild('arena') private arenaRef?: ElementRef<HTMLElement>;
  @ViewChild('enemyLayer') private enemyLayerRef?: ElementRef<HTMLElement>;
  @ViewChild('fxLayer') private fxLayerRef?: ElementRef<HTMLElement>;
  @ViewChild('crosshair') private crosshairRef?: ElementRef<HTMLElement>;

  protected readonly maxHp = PRACTICE_MAX_HP;
  protected readonly embers = Array.from({ length: 16 }, (_, index) => ({
    id: index,
    left: (index * 37 + 5) % 100,
    size: 3 + (index % 4),
    delay: (index * 0.47) % 3.4,
    duration: 3.6 + (index % 5) * 0.7,
  }));
  protected readonly cards = signal<PracticeCard[]>([]);
  protected readonly selected = signal<0 | 1 | 2>(1);
  protected readonly hp = signal(PRACTICE_MAX_HP);
  protected readonly kills = signal(0);
  protected readonly gameOver = signal(false);
  protected readonly exitConfirm = signal(false);
  protected readonly hurt = signal(false);

  private readonly phaseId = this.route.snapshot.paramMap.get('phaseId') ?? 'fuego';
  private readonly allowed: boolean;
  private state!: PracticeState;
  private enemyElements = new Map<number, HTMLElement>();
  private cardElements: HTMLElement[] = [];
  private aimedEnemyId: number | null = null;
  private arenaWidth = 0;
  private arenaHeight = 0;
  private aim = { x: 0, y: 0 };
  private aimInitialized = false;
  private touchPointerId: number | null = null;
  private fireHeld = false;
  private firePointerId: number | null = null;
  private frame: number | null = null;
  private lastFrame = 0;
  private paused = false;
  private leaving = false;
  private hurtTimer: ReturnType<typeof setTimeout> | null = null;
  private hurtFrame: number | null = null;
  private observer: ResizeObserver | null = null;

  constructor() {
    const phase = phaseById(this.phaseId);
    this.allowed = Boolean(
      phase &&
        phase.id === 'fuego' &&
        this.auth.user() &&
        this.story.isUnlocked(phase),
    );
    if (!this.allowed || !phase) {
      void this.router.navigate(['/story']);
      return;
    }

    this.resetState();
    void this.preload.ensureImagesLoaded(Object.values(PRACTICE_ENEMY_SPRITES));
    this.audio.transitionMusic('game-calm', { fadeOutMs: 300, fadeInMs: 700 });
  }

  ngAfterViewInit(): void {
    if (!this.allowed) return;
    const arena = this.arenaRef?.nativeElement;
    if (!arena) return;
    this.measureArena();
    this.cacheCardElements();
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => {
        this.measureArena();
        this.renderEnemies();
      });
      this.observer.observe(arena);
    }
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.exitConfirm()) {
        this.closeExitConfirm();
      } else if (!this.gameOver()) {
        this.openExitConfirm();
      }
      return;
    }
    if (this.gameOver() || this.exitConfirm()) return;
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      event.preventDefault();
      this.selectCard(Number(event.key) - 1);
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
    if (this.gameOver() || this.exitConfirm()) return;
    if (selectPracticeCard(this.state, index)) {
      this.selected.set(this.state.selected);
      this.audio.playSfx('card-select');
    }
  }

  protected openExitConfirm(): void {
    if (this.gameOver()) return;
    this.exitConfirm.set(true);
    this.touchPointerId = null;
    this.fireHeld = false;
    this.firePointerId = null;
  }

  protected closeExitConfirm(): void {
    this.exitConfirm.set(false);
    this.lastFrame = performance.now();
  }

  protected retry(): void {
    this.resetState();
    this.cacheCardElements();
    this.measureArena();
    this.lastFrame = performance.now();
  }

  protected returnToCamp(): void {
    this.leaving = true;
    this.stopLoop();
    this.audio.transitionMusic('menu', { fadeOutMs: 300, fadeInMs: 500 });
    void this.router.navigate(['/story', this.phaseId], {
      queryParams: { from: 'practice' },
    });
  }

  protected onArenaPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch' && this.touchPointerId !== event.pointerId) return;
    this.updateAimFromPointer(event);
  }

  protected onArenaPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      this.touchPointerId = event.pointerId;
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    } else if (event.button === 0) {
      this.fireHeld = true;
      this.firePointerId = event.pointerId;
    }
    this.updateAimFromPointer(event);
  }

  protected onArenaPointerUp(event: PointerEvent): void {
    if (this.firePointerId === event.pointerId) {
      this.fireHeld = false;
      this.firePointerId = null;
    }
    if (this.touchPointerId !== event.pointerId) return;
    const target = event.currentTarget as HTMLElement | null;
    if (target?.hasPointerCapture?.(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    this.touchPointerId = null;
  }

  protected onFireButtonDown(event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.gameOver() || this.exitConfirm()) return;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.fireHeld = true;
    this.firePointerId = event.pointerId;
  }

  protected onFireButtonUp(event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.firePointerId === event.pointerId || this.firePointerId === null) {
      this.fireHeld = false;
      this.firePointerId = null;
    }
  }

  private updateAimFromPointer(event: PointerEvent): void {
    const arena = this.arenaRef?.nativeElement;
    if (!arena || this.gameOver() || this.exitConfirm()) return;
    const rect = arena.getBoundingClientRect();
    const offset = event.pointerType === 'touch' ? TOUCH_AIM_OFFSET : 0;
    this.aim.x = Math.max(0, Math.min(this.arenaWidth, event.clientX - rect.left));
    this.aim.y = Math.max(0, Math.min(this.arenaHeight, event.clientY - rect.top - offset));
    this.updateCrosshair();
  }

  private resetState(): void {
    this.state = createPracticeState();
    this.cards.set(this.state.cards.map((card) => ({ ...card })));
    this.selected.set(1);
    this.hp.set(PRACTICE_MAX_HP);
    this.kills.set(0);
    this.gameOver.set(false);
    this.exitConfirm.set(false);
    this.hurt.set(false);
    this.aimedEnemyId = null;
    this.touchPointerId = null;
    this.fireHeld = false;
    this.firePointerId = null;
    this.paused = false;
    for (const element of this.enemyElements.values()) element.remove();
    this.enemyElements.clear();
    this.fxLayerRef?.nativeElement.replaceChildren();
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    this.hurtTimer = null;
    if (this.hurtFrame !== null) cancelAnimationFrame(this.hurtFrame);
    this.hurtFrame = null;
  }

  private cacheCardElements(): void {
    const host = this.arenaRef?.nativeElement.parentElement;
    if (!host) return;
    this.cardElements = Array.from(host.querySelectorAll<HTMLElement>('.practice-card'));
    this.renderCardCooldowns();
  }

  private measureArena(): void {
    const arena = this.arenaRef?.nativeElement;
    if (!arena) return;
    const rect = arena.getBoundingClientRect();
    this.arenaWidth = rect.width;
    this.arenaHeight = rect.height;
    if (!this.aimInitialized && this.arenaWidth > 0 && this.arenaHeight > 0) {
      this.aim.x = this.arenaWidth * 0.5;
      this.aim.y = this.arenaHeight * 0.36;
      this.aimInitialized = true;
    }
    this.aim.x = Math.max(0, Math.min(this.arenaWidth, this.aim.x));
    this.aim.y = Math.max(0, Math.min(this.arenaHeight, this.aim.y));
    this.updateCrosshair();
  }

  private tick = (now: number): void => {
    if (this.frame === null) return;
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.max(0, Math.min(100, now - this.lastFrame));
    this.lastFrame = now;

    if (this.paused || this.exitConfirm() || this.gameOver() || this.arenaWidth <= 0) {
      this.renderCardCooldowns();
      return;
    }

    const events = advancePractice(this.state, dt);
    this.handleEvents(events);
    this.renderEnemies();
    this.renderCardCooldowns();
    this.updateAimHighlight();

    if (this.fireHeld && !this.gameOver()) {
      const shot = fireSelectedCard(this.state, this.aim, this.arenaWidth, this.arenaHeight);
      if (shot) {
        this.fireFeedback(shot.card, shot.hit);
      }
    }
  };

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

  private handleEvents(events: readonly PracticeEvent[]): void {
    for (const event of events) {
      if (event.type === 'spawn') {
        this.createEnemyElement(event.enemy);
      } else if (event.type === 'enemyReached') {
        this.animateEnemyReached(event.enemy);
      } else if (event.type === 'hpChanged') {
        this.hp.set(event.hp);
      } else if (event.type === 'gameOver') {
        this.gameOver.set(true);
        this.touchPointerId = null;
        this.audio.playSfx('defeat');
      }
    }
  }

  private createEnemyElement(enemy: PracticeEnemy): void {
    const layer = this.enemyLayerRef?.nativeElement;
    if (!layer) return;
    const wrapper = document.createElement('div');
    wrapper.className = `practice-enemy practice-enemy--${enemy.kind}`;
    wrapper.dataset['enemyId'] = String(enemy.id);
    const shadow = document.createElement('span');
    shadow.className = 'practice-enemy__shadow';
    wrapper.appendChild(shadow);
    const img = document.createElement('img');
    img.className = 'practice-enemy__sprite';
    img.src = PRACTICE_ENEMY_SPRITES[enemy.kind];
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    wrapper.appendChild(img);
    layer.appendChild(wrapper);
    this.enemyElements.set(enemy.id, wrapper);
  }

  private renderEnemies(): void {
    if (this.arenaWidth <= 0 || this.arenaHeight <= 0) return;
    for (const enemy of this.state.enemies) {
      let element = this.enemyElements.get(enemy.id);
      if (!element) {
        this.createEnemyElement(enemy);
        element = this.enemyElements.get(enemy.id);
      }
      if (!element) continue;
      const x = enemyNormalizedX(enemy, this.state.elapsedMs) * this.arenaWidth;
      const groundY = enemyNormalizedY(enemy) * this.arenaHeight;
      const scale = 0.34 + enemy.progress * 1.1;
      const flip = x > this.arenaWidth * 0.5 ? -1 : 1;
      const wobble =
        Math.sin(this.state.elapsedMs * 0.004 * enemy.swaySpeed + enemy.jitterPhase) * 2.4;
      element.style.left = `${x.toFixed(1)}px`;
      element.style.top = `${groundY.toFixed(1)}px`;
      element.style.zIndex = String(10 + Math.round(enemy.progress * 80));
      element.style.transform = `scale(${(scale * flip).toFixed(3)}, ${scale.toFixed(3)}) rotate(${wobble.toFixed(2)}deg)`;
      element.style.setProperty('--enemy-depth', enemy.progress.toFixed(3));
    }
  }

  private updateAimHighlight(): void {
    if (this.arenaWidth <= 0 || this.arenaHeight <= 0) return;
    const target = findEnemyAt(this.state, this.aim, this.arenaWidth, this.arenaHeight);
    const targetId = target?.id ?? null;
    if (targetId === this.aimedEnemyId) return;
    if (this.aimedEnemyId !== null) {
      this.enemyElements.get(this.aimedEnemyId)?.classList.remove('practice-enemy--aimed');
    }
    if (targetId !== null) {
      this.enemyElements.get(targetId)?.classList.add('practice-enemy--aimed');
    }
    this.aimedEnemyId = targetId;
    this.crosshairRef?.nativeElement.classList.toggle('practice-crosshair--target', targetId !== null);
  }

  private fireFeedback(card: PracticeCard, hit: PracticeEnemy | null): void {
    this.spawnShot(card);
    this.recoilSelectedCard();
    this.audio.playAttack(card.element);
    if (hit) {
      this.killEnemyElement(hit, card);
      this.kills.set(this.state.kills);
      this.audio.playSfx('hit');
    }
  }

  private spawnShot(card: PracticeCard): void {
    const fxLayer = this.fxLayerRef?.nativeElement;
    const page = this.arenaRef?.nativeElement.parentElement;
    if (!fxLayer || !page) return;
    const pageRect = page.getBoundingClientRect();
    const cardElement = this.cardElements[this.selected()];
    let originX = this.arenaWidth * 0.5;
    let originY = this.arenaHeight + 40;
    if (cardElement) {
      const rect = cardElement.getBoundingClientRect();
      originX = rect.left + rect.width / 2 - pageRect.left;
      originY = rect.top + rect.height * 0.24 - pageRect.top;
    }
    spawnShotFx(
      fxLayer,
      { x: originX, y: originY },
      { x: this.aim.x, y: this.aim.y },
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

  private killEnemyElement(enemy: PracticeEnemy, card: PracticeCard): void {
    const element = this.enemyElements.get(enemy.id);
    this.enemyElements.delete(enemy.id);
    if (this.aimedEnemyId === enemy.id) {
      this.aimedEnemyId = null;
      this.crosshairRef?.nativeElement.classList.remove('practice-crosshair--target');
    }
    const box = enemyScreenBox(enemy, this.state.elapsedMs, this.arenaWidth, this.arenaHeight);
    const theme = themeFor(card.element);
    if (element) {
      element.classList.remove('practice-enemy--aimed');
      element.classList.add('practice-enemy--dead');
      element.style.setProperty('--hit-color', theme.color);
      window.setTimeout(() => element.remove(), 620);
    }
    this.spawnBurst(box.cx, box.cy, theme.color);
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

  private animateEnemyReached(enemy: PracticeEnemy): void {
    const element = this.enemyElements.get(enemy.id);
    this.enemyElements.delete(enemy.id);
    if (element) {
      element.classList.remove('practice-enemy--aimed');
      element.classList.add('practice-enemy--attack');
      window.setTimeout(() => element.remove(), 480);
    }
    this.triggerHurt();
  }

  private triggerHurt(): void {
    this.hurt.set(false);
    // Reinicia la animación incluso si dos enemigos golpean en el mismo fotograma.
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

  private updateCrosshair(): void {
    const crosshair = this.crosshairRef?.nativeElement;
    if (!crosshair) return;
    crosshair.style.transform = `translate3d(${this.aim.x.toFixed(1)}px, ${this.aim.y.toFixed(1)}px, 0)`;
  }

  private stopLoop(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private cleanup(): void {
    this.stopLoop();
    this.observer?.disconnect();
    this.observer = null;
    if (this.hurtTimer) clearTimeout(this.hurtTimer);
    this.hurtTimer = null;
    if (this.hurtFrame !== null) cancelAnimationFrame(this.hurtFrame);
    this.hurtFrame = null;
    for (const element of this.enemyElements.values()) element.remove();
    this.enemyElements.clear();
    if (!this.leaving && this.audio.musicTrack() === 'game-calm') {
      this.audio.playMusic('menu', { fadeInMs: 300 });
    }
  }
}

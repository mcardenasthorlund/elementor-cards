import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { ElementIconComponent } from './element-icon.component';

interface FusionEntry {
  element: string;
  baseArt: string;
  resultArt: string;
}

@Component({
  selector: 'app-rules-modal',
  standalone: true,
  imports: [ElementIconComponent],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6" (click)="requestClose()">
        <div
          class="fade-in max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 p-4 shadow-2xl sm:p-7"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-[0.28em] text-cyan-300">{{ i18n.t('rules.quick') }}</p>
              <h2 class="text-2xl font-black text-white">{{ i18n.t('rules.title') }}</h2>
            </div>
            <button
              type="button"
              class="rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
              [attr.aria-label]="i18n.t('rules.close')"
              [attr.title]="i18n.t('rules.close')"
              (click)="requestClose()"
            >
              ✕
            </button>
          </div>

          <div class="rules-video relative mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/60">
            @if (!videoError()) {
              <video
                #rulesVideo
                class="aspect-video w-full cursor-pointer bg-black object-contain"
                playsinline
                preload="metadata"
                [src]="videoSrc()"
                [poster]="videoPoster()"
                [attr.aria-label]="i18n.t('rules.videoLabel')"
                [attr.title]="videoPlaying() ? i18n.t('rules.videoPause') : i18n.t('rules.videoPlay')"
                (click)="toggleVideo()"
                (play)="onVideoPlay()"
                (pause)="onVideoPause()"
                (ended)="onVideoEnded()"
                (error)="videoError.set(true)"
              ></video>
              @if (!videoPlaying()) {
                <button
                  type="button"
                  class="rules-video__play"
                  [attr.aria-label]="i18n.t('rules.videoPlay')"
                  [attr.title]="i18n.t('rules.videoPlay')"
                  (click)="toggleVideo()"
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5L8 5.5Z" />
                  </svg>
                </button>
              }
            } @else {
              <div class="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center">
                <p class="text-sm font-semibold text-slate-300">{{ i18n.t('rules.videoError') }}</p>
                <a
                  class="text-xs font-bold text-cyan-300 underline"
                  [href]="videoSrc()"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{ i18n.t('rules.videoOpen') }}
                </a>
              </div>
            }
          </div>
          <p class="mt-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            {{ i18n.t('rules.videoHint') }}
          </p>

          <div class="rules-guide mt-5 space-y-4">
            <!-- Objetivo y mesa -->
            <section class="rules-section">
              <header class="rules-section__head">
                <span class="rules-section__icon rules-section__icon--red">🎯</span>
                <div>
                  <h3>{{ i18n.t('rules.objective.title') }}</h3>
                  <p>{{ i18n.t('rules.board.title') }}</p>
                </div>
              </header>
              <div class="rules-board">
                <div class="rules-board__side">
                  <span class="rules-board__tag rules-board__tag--rival">{{ i18n.t('rules.board.rival') }}</span>
                  <div class="rules-board__cards">
                    <img src="assets/cards/aire.webp" alt="" />
                    <img src="assets/cards/oscuridad.webp" alt="" />
                    <img src="assets/cards/rayo.webp" alt="" />
                  </div>
                  <div class="rules-board__stats">
                    <span class="rules-chip rules-chip--red">10 {{ i18n.t('common.hp') }}</span>
                    <span class="rules-chip">{{ i18n.t('rules.board.fieldCap') }}</span>
                  </div>
                </div>
                <span class="rules-board__vs">VS</span>
                <div class="rules-board__side rules-board__side--you">
                  <span class="rules-board__tag">{{ i18n.t('rules.board.you') }}</span>
                  <div class="rules-board__cards">
                    <img src="assets/cards/fuego.webp" alt="" />
                    <img src="assets/cards/agua.webp" alt="" />
                    <img src="assets/cards/tierra.webp" alt="" />
                  </div>
                  <div class="rules-board__stats">
                    <span class="rules-chip rules-chip--cyan">10 {{ i18n.t('common.hp') }}</span>
                    <span class="rules-chip">{{ i18n.t('rules.board.deckCap') }}</span>
                  </div>
                </div>
              </div>
              <p class="rules-lead">{{ i18n.t('rules.objective.text') }}</p>
              <p class="rules-note">{{ i18n.t('rules.deck.text') }}</p>
            </section>

            <!-- Flujo de partida -->
            <section class="rules-section">
              <header class="rules-section__head">
                <span class="rules-section__icon rules-section__icon--cyan">🧭</span>
                <div>
                  <h3>{{ i18n.t('rules.flow.title') }}</h3>
                  <p>{{ i18n.t('rules.flow.subtitle') }}</p>
                </div>
              </header>
              <div class="rules-flow">
                <div class="rules-flow__step">
                  <span class="rules-flow__num">1</span>
                  <strong>{{ i18n.t('rules.flow.reveal') }}</strong>
                  <p>{{ i18n.t('rules.flow.revealText') }}</p>
                </div>
                <div class="rules-flow__step">
                  <span class="rules-flow__num">2</span>
                  <strong>{{ i18n.t('rules.flow.prepare') }}</strong>
                  <p>{{ i18n.t('rules.flow.prepareText') }}</p>
                </div>
                <div class="rules-flow__step rules-flow__step--highlight">
                  <span class="rules-flow__num">3</span>
                  <strong>{{ i18n.t('rules.flow.actions') }}</strong>
                  <p>{{ i18n.t('rules.flow.actionsText') }}</p>
                </div>
                <div class="rules-flow__step">
                  <span class="rules-flow__num">4</span>
                  <strong>{{ i18n.t('rules.flow.end') }}</strong>
                  <p>{{ i18n.t('rules.flow.endText') }}</p>
                </div>
              </div>
            </section>

            <div class="grid gap-4 sm:grid-cols-2">
              <!-- Iniciativa -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--amber">⚖️</span>
                  <div>
                    <h3>{{ i18n.t('rules.initiative.title') }}</h3>
                    <p>{{ i18n.t('rules.flow.reveal') }}</p>
                  </div>
                </header>
                <div class="rules-formula">
                  <span class="rules-chip">VAL</span>
                  <span>+</span>
                  <span class="rules-chip">VAL</span>
                  <span>→</span>
                  <span class="rules-chip rules-chip--amber">{{ i18n.t('rules.initiative.lowest') }}</span>
                </div>
                <p class="rules-lead">{{ i18n.t('rules.initiative.text') }}</p>
                <div class="rules-callout">
                  <span class="rules-die rules-die--sm">?</span>
                  <p>{{ i18n.t('rules.initiative.tie') }}</p>
                </div>
              </section>

              <!-- Tiempo -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--cyan">⏱️</span>
                  <div>
                    <h3>{{ i18n.t('rules.time.title') }}</h3>
                    <p>{{ i18n.t('rules.turn.title') }}</p>
                  </div>
                </header>
                <div class="rules-timer">
                  <span class="rules-timer__pill">30 s</span>
                  <span class="rules-timer__arrow">→</span>
                  <span class="rules-timer__pill rules-timer__pill--danger">15 s</span>
                  <span class="rules-chip rules-chip--red">≤ 5 {{ i18n.t('common.hp') }}</span>
                </div>
                <p class="rules-lead">{{ i18n.t('rules.time.text') }}</p>
                <ul class="rules-list">
                  <li>{{ i18n.t('rules.time.low') }}</li>
                  <li>{{ i18n.t('rules.time.timeout') }}</li>
                  <li>{{ i18n.t('rules.time.end') }}</li>
                </ul>
                <p class="rules-note">{{ i18n.t('rules.turn.text') }}</p>
              </section>
            </div>

            <!-- Ataque -->
            <section class="rules-section">
              <header class="rules-section__head">
                <span class="rules-section__icon rules-section__icon--violet">⚔️</span>
                <div>
                  <h3>{{ i18n.t('rules.attack.title') }}</h3>
                  <p>{{ i18n.t('rules.damage.title') }}</p>
                </div>
              </header>
              <div class="rules-combat">
                <div class="rules-combat__side">
                  <img src="assets/cards/fuego.webp" alt="" />
                  <span class="rules-chip rules-chip--cyan">{{ i18n.t('rules.attack.attacker') }}</span>
                </div>
                <div class="rules-combat__arrow" aria-hidden="true">
                  <span>→</span>
                  <small>{{ i18n.t('rules.attack.confirm') }}</small>
                </div>
                <div class="rules-combat__side">
                  <img src="assets/cards/agua.webp" alt="" />
                  <span class="rules-chip rules-chip--red">{{ i18n.t('rules.attack.target') }}</span>
                </div>
                <div class="rules-combat__result">
                  <span class="rules-die">5</span>
                  <span class="rules-chip rules-chip--red">−3 {{ i18n.t('common.hp') }}</span>
                  <span class="rules-combat__counter">↩ {{ i18n.t('rules.attack.counter') }}</span>
                </div>
              </div>
              <p class="rules-lead">{{ i18n.t('rules.attack.text') }}</p>
              <div class="rules-dice-grid">
                @for (die of dice; track die.value) {
                  <div class="rules-dice-cell">
                    <span class="rules-die rules-die--sm">{{ die.value }}</span>
                    <strong>{{ die.percent }}</strong>
                  </div>
                }
              </div>
              <p class="rules-note">{{ i18n.t('rules.damage.text') }}</p>
              <div class="rules-chips-row">
                <span class="rules-chip">{{ i18n.t('rules.damage.ca') }}</span>
                <span class="rules-chip rules-chip--amber">{{ i18n.t('rules.damage.note') }}</span>
              </div>
            </section>

            <div class="grid gap-4 sm:grid-cols-2">
              <!-- Cambio -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--emerald">🔄</span>
                  <div>
                    <h3>{{ i18n.t('rules.swap.title') }}</h3>
                    <p>{{ i18n.t('rules.turn.title') }}</p>
                  </div>
                </header>
                <div class="rules-swap">
                  <div class="rules-swap__card">
                    <img src="assets/cards/fuego.webp" alt="" />
                    <span class="rules-chip">{{ i18n.t('rules.swap.out') }}</span>
                  </div>
                  <span class="rules-swap__arrow">→</span>
                  <div class="rules-swap__card">
                    <img src="assets/cards/tierra.webp" alt="" />
                    <span class="rules-chip rules-chip--red">{{ i18n.t('rules.swap.in') }} −VID</span>
                  </div>
                </div>
                <p class="rules-lead">{{ i18n.t('rules.swap.text') }}</p>
                <ul class="rules-list">
                  <li>{{ i18n.t('rules.swap.zero') }}</li>
                  <li>{{ i18n.t('rules.swap.order') }}</li>
                </ul>
              </section>

              <!-- Habilidades -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--violet">✦</span>
                  <div>
                    <h3>{{ i18n.t('rules.abilities.title') }}</h3>
                    <p>{{ i18n.t('rules.abilities.passive') }} / {{ i18n.t('rules.abilities.active') }}</p>
                  </div>
                </header>
                <div class="rules-ability">
                  <img src="assets/cards/luz.webp" alt="" />
                  <div class="rules-ability__badges">
                    <span class="rules-chip">{{ i18n.t('rules.abilities.passive') }}</span>
                    <span class="rules-chip rules-chip--violet">{{ i18n.t('rules.abilities.active') }}</span>
                    <span class="rules-chip rules-chip--amber">CD 3 · CD 4</span>
                  </div>
                </div>
                <p class="rules-lead">{{ i18n.t('rules.abilities.text') }}</p>
                <ul class="rules-list">
                  <li>{{ i18n.t('rules.abilities.support') }}</li>
                  <li>{{ i18n.t('rules.abilities.defense') }}</li>
                </ul>
              </section>
            </div>

            <!-- Fusión -->
            <section class="rules-section">
              <header class="rules-section__head">
                <span class="rules-section__icon rules-section__icon--violet">🧬</span>
                <div>
                  <h3>{{ i18n.t('rules.fusion.title') }}</h3>
                  <p>{{ i18n.t('rules.fusion.subtitle') }}</p>
                </div>
              </header>
              <div class="rules-fusion-formula">
                <div class="rules-fusion-formula__card">
                  <img src="assets/cards/fuego.webp" alt="" />
                  <span>{{ i18n.td('element.fuego') }}</span>
                </div>
                <span class="rules-fusion-formula__op">+</span>
                <div class="rules-fusion-formula__card">
                  <img src="assets/cards/fuego.webp" alt="" />
                  <span>{{ i18n.td('element.fuego') }}</span>
                </div>
                <span class="rules-fusion-formula__op">→</span>
                <div class="rules-fusion-formula__card rules-fusion-formula__card--result">
                  <img src="assets/cards/fuego-nivel2.webp" alt="" />
                  <span>{{ i18n.td('card.name.fusion.fuego') }}</span>
                </div>
              </div>
              <p class="rules-lead">{{ i18n.t('rules.fusion.text') }}</p>
              <p class="rules-note">{{ i18n.t('rules.fusion.cost') }} {{ i18n.t('rules.fusion.split') }}</p>
              <div class="rules-fusion-grid">
                @for (fusion of fusions; track fusion.element) {
                  <article class="rules-fusion-item">
                    <div class="rules-fusion-item__art">
                      <img [src]="fusion.baseArt" alt="" />
                      <span>→</span>
                      <img [src]="fusion.resultArt" alt="" />
                    </div>
                    <strong>{{ i18n.td('card.name.fusion.' + fusion.element) }}</strong>
                    <p>{{ i18n.td('rules.fusion.' + fusion.element) }}</p>
                  </article>
                }
              </div>
            </section>

            <div class="grid gap-4 sm:grid-cols-2">
              <!-- Carta especial -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--cyan">💎</span>
                  <div>
                    <h3>{{ i18n.t('rules.special.title') }}</h3>
                    <p>{{ i18n.t('rules.special.chance') }}</p>
                  </div>
                </header>
                <div class="rules-special">
                  <span class="rules-prism">
                    <app-element-icon element="arcoiris" [size]="46" />
                  </span>
                  <div class="rules-chips-row">
                    <span class="rules-chip rules-chip--cyan">11 {{ i18n.t('common.hp') }}</span>
                    <span class="rules-chip rules-chip--red">ATQ 10</span>
                    <span class="rules-chip rules-chip--amber">{{ i18n.t('rules.special.chance') }}</span>
                  </div>
                </div>
                <p class="rules-lead">{{ i18n.t('rules.special.text') }}</p>
              </section>

              <!-- Recordatorio -->
              <section class="rules-section">
                <header class="rules-section__head">
                  <span class="rules-section__icon rules-section__icon--emerald">✅</span>
                  <div>
                    <h3>{{ i18n.t('rules.reminder.title') }}</h3>
                    <p>{{ i18n.t('rules.modes.title') }}</p>
                  </div>
                </header>
                <p class="rules-lead">{{ i18n.t('rules.reminder.text') }}</p>
                <div class="rules-reminder-box">
                  <span class="rules-chip rules-chip--cyan">0 {{ i18n.t('common.hp') }} = {{ i18n.t('common.defeat') }}</span>
                  <span class="rules-chip">🟰 {{ i18n.t('game.draw') }}</span>
                  <span class="rules-chip">🔁 online</span>
                </div>
                <p class="rules-note">{{ i18n.t('rules.modes.text') }}</p>
              </section>
            </div>

            <!-- Modos -->
            <section class="rules-section">
              <header class="rules-section__head">
                <span class="rules-section__icon rules-section__icon--amber">🎮</span>
                <div>
                  <h3>{{ i18n.t('rules.modes.title') }}</h3>
                  <p>{{ i18n.t('rules.modes.subtitle') }}</p>
                </div>
              </header>
              <div class="rules-modes">
                <div class="rules-mode">
                  <img src="assets/modes/casual.webp" alt="" />
                  <span>{{ i18n.t('home.casualMode') }}</span>
                </div>
                <div class="rules-mode">
                  <img src="assets/modes/royale.webp" alt="" />
                  <span>{{ i18n.t('home.royaleMode') }}</span>
                </div>
                <div class="rules-mode">
                  <img src="assets/modes/bot.webp" alt="" />
                  <span>{{ i18n.t('home.botMode') }}</span>
                </div>
                <div class="rules-mode">
                  <span class="rules-mode__dev">&gt;_</span>
                  <span>{{ i18n.t('home.devMode') }}</span>
                </div>
                <div class="rules-mode">
                  <img src="assets/modes/story.webp" alt="" />
                  <span>{{ i18n.t('home.storyMode') }}</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    }
  `,
})
export class RulesModalComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly audio = inject(AudioService);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input(false);
  readonly close = output<void>();

  @ViewChild('rulesVideo')
  private rulesVideo?: ElementRef<HTMLVideoElement>;

  protected readonly dice = [
    { value: 1, percent: '50 %' },
    { value: 2, percent: '60 %' },
    { value: 3, percent: '75 %' },
    { value: 4, percent: '90 %' },
    { value: 5, percent: '100 %' },
    { value: 6, percent: '100 % + 1' },
  ];

  protected readonly fusions: FusionEntry[] = [
    { element: 'fuego', baseArt: 'assets/cards/fuego.webp', resultArt: 'assets/cards/fuego-nivel2.webp' },
    { element: 'gravedad', baseArt: 'assets/cards/gravedad.webp', resultArt: 'assets/cards/gravedad-nivel2.webp' },
    { element: 'hielo', baseArt: 'assets/cards/hielo.webp', resultArt: 'assets/cards/hielo-nivel2.webp' },
    { element: 'viento', baseArt: 'assets/cards/aire.webp', resultArt: 'assets/cards/aire-nivel2.webp' },
    { element: 'rayo', baseArt: 'assets/cards/rayo.webp', resultArt: 'assets/cards/rayo-nivel2.webp' },
    { element: 'agua', baseArt: 'assets/cards/agua.webp', resultArt: 'assets/cards/agua-nivel2.webp' },
    { element: 'oscuridad', baseArt: 'assets/cards/oscuridad.webp', resultArt: 'assets/cards/oscuridad-nivel2.webp' },
    { element: 'luz', baseArt: 'assets/cards/luz.webp', resultArt: 'assets/cards/luz-nivel2.webp' },
    { element: 'tierra', baseArt: 'assets/cards/tierra.webp', resultArt: 'assets/cards/tierra-nivel2.webp' },
  ];

  protected readonly videoError = signal(false);
  protected readonly videoPlaying = signal(false);
  protected readonly videoEnded = signal(false);
  protected readonly videoSrc = computed(() =>
    this.i18n.isEnglish()
      ? 'assets/video/how-to-play-en.mp4'
      : 'assets/video/how-to-play-es.mp4',
  );
  protected readonly videoPoster = computed(() =>
    this.i18n.isEnglish()
      ? 'assets/video/how-to-play-en.webp'
      : 'assets/video/how-to-play-es.webp',
  );

  private musicSuspended = false;

  constructor() {
    effect(() => {
      const open = this.open();
      this.videoSrc();
      if (open) {
        this.videoError.set(false);
      } else {
        this.resumeIfPlaying();
      }
    });
    this.destroyRef.onDestroy(() => this.resumeIfPlaying());
  }

  protected toggleVideo(): void {
    const video = this.rulesVideo?.nativeElement;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      this.videoEnded.set(false);
      try {
        const playback = video.play();
        if (playback && typeof playback.catch === 'function') {
          void playback.catch(() => undefined);
        }
      } catch {
        // Si el navegador bloquea la reproducción, se reintentará al pulsar de nuevo.
      }
      return;
    }
    video.pause();
  }

  protected onVideoPlay(): void {
    this.videoPlaying.set(true);
    this.videoEnded.set(false);
    if (!this.musicSuspended) {
      this.musicSuspended = true;
      this.audio.suspendMusic();
    }
  }

  protected onVideoPause(): void {
    this.videoPlaying.set(false);
    this.resumeIfPlaying();
  }

  protected onVideoEnded(): void {
    this.videoPlaying.set(false);
    this.videoEnded.set(true);
    this.resumeIfPlaying();
  }

  protected requestClose(): void {
    const video = this.rulesVideo?.nativeElement;
    if (video && !video.paused) video.pause();
    this.videoPlaying.set(false);
    this.resumeIfPlaying();
    this.close.emit();
  }

  private resumeIfPlaying(): void {
    if (!this.musicSuspended) return;
    this.musicSuspended = false;
    this.audio.resumeMusic();
  }
}

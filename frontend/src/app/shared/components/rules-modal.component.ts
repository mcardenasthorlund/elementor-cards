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

@Component({
  selector: 'app-rules-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6" (click)="requestClose()">
        <div
          class="fade-in max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 p-5 shadow-2xl sm:p-7"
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

          <div class="rules-video relative mt-5 overflow-hidden rounded-2xl border border-white/10 bg-black/60">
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
          <p class="mt-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            {{ i18n.t('rules.videoHint') }}
          </p>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.objective.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.objective.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.deck.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.deck.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.initiative.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.initiative.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.turn.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.turn.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.time.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.time.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.swap.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.swap.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.attack.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.attack.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.abilities.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.abilities.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.special.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.special.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.fusion.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.fusion.text') }}
              </p>
            </div>
            <div class="glass-soft rounded-2xl p-3">
              <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.damage.title') }}</h3>
              <p class="mt-1 text-xs leading-relaxed text-slate-400">
                {{ i18n.t('rules.damage.text') }}
              </p>
            </div>
          </div>

          <div class="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <h3 class="text-sm font-bold text-white">{{ i18n.t('rules.reminder.title') }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-slate-400">
              {{ i18n.t('rules.reminder.text') }}
            </p>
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

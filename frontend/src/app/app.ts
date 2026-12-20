import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AudioService } from './core/audio.service';
import { ModeIntroTransitionComponent } from './features/home/mode-intro-transition.component';
import { AudioSettingsModalComponent } from './shared/components/audio-settings-modal.component';
import { StartGateComponent } from './shared/components/start-gate.component';
import { UpdateBannerComponent } from './shared/components/update-banner.component';

const GAME_ROUTES = new Set(['/game', '/online/game', '/royale/game']);
/** La intro del modo historia gestiona su propia música y devuelve la del menú al salir. */
const SELF_MANAGED_MUSIC_ROUTES = new Set(['/story']);

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    ModeIntroTransitionComponent,
    AudioSettingsModalComponent,
    StartGateComponent,
    UpdateBannerComponent,
  ],
  template: `
    @if (started()) {
      <router-outlet />
      <app-mode-intro-transition />
      <app-audio-settings-modal />
      <app-update-banner />
    } @else {
      <app-start-gate (start)="onStart()" />
    }
  `,
})
export class App {
  private readonly audio = inject(AudioService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly started = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        if (!this.started()) return;
        const path = event.urlAfterRedirects.split('?')[0] ?? '';
        if (!GAME_ROUTES.has(path) && !SELF_MANAGED_MUSIC_ROUTES.has(path)) {
          this.audio.playMusic('menu');
        }
      });
  }

  protected onStart(): void {
    this.audio.unlockAudio();
    this.audio.playSfx('ui-confirm');
    this.audio.playMusic('menu');
    this.started.set(true);
  }
}

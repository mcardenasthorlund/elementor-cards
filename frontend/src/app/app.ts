import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ModeIntroTransitionComponent } from './features/home/mode-intro-transition.component';
import { AudioSettingsModalComponent } from './shared/components/audio-settings-modal.component';
import { UpdateBannerComponent } from './shared/components/update-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ModeIntroTransitionComponent, AudioSettingsModalComponent, UpdateBannerComponent],
  template: `
    <router-outlet />
    <app-mode-intro-transition />
    <app-audio-settings-modal />
    <app-update-banner />
  `,
})
export class App {}

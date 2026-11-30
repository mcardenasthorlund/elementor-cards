import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ManiacCreditComponent } from './shared/components/maniac-credit.component';
import { UpdateBannerComponent } from './shared/components/update-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ManiacCreditComponent, UpdateBannerComponent],
  template: `
    <router-outlet />
    <app-update-banner />
    <app-maniac-credit />
  `,
})
export class App {}

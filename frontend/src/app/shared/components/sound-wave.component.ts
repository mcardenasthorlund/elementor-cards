import { Component, input } from '@angular/core';

@Component({
  selector: 'app-sound-wave',
  standalone: true,
  template: `
    @if (active()) {
      <div class="sound-wave sound-wave--top" aria-hidden="true">
        @for (bar of bars; track bar) {
          <span
            class="sound-wave__bar"
            [style.animation-delay.ms]="bar * 45"
            [style.height.%]="35 + ((bar * 11) % 45)"
          ></span>
        }
      </div>
      <div class="sound-wave sound-wave--bottom" aria-hidden="true">
        @for (bar of bars; track bar) {
          <span
            class="sound-wave__bar"
            [style.animation-delay.ms]="bar * 45"
            [style.height.%]="35 + ((bar * 11) % 45)"
          ></span>
        }
      </div>
    }
  `,
})
export class SoundWaveComponent {
  readonly active = input(false);
  protected readonly bars = Array.from({ length: 48 }, (_, index) => index);
}

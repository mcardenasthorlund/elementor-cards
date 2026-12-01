import { Component, input } from '@angular/core';
import type { Element } from '@shared/models/card.model';

@Component({
  selector: 'app-element-icon',
  standalone: true,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style="display: block"
    >
      @switch (element()) {
        @case ('rayo') {
          <path d="M13 2 4.5 13.5H10l-1 8.5 9.5-12H13l0-8Z" fill="currentColor" fill-opacity="0.16" />
        }
        @case ('viento') {
          <path d="M3 8h10.5a3 3 0 1 0-2.9-3.8" />
          <path d="M3 12h14a3 3 0 1 1-2.9 3.8" />
          <path d="M3 16h6" />
        }
        @case ('agua') {
          <path d="M12 2.6s6 6.6 6 10.6a6 6 0 0 1-12 0c0-4 6-10.6 6-10.6Z" fill="currentColor" fill-opacity="0.14" />
          <path d="M9.5 14.2c0 1.5 1.1 2.6 2.5 2.6" />
        }
        @case ('luz') {
          <circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.16" />
          <path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M19.1 4.9l-1.6 1.6M6.5 17.5l-1.6 1.6" />
        }
        @case ('oscuridad') {
          <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z" fill="currentColor" fill-opacity="0.14" />
        }
        @case ('tierra') {
          <path d="M2.8 19.4h18.4L14.7 6.6l-3.1 5.6-2.1-3.2-6.7 10.4Z" fill="currentColor" fill-opacity="0.14" />
        }
        @case ('hielo') {
          <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
          <path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2" />
        }
        @case ('fuego') {
          <path d="M12 2.5c.8 3.8 5 5.2 5 9.2a5 5 0 0 1-10 0c0-2.1 1.1-3.4 2.1-5 .1 1.9.9 3.1 1.9 3.4.9-2.1 1-4.3 1-7.6Z" fill="currentColor" fill-opacity="0.16" />
        }
        @case ('gravedad') {
          <circle cx="12" cy="12" r="2.2" fill="currentColor" fill-opacity="0.3" />
          <ellipse cx="12" cy="12" rx="8.6" ry="4" transform="rotate(-28 12 12)" />
          <ellipse cx="12" cy="12" rx="8.6" ry="4" transform="rotate(28 12 12)" />
        }
        @case ('arcoiris') {
          <path d="M2.5 17a9.5 9.5 0 0 1 19 0" />
          <path d="M5.5 17a6.5 6.5 0 0 1 13 0" />
          <path d="M8.5 17a3.5 3.5 0 0 1 7 0" />
          <circle cx="12" cy="19.5" r="1.2" fill="currentColor" />
        }
      }
    </svg>
  `,
})
export class ElementIconComponent {
  readonly element = input.required<Element>();
  readonly size = input(18);
}

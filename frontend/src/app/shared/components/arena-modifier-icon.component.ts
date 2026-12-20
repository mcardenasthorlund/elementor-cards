import { Component, input } from '@angular/core';
import type { ArenaModifierId } from '@shared/index';

@Component({
  selector: 'app-arena-modifier-icon',
  standalone: true,
  template: `
    <span [class]="'modifier-icon modifier-icon--' + modifier()" aria-hidden="true">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        stroke-width="2.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        @switch (modifier()) {
          @case ('fury') {
            <path
              d="M25 4c1.5 7-4 9.5-4 15.5 0 2.6 1.8 4.5 4 4.5 2.8 0 4.6-2.4 4.6-5.7 4.8 3.7 7.4 8 7.4 13.2C37 39 31.6 44 24 44S11 39 11 31.5c0-6 3-11 7.4-15.8.5 3 2 5.3 4 6.3C21.5 15 25 10 25 4Z"
            />
            <path
              d="M24 31c-2.4 2-3.6 4.2-3.6 6.2 0 2.7 1.7 4.3 3.6 4.3s3.6-1.6 3.6-4.3c0-2-1.2-4.2-3.6-6.2Z"
              fill="currentColor"
              stroke="none"
            />
          }
          @case ('ascension') {
            <path d="M24 39V12" />
            <path d="m15 21 9-9 9 9" />
            <path d="m18 31 6-6 6 6" />
            <path d="M39 8v6M36 11h6M9 30v5M6.5 32.5h5" />
          }
          @case ('relentless') {
            <path d="M27 4 11 27h11l-2 17 17-25H26l1-15Z" />
            <path d="M38 8h5M9 17H4" />
          }
          @case ('burning-dice') {
            <path d="M24 2c1.7 2.8 3.2 4.6 3.2 6.7a3.2 3.2 0 0 1-6.4 0C20.8 6.6 22.3 4.8 24 2Z" />
            <rect x="9" y="14" width="30" height="28" rx="7" />
            <circle cx="17" cy="22" r="2" fill="currentColor" stroke="none" />
            <circle cx="31" cy="22" r="2" fill="currentColor" stroke="none" />
            <circle cx="24" cy="28" r="2" fill="currentColor" stroke="none" />
            <circle cx="17" cy="34" r="2" fill="currentColor" stroke="none" />
            <circle cx="31" cy="34" r="2" fill="currentColor" stroke="none" />
          }
        }
      </svg>
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        line-height: 0;
      }

      .modifier-icon {
        display: inline-flex;
        width: 1em;
        height: 1em;
        align-items: center;
        justify-content: center;
      }

      svg {
        width: 100%;
        height: 100%;
        overflow: visible;
      }
    `,
  ],
})
export class ArenaModifierIconComponent {
  readonly modifier = input.required<ArenaModifierId>();
}

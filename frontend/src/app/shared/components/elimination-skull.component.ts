import { Component } from '@angular/core';

/** Calavera morada compartida por la cinemática final y los paneles de eliminados. */
@Component({
  selector: 'app-elimination-skull',
  standalone: true,
  template: `
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M32 5C17.6 5 9 14.4 9 26.8c0 6.2 2.3 10.8 5.6 13.9v8.1c0 3 2.3 5.2 5.2 5.2h3.1v-5.4h4.2V54h4.4v-5.4h4.9V54h4.4v-5.4h4.2V54h3.1c2.9 0 5.2-2.3 5.2-5.2v-8.1C56.7 37.6 59 33 59 26.8 59 14.4 50.4 5 32 5Z"
        fill="url(#elimination-skull-gradient)"
      />
      <ellipse cx="22.5" cy="28" rx="6.4" ry="7.4" fill="#090410" />
      <ellipse cx="41.5" cy="28" rx="6.4" ry="7.4" fill="#090410" />
      <ellipse cx="22.5" cy="28" rx="2.6" ry="3.2" fill="#e879f9" />
      <ellipse cx="41.5" cy="28" rx="2.6" ry="3.2" fill="#e879f9" />
      <path d="M32 35.5 28.5 43h7L32 35.5Z" fill="#090410" />
      <path
        d="M23 47.5h4.4v3.8H23v-3.8Zm6.9 0h4.2v3.8h-4.2v-3.8Zm6.7 0H41v3.8h-4.4v-3.8Z"
        fill="#090410"
      />
      <defs>
        <linearGradient id="elimination-skull-gradient" x1="9" y1="5" x2="55" y2="54">
          <stop stop-color="#f5f3ff" />
          <stop offset="0.55" stop-color="#c4b5fd" />
          <stop offset="1" stop-color="#7e22ce" />
        </linearGradient>
      </defs>
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-block;
        line-height: 0;
      }

      svg {
        display: block;
        width: 100%;
        height: 100%;
      }
    `,
  ],
})
export class EliminationSkullComponent {}

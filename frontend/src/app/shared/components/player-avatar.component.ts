import { Component, computed, input } from '@angular/core';
import {
  AVATAR_HAIR_PALETTE,
  AVATAR_OUTFIT_PALETTE,
  AVATAR_SKIN_PALETTE,
  DEFAULT_AVATAR,
  type AvatarConfig,
} from '@shared/index';

@Component({
  selector: 'app-player-avatar',
  standalone: true,
  template: `
    <svg
      viewBox="0 0 64 84"
      fill="none"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'"
      [style.width.px]="size()"
      [style.height.px]="size() * 1.3125"
    >
      <!-- Piernas -->
      <rect x="21" y="58" width="8" height="20" rx="3" [attr.fill]="outfit().dark" />
      <rect x="35" y="58" width="8" height="20" rx="3" [attr.fill]="outfit().dark" />

      <!-- Zapatos -->
      @switch (avatar().shoes) {
        @case ('boots') {
          <path d="M18 73h12v7a3 3 0 0 1-3 3h-9v-7a3 3 0 0 1 0-3Z" fill="#3b2a1d" />
          <path d="M34 73h12a3 3 0 0 1 0 3v7h-9a3 3 0 0 1-3-3v-7Z" fill="#3b2a1d" />
          <rect x="18" y="73" width="12" height="2" fill="#7c5a3a" />
          <rect x="34" y="73" width="12" height="2" fill="#7c5a3a" />
        }
        @case ('sandals') {
          <path d="M19 76h11v5H19zM34 76h11v5H34z" [attr.fill]="options().skin" />
          <path d="M19 77h11v1.5H19zM34 77h11v1.5H34z" fill="#8b5a2b" />
        }
        @case ('greaves') {
          <path d="M18 72h13v9H18zM33 72h13v9H33z" fill="#94a3b8" />
          <path d="M18 75h13v2H18zM33 75h13v2H33z" fill="#e2e8f0" />
        }
        @default {
          <path d="M19 74h11v5a4 4 0 0 1-4 4h-7v-9ZM34 74h11v9h-7a4 4 0 0 1-4-4v-5Z" fill="#1f2937" />
        }
      }

      <!-- Traje / torso -->
      @switch (avatar().outfit) {
        @case ('mage') {
          <path d="M14 30h36l6 46H8l6-46Z" [attr.fill]="outfit().main" />
          <path d="M24 30h16l2 12H22l2-12Z" [attr.fill]="outfit().accent" fill-opacity=".85" />
          <path d="M8 76h48v4H8z" [attr.fill]="outfit().dark" />
        }
        @case ('armor') {
          <path d="M17 30h30l4 30H13l4-30Z" [attr.fill]="outfit().main" />
          <path d="M17 30h30l2 8H15l2-8Z" [attr.fill]="outfit().accent" fill-opacity=".8" />
          <path d="M25 42h14v3H25zM28 52h8v3h-8z" [attr.fill]="outfit().dark" />
          <path d="M21 60h22v5H21z" [attr.fill]="outfit().dark" />
        }
        @case ('royal') {
          <path d="M8 32h48l-5 48H13L8 32Z" [attr.fill]="outfit().dark" />
          <path d="M18 30h28l4 42H14l4-42Z" [attr.fill]="outfit().main" />
          <path d="M27 30h10v12H27z" [attr.fill]="outfit().accent" />
        }
        @case ('elemental') {
          <path d="M17 30h30l5 44H12l5-44Z" [attr.fill]="outfit().main" />
          <path d="M32 34c6 6 6 13 0 19-6-6-6-13 0-19Z" [attr.fill]="outfit().accent" fill-opacity=".8" />
          <path d="M12 70h40v5H12z" [attr.fill]="outfit().dark" />
        }
        @case ('tunic') {
          <path d="M18 30h28l4 34H14l4-34Z" [attr.fill]="outfit().main" />
          <path d="M32 32v32" stroke="#ffffff" stroke-opacity=".18" stroke-width="2" />
          <path d="M18 42h28v4H18z" [attr.fill]="outfit().accent" />
          <path d="M14 62h36v5H14z" [attr.fill]="outfit().dark" />
        }
        @default {
          <path d="M18 30h28l3 32H15l3-32Z" [attr.fill]="outfit().main" />
          <path d="M19 30 14 42l6 4 4-16M45 30l5 12-6 4-4-16" [attr.fill]="outfit().dark" />
          <path d="M15 60h34v6H15z" [attr.fill]="outfit().dark" />
          <path d="M30 30h4v30h-4z" [attr.fill]="outfit().accent" fill-opacity=".65" />
        }
      }

      <!-- Brazos -->
      <rect
        x="8"
        y="33"
        width="8"
        height="22"
        rx="4"
        [attr.fill]="avatar().outfit === 'armor' ? outfit().main : outfit().dark"
      />
      <rect
        x="48"
        y="33"
        width="8"
        height="22"
        rx="4"
        [attr.fill]="avatar().outfit === 'armor' ? outfit().main : outfit().dark"
      />
      <circle cx="12" cy="56" r="4" [attr.fill]="options().skin" />
      <circle cx="52" cy="56" r="4" [attr.fill]="options().skin" />

      <!-- Cuello y cabeza -->
      <rect x="28" y="28" width="8" height="5" rx="2" [attr.fill]="options().skinDark" />

      @if (avatar().hairStyle === 'long') {
        <path d="M17 22c0-9 7-15 15-15s15 6 15 15v22c-4 3-8 4-15 4s-11-1-15-4V22Z" [attr.fill]="options().hair" />
      }

      <ellipse cx="32" cy="19" rx="12.5" ry="13" [attr.fill]="options().skin" />
      <circle cx="19" cy="20" r="2.6" [attr.fill]="options().skin" />
      <circle cx="45" cy="20" r="2.6" [attr.fill]="options().skin" />

      <!-- Pelo -->
      @switch (avatar().hairStyle) {
        @case ('bald') {}
        @case ('spiky') {
          <path
            d="M19 16 21 5l5 7 4-9 5 9 6-7 2 12c-6-3-17-3-24 0v-1Z"
            [attr.fill]="options().hair"
          />
        }
        @case ('ponytail') {
          <path d="M20 17c1-8 6-11 12-11s11 3 12 11c-5-4-19-4-24 0Z" [attr.fill]="options().hair" />
          <path d="M44 15c7 2 9 10 6 19-5-4-8-9-8-14l2-5Z" [attr.fill]="options().hair" />
        }
        @case ('bob') {
          <path
            d="M18 22c0-10 6-16 14-16s14 6 14 16v9c-3 1-5 0-5-3v-6c-5-4-13-4-18 0v6c0 3-2 4-5 3v-9Z"
            [attr.fill]="options().hair"
          />
        }
        @case ('long') {
          <path
            d="M19 21c0-9 5-15 13-15s13 6 13 15c-4-5-8-6-13-6s-9 1-13 6Z"
            [attr.fill]="options().hair"
          />
          <path d="M20 10c4-7 18-7 23 0-5-1-19-1-23 0Z" [attr.fill]="options().hair" />
        }
        @default {
          <path
            d="M19 19c0-8 5-13 13-13s13 5 13 13c-4-4-7-5-13-5s-9 1-13 5Z"
            [attr.fill]="options().hair"
          />
        }
      }

      <!-- Cara -->
      <circle cx="27" cy="20" r="1.6" fill="#1f2937" />
      <circle cx="37" cy="20" r="1.6" fill="#1f2937" />
      <path d="M28.5 26.5c2 1.4 5 1.4 7 0" stroke="#7f1d1d" stroke-width="1.4" stroke-linecap="round" />
      @if (avatar().sex === 'female') {
        <path d="M24 17.5c1.5-.8 3-.8 4.5 0M35.5 17.5c1.5-.8 3-.8 4.5 0" stroke="#3f2a1d" stroke-width="1" stroke-linecap="round" />
      }
    </svg>
  `,
})
export class PlayerAvatarComponent {
  readonly avatar = input<AvatarConfig>(DEFAULT_AVATAR);
  readonly size = input(64);
  readonly label = input('');

  protected readonly options = computed(() => {
    const skin = AVATAR_SKIN_PALETTE[this.avatar().skinTone];
    return {
      skin,
      skinDark: skin,
      hair: AVATAR_HAIR_PALETTE[this.avatar().hairColor],
    };
  });

  protected readonly outfit = computed(() => AVATAR_OUTFIT_PALETTE[this.avatar().outfit]);
}

import { Component, computed, input } from '@angular/core';
import {
  AVATAR_HAIR_PALETTE,
  AVATAR_OUTFIT_PALETTE,
  AVATAR_SKIN_PALETTE,
  DEFAULT_AVATAR,
  type AvatarConfig,
} from '@shared/index';

let avatarInstance = 0;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const value = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixColor(hex: string, target: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const mix = (a: number, bValue: number) => Math.round(a + (bValue - a) * amount);
  return `rgb(${mix(r, target[0])}, ${mix(g, target[1])}, ${mix(b, target[2])})`;
}

const lighten = (hex: string, amount: number): string => mixColor(hex, [255, 255, 255], amount);
const darken = (hex: string, amount: number): string => mixColor(hex, [0, 0, 0], amount);

@Component({
  selector: 'app-player-avatar',
  standalone: true,
  template: `
    <svg
      viewBox="0 0 120 160"
      fill="none"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'"
      [style.width.px]="size()"
      [style.height.px]="size() * 1.3333"
    >
      <defs>
        <linearGradient [attr.id]="'skin-' + uid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" [attr.stop-color]="c().skinLight" />
          <stop offset=".55" [attr.stop-color]="c().skin" />
          <stop offset="1" [attr.stop-color]="c().skinDark" />
        </linearGradient>
        <linearGradient [attr.id]="'hair-' + uid" x1="0" y1="0" x2=".8" y2="1">
          <stop offset="0" [attr.stop-color]="c().hairLight" />
          <stop offset=".5" [attr.stop-color]="c().hair" />
          <stop offset="1" [attr.stop-color]="c().hairDark" />
        </linearGradient>
        <linearGradient [attr.id]="'outfit-' + uid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" [attr.stop-color]="c().outfit.light" />
          <stop offset=".55" [attr.stop-color]="c().outfit.main" />
          <stop offset="1" [attr.stop-color]="c().outfit.dark" />
        </linearGradient>
        <linearGradient [attr.id]="'metal-' + uid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f8fafc" />
          <stop offset=".42" stop-color="#94a3b8" />
          <stop offset="1" stop-color="#334155" />
        </linearGradient>
        <radialGradient [attr.id]="'glow-' + uid" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".95" />
          <stop offset="1" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Sombra -->
      <ellipse cx="60" cy="153" rx="33" ry="5.5" fill="#000000" opacity=".35" />

      <!-- Capa trasera -->
      @if (avatar().outfit === 'royal') {
        <path d="M35 58 C16 76 14 118 24 145 L96 145 C106 118 104 76 85 58 Z" [attr.fill]="c().outfit.dark" />
        <path d="M35 58 C22 78 20 114 27 138 L36 138 C30 110 32 80 43 62 Z" [attr.fill]="c().outfit.main" opacity=".7" />
        <path d="M85 58 C98 78 100 114 93 138 L84 138 C90 110 88 80 77 62 Z" [attr.fill]="c().outfit.main" opacity=".7" />
      } @else if (avatar().outfit === 'traveler') {
        <path d="M36 58 C20 70 18 102 27 122 L93 122 C102 102 100 70 84 58 Z" [attr.fill]="c().outfit.dark" opacity=".92" />
        <path d="M36 58 C25 72 23 100 30 118 L39 118 C33 98 35 76 45 62 Z" [attr.fill]="c().outfit.main" opacity=".55" />
      } @else if (avatar().outfit === 'mage') {
        <path d="M34 60 C22 76 20 102 26 120 L94 120 C100 102 98 76 86 60 Z" [attr.fill]="c().outfit.dark" opacity=".75" />
      }

      <!-- Pelo trasero -->
      @if (avatar().hairStyle === 'long') {
        <path d="M35 38 C28 56 28 80 36 98 L48 98 C42 78 42 54 46 36 Z" [attr.fill]="c().hairDark" />
        <path d="M85 38 C92 56 92 80 84 98 L72 98 C78 78 78 54 74 36 Z" [attr.fill]="c().hairDark" />
      } @else if (avatar().hairStyle === 'ponytail') {
        <path d="M78 26 C94 30 100 50 94 76 C90 66 84 58 78 54 C84 46 84 36 78 26 Z" [attr.fill]="c().hairDark" />
        <path d="M80 30 C91 36 94 50 91 66 C88 58 84 52 80 48 Z" [attr.fill]="c().hair" opacity=".8" />
      } @else if (avatar().hairStyle === 'bob') {
        <path d="M34 38 C32 54 34 68 42 76 L50 76 C44 64 43 50 46 34 Z" [attr.fill]="c().hairDark" />
        <path d="M86 38 C88 54 86 68 78 76 L70 76 C76 64 77 50 74 34 Z" [attr.fill]="c().hairDark" />
      }

      <!-- Piernas -->
      <path d="M42 108 C42 122 41 132 40 140 L55 140 C55 130 56 120 56 108 Z" [attr.fill]="c().outfit.dark" />
      <path d="M78 108 C78 122 79 132 80 140 L65 140 C65 130 64 120 64 108 Z" [attr.fill]="c().outfit.dark" />
      <path d="M44 110 C44 122 43 130 43 136 L47 136 C47 128 48 120 48 110 Z" fill="#ffffff" opacity=".08" />
      <path d="M76 110 C76 122 77 130 77 136 L73 136 C73 128 72 120 72 110 Z" fill="#ffffff" opacity=".08" />

      <!-- Zapatos -->
      @switch (avatar().shoes) {
        @case ('boots') {
          <g>
            <path d="M40 129 C40 127 42 126 45 126 L55 126 C57 126 58 128 58 131 L58 144 C58 147 56 149 53 149 L35 149 C31 149 30 145 33 142 L40 137 Z" [attr.fill]="c().shoeMain" />
            <path d="M40 129 L58 129 L58 134 L40 134 Z" [attr.fill]="c().shoeLight" />
            <path d="M34 146 L58 146 L58 149 L34 149 Z" fill="#1c120b" />
            <path d="M48 134 L55 134 M48 137 L55 137" stroke="#e8d9c4" stroke-width="1.4" stroke-linecap="round" opacity=".7" />
            <g transform="translate(120 0) scale(-1 1)">
              <path d="M40 129 C40 127 42 126 45 126 L55 126 C57 126 58 128 58 131 L58 144 C58 147 56 149 53 149 L35 149 C31 149 30 145 33 142 L40 137 Z" [attr.fill]="c().shoeMain" />
              <path d="M40 129 L58 129 L58 134 L40 134 Z" [attr.fill]="c().shoeLight" />
              <path d="M34 146 L58 146 L58 149 L34 149 Z" fill="#1c120b" />
              <path d="M48 134 L55 134 M48 137 L55 137" stroke="#e8d9c4" stroke-width="1.4" stroke-linecap="round" opacity=".7" />
            </g>
          </g>
        }
        @case ('sandals') {
          <g>
            <path d="M38 142 C38 139 41 138 44 138 L56 138 C58 138 59 140 59 142 L58 148 C58 150 55 151 52 151 L37 151 C34 151 33 148 35 146 Z" [attr.fill]="c().skin" />
            <path d="M39 141 L57 143 M39 146 L56 146 M47 139 L48 150" stroke="#7c4a24" stroke-width="2.2" stroke-linecap="round" />
            <path d="M35 150 L58 150" stroke="#3b2414" stroke-width="2" stroke-linecap="round" />
            <g transform="translate(120 0) scale(-1 1)">
              <path d="M38 142 C38 139 41 138 44 138 L56 138 C58 138 59 140 59 142 L58 148 C58 150 55 151 52 151 L37 151 C34 151 33 148 35 146 Z" [attr.fill]="c().skin" />
              <path d="M39 141 L57 143 M39 146 L56 146 M47 139 L48 150" stroke="#7c4a24" stroke-width="2.2" stroke-linecap="round" />
              <path d="M35 150 L58 150" stroke="#3b2414" stroke-width="2" stroke-linecap="round" />
            </g>
          </g>
        }
        @case ('greaves') {
          <g>
            <path d="M41 126 L58 126 L58 147 L41 147 Z" [attr.fill]="'url(#metal-' + uid + ')'" />
            <path d="M41 133 L58 133 M41 139 L58 139" stroke="#f8fafc" stroke-width="1" opacity=".5" />
            <path d="M41 145 L58 145 L58 149 L41 149 Z" fill="#334155" />
            <circle cx="45" cy="129" r="1.2" fill="#f8fafc" opacity=".8" />
            <circle cx="54" cy="129" r="1.2" fill="#f8fafc" opacity=".8" />
            <g transform="translate(120 0) scale(-1 1)">
              <path d="M41 126 L58 126 L58 147 L41 147 Z" [attr.fill]="'url(#metal-' + uid + ')'" />
              <path d="M41 133 L58 133 M41 139 L58 139" stroke="#f8fafc" stroke-width="1" opacity=".5" />
              <path d="M41 145 L58 145 L58 149 L41 149 Z" fill="#334155" />
              <circle cx="45" cy="129" r="1.2" fill="#f8fafc" opacity=".8" />
              <circle cx="54" cy="129" r="1.2" fill="#f8fafc" opacity=".8" />
            </g>
          </g>
        }
        @default {
          <g>
            <path d="M40 137 C40 134 43 133 46 133 L56 133 C58 133 59 135 59 138 L58 147 C58 150 55 151 52 151 L38 151 C34 151 33 148 35 145 Z" [attr.fill]="c().shoeMain" />
            <path d="M34 148 L58 148 L58 151 L35 151 Z" fill="#0f172a" />
            <path d="M43 136 L54 136" stroke="#ffffff" stroke-width="1.2" opacity=".25" stroke-linecap="round" />
            <g transform="translate(120 0) scale(-1 1)">
              <path d="M40 137 C40 134 43 133 46 133 L56 133 C58 133 59 135 59 138 L58 147 C58 150 55 151 52 151 L38 151 C34 151 33 148 35 145 Z" [attr.fill]="c().shoeMain" />
              <path d="M34 148 L58 148 L58 151 L35 151 Z" fill="#0f172a" />
              <path d="M43 136 L54 136" stroke="#ffffff" stroke-width="1.2" opacity=".25" stroke-linecap="round" />
            </g>
          </g>
        }
      }

      <!-- Torso y brazos -->
      <g [attr.transform]="'translate(60 0) scale(' + bodyScale() + ' 1) translate(-60 0)'">
        <!-- Brazos -->
        <path d="M35 60 C26 64 21 78 20 94 C20 100 23 104 28 104 C33 104 36 100 37 94 L40 74 Z" [attr.fill]="c().outfit.dark" />
        <path d="M35 60 C28 66 24 78 23 90 C26 82 31 72 39 66 Z" [attr.fill]="c().outfit.light" opacity=".45" />
        <circle cx="27" cy="106" r="6.5" [attr.fill]="'url(#skin-' + uid + ')'" />
        <g transform="translate(120 0) scale(-1 1)">
          <path d="M35 60 C26 64 21 78 20 94 C20 100 23 104 28 104 C33 104 36 100 37 94 L40 74 Z" [attr.fill]="c().outfit.dark" />
          <path d="M35 60 C28 66 24 78 23 90 C26 82 31 72 39 66 Z" [attr.fill]="c().outfit.light" opacity=".45" />
          <circle cx="27" cy="106" r="6.5" [attr.fill]="'url(#skin-' + uid + ')'" />
        </g>

        <!-- Traje -->
        @switch (avatar().outfit) {
          @case ('mage') {
            <path d="M37 55 C34 78 32 108 27 139 L93 139 C88 108 86 78 83 55 C76 49 68 47 60 47 C52 47 44 49 37 55 Z" [attr.fill]="'url(#outfit-' + uid + ')'" />
            <path d="M38 56 C32 66 28 82 27 98 L34 101 C36 84 39 69 45 60 Z" [attr.fill]="c().outfit.dark" opacity=".85" />
            <path d="M82 56 C88 66 92 82 93 98 L86 101 C84 84 81 69 75 60 Z" [attr.fill]="c().outfit.dark" opacity=".85" />
            <path d="M39 56 L60 66 L81 56 L75 49 L60 56 L45 49 Z" [attr.fill]="c().outfit.accent" opacity=".9" />
            <path d="M47 82 C38 90 37 104 44 112 L76 112 C83 104 82 90 73 82 Z" [attr.fill]="c().outfit.dark" opacity=".45" />
            <path d="M32 136 L88 136" [attr.stroke]="c().outfit.accent" stroke-width="3" opacity=".8" />
            <circle cx="60" cy="94" r="8" [attr.fill]="c().outfit.dark" />
            <circle cx="60" cy="94" r="4.5" [attr.fill]="c().outfit.accent" />
            <circle cx="60" cy="94" r="9" fill="none" [attr.stroke]="c().outfit.accent" stroke-width="1.2" opacity=".7" />
          }
          @case ('armor') {
            <path d="M37 55 C34 70 34 88 37 104 L83 104 C86 88 86 70 83 55 C76 49 68 47 60 47 C52 47 44 49 37 55 Z" [attr.fill]="'url(#metal-' + uid + ')'" />
            <path d="M40 56 C36 66 36 80 38 92 L47 92 C45 78 45 66 48 56 Z" fill="#ffffff" opacity=".22" />
            <path d="M60 52 L60 102" stroke="#1e293b" stroke-width="2" opacity=".55" />
            <path d="M42 70 L78 70" stroke="#e2e8f0" stroke-width="2" opacity=".6" />
            <path d="M40 103 L80 103 L82 113 L38 113 Z" [attr.fill]="c().outfit.dark" />
            <rect x="55" y="103" width="10" height="10" rx="2" [attr.fill]="c().outfit.accent" />
            <ellipse cx="34" cy="59" rx="10" ry="7" [attr.fill]="'url(#metal-' + uid + ')'" />
            <ellipse cx="86" cy="59" rx="10" ry="7" [attr.fill]="'url(#metal-' + uid + ')'" />
            <ellipse cx="34" cy="57" rx="6" ry="3" fill="#ffffff" opacity=".3" />
            <ellipse cx="86" cy="57" rx="6" ry="3" fill="#ffffff" opacity=".3" />
            <circle cx="43" cy="62" r="1.2" fill="#f8fafc" />
            <circle cx="77" cy="62" r="1.2" fill="#f8fafc" />
            <path d="M48 80 L60 92 L72 80" fill="none" [attr.stroke]="c().outfit.accent" stroke-width="2.2" stroke-linecap="round" />
          }
          @case ('royal') {
            <path d="M38 55 C35 72 35 92 38 112 L82 112 C85 92 85 72 82 55 C76 49 68 47 60 47 C52 47 44 49 38 55 Z" [attr.fill]="'url(#outfit-' + uid + ')'" />
            <path d="M40 55 L60 66 L80 55" fill="none" [attr.stroke]="c().outfit.accent" stroke-width="3" stroke-linecap="round" />
            <path d="M40 108 L80 108 L82 116 L38 116 Z" [attr.fill]="c().outfit.dark" />
            <path d="M37 55 L30 63 L36 68 L43 59 Z" [attr.fill]="c().outfit.accent" />
            <path d="M83 55 L90 63 L84 68 L77 59 Z" [attr.fill]="c().outfit.accent" />
            <circle cx="60" cy="83" r="7" [attr.fill]="c().outfit.accent" />
            <circle cx="60" cy="83" r="4" [attr.fill]="c().outfit.dark" />
            <path d="M49 66 L60 108 L71 66" fill="none" stroke="#ffffff" stroke-width="1" opacity=".25" />
          }
          @case ('traveler') {
            <path d="M38 55 C35 72 35 94 38 112 L82 112 C85 94 85 72 82 55 C76 49 68 47 60 47 C52 47 44 49 38 55 Z" [attr.fill]="'url(#outfit-' + uid + ')'" />
            <path d="M40 56 C47 50 73 50 80 56 L78 70 C70 64 50 64 42 70 Z" [attr.fill]="c().outfit.accent" opacity=".85" />
            <path d="M41 66 L76 108" [attr.stroke]="c().outfit.dark" stroke-width="5" stroke-linecap="round" />
            <path d="M41 66 L76 108" stroke="#f8fafc" stroke-width="1.2" stroke-dasharray="3 4" opacity=".35" />
            <path d="M40 96 L81 96 L82 106 L39 106 Z" [attr.fill]="c().outfit.dark" />
            <rect x="70" y="98" width="15" height="16" rx="4" [attr.fill]="c().outfit.dark" stroke="#000000" stroke-opacity=".3" />
            <path d="M72 98 L83 98" [attr.stroke]="c().outfit.accent" stroke-width="1.8" />
          }
          @case ('elemental') {
            <path d="M38 55 C35 72 35 94 38 114 L82 114 C85 94 85 72 82 55 C76 49 68 47 60 47 C52 47 44 49 38 55 Z" [attr.fill]="'url(#outfit-' + uid + ')'" />
            <path d="M38 112 L82 112 L84 121 L36 121 Z" [attr.fill]="c().outfit.dark" />
            <circle cx="60" cy="88" r="13" [attr.fill]="'url(#glow-' + uid + ')'" opacity=".45" />
            <path d="M60 72 C70 82 70 94 60 104 C50 94 50 82 60 72 Z" [attr.fill]="c().outfit.accent" opacity=".9" />
            <path d="M60 78 C65 84 65 92 60 98 C55 92 55 84 60 78 Z" fill="#ffffff" opacity=".55" />
            <path d="M39 58 C45 52 52 50 60 50" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".35" />
            <path d="M81 58 C75 52 68 50 60 50" fill="none" stroke="#ffffff" stroke-width="1.4" opacity=".25" />
            <path d="M43 62 L43 104 M77 62 L77 104" [attr.stroke]="c().outfit.accent" stroke-width="1.4" opacity=".55" />
          }
          @default {
            <path d="M38 55 C35 72 35 94 38 114 L82 114 C85 94 85 72 82 55 C76 49 68 47 60 47 C52 47 44 49 38 55 Z" [attr.fill]="'url(#outfit-' + uid + ')'" />
            <path d="M43 54 L60 68 L77 54 L71 49 L60 59 L49 49 Z" [attr.fill]="c().outfit.light" opacity=".7" />
            <path d="M60 64 L60 110" stroke="#ffffff" stroke-width="1.2" opacity=".2" />
            <path d="M39 86 L81 86 L81 94 L39 94 Z" [attr.fill]="c().outfit.accent" />
            <rect x="55" y="84" width="10" height="12" rx="2" [attr.fill]="c().outfit.dark" />
            <path d="M37 112 L83 112 L84 118 L36 118 Z" [attr.fill]="c().outfit.dark" />
            <path d="M44 100 L44 110 M52 102 L52 110" [attr.stroke]="c().outfit.dark" stroke-width="1" opacity=".45" />
          }
        }
      </g>

      <!-- Cuello -->
      <path d="M52 57 C56 63 64 63 68 57 L68 67 L52 67 Z" [attr.fill]="c().skinDark" />
      <path d="M54 58 C57 62 63 62 66 58 L66 63 C63 66 57 66 54 63 Z" [attr.fill]="c().skin" opacity=".7" />

      <!-- Cabeza -->
      <ellipse cx="37.5" cy="42" rx="4.2" ry="5.5" [attr.fill]="c().skin" />
      <ellipse cx="82.5" cy="42" rx="4.2" ry="5.5" [attr.fill]="c().skin" />
      <path
        d="M60 14 C74 14 82 24 82 39 C82 53 73 66 60 66 C47 66 38 53 38 39 C38 24 46 14 60 14 Z"
        [attr.fill]="'url(#skin-' + uid + ')'"
      />
      <path d="M60 16 C49 16 42 24 41 36 C46 27 53 22 60 22 C67 22 74 27 79 36 C78 24 71 16 60 16 Z" fill="#ffffff" opacity=".16" />
      <ellipse cx="47" cy="50" rx="5.5" ry="3" fill="#e11d48" opacity=".12" />
      <ellipse cx="73" cy="50" rx="5.5" ry="3" fill="#e11d48" opacity=".12" />

      <!-- Pelo frontal -->
      @switch (avatar().hairStyle) {
        @case ('bald') {
          <path d="M47 24 C52 18 61 17 67 20 C60 19 53 21 48 27 Z" fill="#ffffff" opacity=".35" />
        }
        @case ('short') {
          <path d="M37 39 C35 24 45 12 60 12 C75 12 85 24 83 39 C80 30 74 25 66 23 C57 27 46 29 41 39 L40 46 C38 45 37 42 37 39 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M45 22 C51 16 61 14 69 17 C61 16 52 18 46 25 Z" [attr.fill]="c().hairLight" opacity=".6" />
          <path d="M63 22 C72 23 78 28 81 36 C77 30 71 26 64 25 Z" [attr.fill]="c().hairDark" opacity=".55" />
        }
        @case ('long') {
          <path d="M37 40 C35 24 45 11 60 11 C75 11 85 24 83 40 C80 31 74 26 66 24 C57 28 46 30 41 40 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M40 34 C41 49 42 64 49 77 C44 62 44 47 46 34 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M80 34 C79 49 78 64 71 77 C76 62 76 47 74 34 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M45 22 C51 15 62 13 70 16 C61 15 52 18 46 25 Z" [attr.fill]="c().hairLight" opacity=".55" />
          <path d="M42 38 C43 50 44 62 47 72 M78 38 C77 50 76 62 73 72" stroke="#ffffff" stroke-width="1" opacity=".15" />
        }
        @case ('ponytail') {
          <path d="M37 39 C35 23 45 12 60 12 C75 12 85 23 83 39 C79 31 73 26 65 24 C56 27 46 30 41 39 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M72 16 C80 15 88 20 91 28 C86 24 80 22 74 23 Z" [attr.fill]="c().hairDark" />
          <path d="M45 22 C51 16 61 14 69 17 C61 16 52 18 46 25 Z" [attr.fill]="c().hairLight" opacity=".55" />
          <circle cx="74" cy="24" r="3.2" [attr.fill]="c().outfit.accent" />
        }
        @case ('spiky') {
          <path
            d="M37 40 L39 22 L45 28 L47 12 L54 22 L60 8 L66 21 L73 11 L75 26 L82 21 L83 40 C78 31 72 27 64 25 C55 28 46 31 41 40 Z"
            [attr.fill]="'url(#hair-' + uid + ')'"
          />
          <path d="M47 13 L54 23 L60 9 L62 22 C54 23 48 26 43 34 Z" [attr.fill]="c().hairLight" opacity=".4" />
          <path d="M70 13 L74 26 L80 22 L82 38 C77 30 72 27 66 25 Z" [attr.fill]="c().hairDark" opacity=".45" />
        }
        @case ('bob') {
          <path d="M36 41 C34 24 45 12 60 12 C75 12 86 24 84 41 L83 54 C80 57 76 56 75 52 L76 39 C70 32 49 32 44 39 L45 52 C44 56 40 57 37 54 Z" [attr.fill]="'url(#hair-' + uid + ')'" />
          <path d="M44 22 C50 16 61 14 70 17 C61 16 52 18 46 25 Z" [attr.fill]="c().hairLight" opacity=".55" />
          <path d="M37 42 C37 47 38 51 40 53 M83 42 C83 47 82 51 80 53" stroke="#ffffff" stroke-width="1" opacity=".18" />
        }
        @case ('curly') {
          <g [attr.fill]="'url(#hair-' + uid + ')'">
            <circle cx="36" cy="31" r="9" />
            <circle cx="84" cy="31" r="9" />
            <circle cx="33" cy="43" r="8" />
            <circle cx="87" cy="43" r="8" />
            <circle cx="36" cy="55" r="7" />
            <circle cx="84" cy="55" r="7" />
            <circle cx="42" cy="64" r="5.5" />
            <circle cx="78" cy="64" r="5.5" />
            <circle cx="44" cy="19" r="8.5" />
            <circle cx="60" cy="14" r="9.5" />
            <circle cx="76" cy="19" r="8.5" />
            <circle cx="53" cy="23" r="7" />
            <circle cx="67" cy="23" r="7" />
            <circle cx="60" cy="24" r="6.5" />
            <circle cx="44" cy="29" r="4.8" />
            <circle cx="76" cy="29" r="4.8" />
            <path d="M38 38 C42 32 50 31 55 34 C52 39 44 42 38 38 Z" />
            <path d="M82 38 C78 32 70 31 65 34 C68 39 76 42 82 38 Z" />
          </g>
          <g fill="none" stroke-linecap="round">
            <path d="M38 20 C42 14 50 13 55 16" [attr.stroke]="c().hairLight" stroke-width="1.8" opacity=".6" />
            <path d="M55 11 C61 8 68 10 72 14" [attr.stroke]="c().hairLight" stroke-width="1.8" opacity=".55" />
            <path d="M78 15 C84 18 88 23 88 29" [attr.stroke]="c().hairLight" stroke-width="1.6" opacity=".45" />
            <path d="M32 33 C30 38 31 44 34 48" [attr.stroke]="c().hairLight" stroke-width="1.5" opacity=".45" />
            <path d="M42 22 C46 19 51 19 55 21 M64 17 C69 15 74 17 77 20" [attr.stroke]="c().hairDark" stroke-width="1.4" opacity=".45" />
            <path d="M36 58 C38 62 42 64 46 63 M84 58 C82 62 78 64 74 63" [attr.stroke]="c().hairDark" stroke-width="1.4" opacity=".4" />
          </g>
          <g [attr.fill]="c().hairLight" opacity=".38">
            <circle cx="32" cy="29" r="2.2" />
            <circle cx="43" cy="16" r="2.6" />
            <circle cx="57" cy="11" r="2.8" />
            <circle cx="72" cy="16" r="2.4" />
            <circle cx="30" cy="42" r="2" />
            <circle cx="34" cy="54" r="1.8" />
          </g>
        }
      }

      <!-- Cejas y ojos -->
      @if (avatar().sex === 'female') {
        <path d="M44 36.5 C47 34.5 51 34.5 54 36" stroke="#3b2a1f" stroke-width="1.5" stroke-linecap="round" />
        <path d="M66 36 C69 34.5 73 34.5 76 36.5" stroke="#3b2a1f" stroke-width="1.5" stroke-linecap="round" />
      } @else {
        <path d="M44 36 C47 34 51 34 54 35.5" stroke="#3b2a1f" stroke-width="1.8" stroke-linecap="round" />
        <path d="M66 35.5 C69 34 73 34 76 36" stroke="#3b2a1f" stroke-width="1.8" stroke-linecap="round" />
      }
      <ellipse cx="49" cy="42.5" rx="4.4" ry="3.4" fill="#ffffff" opacity=".92" />
      <ellipse cx="71" cy="42.5" rx="4.4" ry="3.4" fill="#ffffff" opacity=".92" />
      <circle cx="49.5" cy="42.6" r="2.3" fill="#3b2a1f" />
      <circle cx="70.5" cy="42.6" r="2.3" fill="#3b2a1f" />
      <circle cx="48.7" cy="41.7" r=".9" fill="#ffffff" />
      <circle cx="69.7" cy="41.7" r=".9" fill="#ffffff" />
      @if (avatar().sex === 'female') {
        <path d="M44.5 41 L42.8 39.5 M75.5 41 L77.2 39.5" stroke="#3b2a1f" stroke-width="1.1" stroke-linecap="round" />
      }
      <path d="M60 44.5 C61.5 47 61.5 49 59.5 50" stroke="#8a5a3c" stroke-width="1.2" stroke-linecap="round" opacity=".65" />
      <path d="M54.5 54.5 C57.5 56.8 62.5 56.8 65.5 54.5" stroke="#9f3b3b" stroke-width="1.8" stroke-linecap="round" />
      @if (avatar().sex === 'female') {
        <path d="M55 56.2 C58 57.8 62 57.8 65 56.2" stroke="#fda4af" stroke-width=".9" stroke-linecap="round" opacity=".65" />
      }
    </svg>
  `,
})
export class PlayerAvatarComponent {
  readonly avatar = input<AvatarConfig>(DEFAULT_AVATAR);
  readonly size = input(64);
  readonly label = input('');

  protected readonly uid = `pa${++avatarInstance}`;

  protected readonly bodyScale = computed(() => {
    switch (this.avatar().sex) {
      case 'male':
        return 1.07;
      case 'female':
        return 0.94;
      default:
        return 1;
    }
  });

  protected readonly c = computed(() => {
    const skin = AVATAR_SKIN_PALETTE[this.avatar().skinTone];
    const hair = AVATAR_HAIR_PALETTE[this.avatar().hairColor];
    const outfit = AVATAR_OUTFIT_PALETTE[this.avatar().outfit];
    const shoes = this.avatar().shoes;
    return {
      skin,
      skinLight: lighten(skin, 0.22),
      skinDark: darken(skin, 0.2),
      hair,
      hairLight: lighten(hair, 0.28),
      hairDark: darken(hair, 0.35),
      outfit: {
        main: outfit.main,
        dark: outfit.dark,
        accent: outfit.accent,
        light: lighten(outfit.main, 0.25),
      },
      shoeMain:
        shoes === 'boots'
          ? '#5b3a21'
          : shoes === 'greaves'
            ? '#64748b'
            : shoes === 'shoes'
              ? '#1f2937'
              : darken(skin, 0.05),
      shoeLight:
        shoes === 'boots'
          ? '#8a5a34'
          : shoes === 'greaves'
            ? '#e2e8f0'
            : '#3b4658',
    };
  });
}

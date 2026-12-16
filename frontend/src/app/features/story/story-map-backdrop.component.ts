import { Component } from '@angular/core';
import {
  STORY_MAP_PADDING_TOP,
  STORY_MAP_VIEW_HEIGHT,
  STORY_MAP_WIDTH,
  storyMapLinks,
} from './story-phases';

@Component({
  selector: 'app-story-map-backdrop',
  standalone: true,
  template: `
    <svg
      class="story-map__backdrop"
      [attr.viewBox]="viewBox"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sm-terrain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#132631" />
          <stop offset=".32" stop-color="#0e1d28" />
          <stop offset=".68" stop-color="#0c1722" />
          <stop offset="1" stop-color="#101522" />
        </linearGradient>
        <radialGradient id="sm-fire-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#f97316" stop-opacity=".2" />
          <stop offset="1" stop-color="#f97316" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="sm-water-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#38bdf8" stop-opacity=".17" />
          <stop offset="1" stop-color="#38bdf8" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="sm-earth-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#d97706" stop-opacity=".14" />
          <stop offset="1" stop-color="#d97706" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="sm-ice-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#7dd3fc" stop-opacity=".14" />
          <stop offset="1" stop-color="#7dd3fc" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="sm-water" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#2b8fb3" />
          <stop offset=".5" stop-color="#155d7d" />
          <stop offset="1" stop-color="#0a334d" />
        </linearGradient>
        <linearGradient id="sm-water-ice" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#67c7df" />
          <stop offset=".55" stop-color="#277b9b" />
          <stop offset="1" stop-color="#11405a" />
        </linearGradient>
        <linearGradient id="sm-mountain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#7c8da3" />
          <stop offset=".52" stop-color="#3c4a61" />
          <stop offset="1" stop-color="#1b2638" />
        </linearGradient>
        <linearGradient id="sm-mountain-dark" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#64748b" />
          <stop offset="1" stop-color="#161f30" />
        </linearGradient>
        <linearGradient id="sm-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".95" />
          <stop offset=".7" stop-color="#dbeafe" stop-opacity=".65" />
          <stop offset="1" stop-color="#bfdbfe" stop-opacity=".1" />
        </linearGradient>
        <linearGradient id="sm-hill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#22654a" stop-opacity=".5" />
          <stop offset="1" stop-color="#0f2921" stop-opacity=".08" />
        </linearGradient>
        <linearGradient id="sm-dune" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8a5a34" stop-opacity=".42" />
          <stop offset="1" stop-color="#4a2f1c" stop-opacity=".05" />
        </linearGradient>
        <linearGradient id="sm-cloud-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f8fafc" stop-opacity=".78" />
          <stop offset=".55" stop-color="#dbe4ee" stop-opacity=".5" />
          <stop offset="1" stop-color="#94a3b8" stop-opacity=".2" />
        </linearGradient>
        <linearGradient id="sm-cloud-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".7" />
          <stop offset="1" stop-color="#cbd5e1" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="sm-crystal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#a5f3fc" />
          <stop offset=".5" stop-color="#38bdf8" />
          <stop offset="1" stop-color="#6366f1" />
        </linearGradient>
        <radialGradient id="sm-tree-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#86efac" stop-opacity=".28" />
          <stop offset="1" stop-color="#86efac" stop-opacity="0" />
        </radialGradient>

        <g id="sm-pine">
          <rect x="-2" y="8" width="4" height="9" rx="1.2" fill="#2a1d14" />
          <path d="M0 -17 L9 1 L-9 1 Z" fill="#0f3d28" />
          <path d="M0 -10 L10 7 L-10 7 Z" fill="#155e3a" />
          <path d="M0 -12 L8 2 L2 0 Z" fill="#22c55e" opacity=".28" />
          <path d="M0 -16 L4 -6 L0 -5 L-4 -6 Z" fill="#86efac" opacity=".22" />
        </g>

        <g id="sm-mountain-peak">
          <ellipse cx="4" cy="2" rx="38" ry="5" fill="#050a14" opacity=".35" />
          <path d="M-38 0 L-10 -36 L-3 -29 L8 -48 L36 0 Z" fill="url(#sm-mountain)" />
          <path d="M8 -48 L36 0 L12 0 L4 -24 Z" fill="url(#sm-mountain-dark)" opacity=".85" />
          <path
            d="M-10 -36 L-3 -29 L2 -34 L8 -48 L14 -37 L9 -39 L5 -31 L-2 -33 Z"
            fill="url(#sm-snow)"
          />
          <path d="M-22 -14 L-14 -24 M-8 -8 L2 -22 M16 -12 L24 -4" stroke="#e2e8f0" stroke-width="1" opacity=".2" />
        </g>

        <g id="sm-cloud-shape">
          <path
            d="M-46 14 C-56 14 -62 7 -59 -2 C-57 -11 -47 -15 -38 -12 C-35 -26 -20 -33 -6 -27 C2 -37 20 -37 29 -26 C41 -30 54 -22 54 -9 C64 -8 70 1 66 9 C63 15 56 16 48 16 Z"
            fill="url(#sm-cloud-fill)"
            stroke="#e2e8f0"
            stroke-opacity=".28"
            stroke-width="1"
          />
          <path
            d="M-38 -12 C-33 -22 -20 -27 -7 -22 C0 -31 15 -32 24 -24 C31 -27 42 -24 47 -16"
            fill="none"
            stroke="url(#sm-cloud-rim)"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M-55 7 C-35 12 22 13 61 5 C58 12 52 16 46 16 L-44 16 C-49 16 -53 12 -55 7 Z"
            fill="#64748b"
            opacity=".22"
          />
          <path
            d="M-30 2 C-18 -2 -4 0 6 3 M18 1 C26 -2 36 -1 43 2"
            fill="none"
            stroke="#ffffff"
            stroke-width="1.2"
            stroke-linecap="round"
            opacity=".28"
          />
        </g>

        <g id="sm-house">
          <ellipse cx="0" cy="9" rx="10" ry="2.5" fill="#050a14" opacity=".4" />
          <path d="M-7 8 L-7 -1 L8 -1 L8 8 Z" fill="#4a3324" />
          <path d="M-11 0 L0 -9 L11 0 Z" fill="#8a5630" />
          <path d="M0 -9 L11 0 L4 0 Z" fill="#5c3820" opacity=".75" />
          <rect x="-3" y="3" width="5" height="5" rx=".6" fill="#fbbf24" opacity=".65" />
        </g>

        <g id="sm-ruin">
          <path d="M-12 10 L-12 -6 L-7 -6 L-7 2 L-2 2 L-2 -10 L3 -10 L3 3 L8 3 L8 -4 L12 -4 L12 10 Z" fill="#475569" />
          <path d="M-12 10 L12 10" stroke="#1e293b" stroke-width="2" />
          <path d="M-7 -6 L-7 -10 L-2 -10 L-2 -6 M3 -10 L3 -14 L8 -14 L8 -10" fill="none" stroke="#64748b" stroke-width="2" />
        </g>
      </defs>

      <!-- Terreno base -->
      <rect
        x="0"
        [attr.y]="-STORY_MAP_PADDING_TOP"
        [attr.width]="STORY_MAP_WIDTH"
        [attr.height]="STORY_MAP_VIEW_HEIGHT"
        fill="url(#sm-terrain)"
      />

      <!-- Zonas elementales -->
      <ellipse cx="320" cy="157" rx="240" ry="150" fill="url(#sm-fire-glow)" />
      <ellipse cx="505" cy="240" rx="170" ry="112" fill="url(#sm-water-glow)" />
      <ellipse cx="86" cy="688" rx="128" ry="92" fill="url(#sm-ice-glow)" />
      <ellipse cx="120" cy="455" rx="165" ry="125" fill="url(#sm-earth-glow)" />
      <ellipse cx="505" cy="520" rx="154" ry="120" fill="#a78bfa" opacity=".05" />
      <ellipse cx="140" cy="870" rx="136" ry="105" fill="#fde68a" opacity=".07" />
      <ellipse cx="505" cy="880" rx="140" ry="118" fill="#6366f1" opacity=".08" />
      <ellipse cx="320" cy="1076" rx="238" ry="105" fill="#c084fc" opacity=".1" />

      <!-- Colinas y mesetas -->
      <path
        d="M-24 246 C44 196 132 206 190 258 C242 304 246 356 192 386 C126 422 34 400 -24 356 Z"
        fill="url(#sm-hill)"
      />
      <path
        d="M-24 384 C48 350 132 360 182 400 C226 436 222 482 170 506 C104 536 26 516 -24 480 Z"
        fill="url(#sm-dune)"
      />
      <path
        d="M412 472 C472 438 566 442 668 496 L668 600 C588 584 500 590 438 548 C398 520 388 492 412 472 Z"
        fill="url(#sm-hill)"
        opacity=".72"
      />
      <path
        d="M-24 742 C48 702 124 708 178 752 C222 788 214 838 158 866 C88 900 16 878 -24 842 Z"
        fill="url(#sm-hill)"
        opacity=".6"
      />
      <path
        d="M386 832 C458 798 558 806 668 866 L668 962 C576 952 476 954 410 920 C370 900 360 850 386 832 Z"
        fill="#312e81"
        opacity=".16"
      />
      <path
        d="M190 1010 C254 986 366 988 446 1024 C510 1052 528 1084 500 1118 L172 1118 C152 1084 158 1028 190 1010 Z"
        fill="#4c1d95"
        opacity=".14"
      />

      <!-- Dunas -->
      <g fill="none" stroke="#d6a56f" stroke-width="1.4" stroke-linecap="round" opacity=".28">
        <path d="M8 436 C38 424 68 430 92 446" />
        <path d="M28 470 C56 460 82 464 102 478" />
        <path d="M-4 502 C26 492 50 496 72 508" />
        <path d="M52 414 C68 408 84 410 98 418" />
      </g>

      <!-- Lago superior derecho (independiente del río) -->
      <path
        d="M452 238 C456 208 488 194 522 197 C556 200 588 218 586 245 C584 272 552 289 512 288 C474 287 448 267 452 238 Z"
        fill="#082f49"
        opacity=".55"
        transform="translate(0 3)"
      />
      <path
        d="M452 238 C456 208 488 194 522 197 C556 200 588 218 586 245 C584 272 552 289 512 288 C474 287 448 267 452 238 Z"
        fill="url(#sm-water)"
      />
      <path
        d="M452 238 C456 208 488 194 522 197 C556 200 588 218 586 245 C584 272 552 289 512 288 C474 287 448 267 452 238 Z"
        fill="none"
        stroke="#a5f3fc"
        stroke-width="1.6"
        opacity=".42"
      />
      <path
        d="M470 238 C494 222 532 222 558 240 M462 258 C492 248 524 254 550 270 M486 279 C510 272 538 276 560 281"
        fill="none"
        stroke="#e0f2fe"
        stroke-width="1.4"
        stroke-linecap="round"
        opacity=".4"
      />
      <ellipse cx="496" cy="222" rx="18" ry="4" fill="#ffffff" opacity=".22" />

      <!-- Lago frío izquierdo -->
      <path
        d="M54 692 C58 665 82 650 112 653 C142 656 166 674 162 698 C158 721 132 735 101 733 C72 731 50 716 54 692 Z"
        fill="#082f49"
        opacity=".5"
        transform="translate(0 3)"
      />
      <path
        d="M54 692 C58 665 82 650 112 653 C142 656 166 674 162 698 C158 721 132 735 101 733 C72 731 50 716 54 692 Z"
        fill="url(#sm-water-ice)"
      />
      <path
        d="M54 692 C58 665 82 650 112 653 C142 656 166 674 162 698 C158 721 132 735 101 733 C72 731 50 716 54 692 Z"
        fill="none"
        stroke="#bae6fd"
        stroke-width="1.5"
        opacity=".45"
      />
      <path
        d="M70 688 C90 676 116 676 140 690 M74 709 C94 700 118 702 138 714 M96 662 C108 658 122 660 132 666"
        fill="none"
        stroke="#e0f2fe"
        stroke-width="1.2"
        stroke-linecap="round"
        opacity=".42"
      />
      <path d="M82 686 L102 676 L118 684 L104 695 Z" fill="#e0f2fe" opacity=".23" />

      <!-- Río lateral derecho, separado de los lagos -->
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path
          d="M630 760 C610 816 624 870 616 928 C608 988 630 1040 616 1104"
          stroke="#082f49"
          stroke-width="18"
          opacity=".55"
        />
        <path
          d="M630 760 C610 816 624 870 616 928 C608 988 630 1040 616 1104"
          stroke="#1a6a8c"
          stroke-width="11"
          opacity=".78"
        />
        <path
          d="M630 760 C610 816 624 870 616 928 C608 988 630 1040 616 1104"
          stroke="#a5f3fc"
          stroke-width="2"
          opacity=".5"
        />
        <path
          d="M628 784 C622 802 621 820 624 838 M617 900 C614 918 614 934 617 950 M613 1010 C611 1024 614 1038 617 1052"
          stroke="#e0f2fe"
          stroke-width="1.3"
          opacity=".48"
        />
      </g>

      <!-- Montañas -->
      <g opacity=".95">
        <use href="#sm-mountain-peak" transform="translate(58 324) scale(.92)" />
        <use href="#sm-mountain-peak" transform="translate(116 318) scale(1.22)" />
        <use href="#sm-mountain-peak" transform="translate(178 332) scale(.82)" />
        <use href="#sm-mountain-peak" transform="translate(220 340) scale(.54)" />
        <use href="#sm-mountain-peak" transform="translate(520 668) scale(1.05)" />
        <use href="#sm-mountain-peak" transform="translate(572 682) scale(.86)" />
        <use href="#sm-mountain-peak" transform="translate(474 684) scale(.7)" />
        <use href="#sm-mountain-peak" transform="translate(66 1038) scale(.78)" />
        <use href="#sm-mountain-peak" transform="translate(108 1052) scale(.56)" />
      </g>

      <!-- Bosques -->
      <g opacity=".88">
        <use href="#sm-pine" transform="translate(42 188) scale(.9)" />
        <use href="#sm-pine" transform="translate(66 210) scale(1.12)" />
        <use href="#sm-pine" transform="translate(92 184) scale(.82)" />
        <use href="#sm-pine" transform="translate(118 212) scale(.96)" />
        <use href="#sm-pine" transform="translate(144 194) scale(.72)" />

        <use href="#sm-pine" transform="translate(54 594) scale(.88)" />
        <use href="#sm-pine" transform="translate(80 618) scale(1.06)" />
        <use href="#sm-pine" transform="translate(108 592) scale(.78)" />
        <use href="#sm-pine" transform="translate(132 616) scale(.68)" />

        <use href="#sm-pine" transform="translate(552 526) scale(.84)" />
        <use href="#sm-pine" transform="translate(578 548) scale(1.02)" />
        <use href="#sm-pine" transform="translate(604 524) scale(.74)" />

        <use href="#sm-pine" transform="translate(42 926) scale(.86)" />
        <use href="#sm-pine" transform="translate(68 950) scale(1.04)" />
        <use href="#sm-pine" transform="translate(95 922) scale(.78)" />
        <use href="#sm-pine" transform="translate(118 950) scale(.7)" />

        <use href="#sm-pine" transform="translate(530 904) scale(.84)" />
        <use href="#sm-pine" transform="translate(556 928) scale(1.04)" />
        <use href="#sm-pine" transform="translate(582 900) scale(.76)" />
      </g>

      <!-- Rocas y cristales -->
      <g>
        <path d="M222 242 L240 226 L258 236 L254 256 L232 258 Z" fill="#475569" />
        <path d="M240 226 L258 236 L247 246 Z" fill="#94a3b8" opacity=".6" />
        <path d="M378 226 L396 214 L414 226 L408 244 L386 246 Z" fill="#3f4a5c" />
        <path d="M396 214 L414 226 L402 234 Z" fill="#94a3b8" opacity=".5" />
        <path d="M548 610 L560 582 L572 608 L566 634 L552 634 Z" fill="#334155" />
        <path d="M560 582 L572 608 L562 616 Z" fill="#a5f3fc" opacity=".5" />
        <path d="M224 912 L238 892 L252 910 L246 932 L230 932 Z" fill="#3b4a5f" />
        <path d="M238 892 L252 910 L242 918 Z" fill="#e0f2fe" opacity=".4" />
        <path d="M404 946 L418 924 L434 944 L428 968 L410 968 Z" fill="#312e81" />
        <path d="M418 924 L434 944 L423 952 Z" fill="#c4b5fd" opacity=".55" />
        <g transform="translate(478 958)">
          <path d="M0 -18 L10 0 L0 20 L-10 0 Z" fill="url(#sm-crystal)" />
          <path d="M0 -18 L10 0 L0 3 Z" fill="#ffffff" opacity=".35" />
          <path d="M20 4 L26 14 L20 24 L14 14 Z" fill="url(#sm-crystal)" opacity=".8" />
          <path d="M-20 8 L-14 17 L-20 25 L-26 17 Z" fill="url(#sm-crystal)" opacity=".7" />
        </g>
        <g transform="translate(154 968)">
          <path d="M0 -16 L9 0 L0 17 L-9 0 Z" fill="url(#sm-crystal)" />
          <path d="M0 -16 L9 0 L0 2 Z" fill="#ffffff" opacity=".35" />
        </g>
      </g>

      <!-- Árbol central -->
      <g transform="translate(320 848)">
        <ellipse cx="0" cy="4" rx="46" ry="40" fill="url(#sm-tree-glow)" />
        <path d="M-5 24 L-3 -2 L3 -2 L5 24 Z" fill="#5b3a21" />
        <path d="M-3 -2 L-10 -16 M3 -2 L10 -16" stroke="#5b3a21" stroke-width="3" stroke-linecap="round" />
        <circle cx="0" cy="-20" r="16" fill="#166534" />
        <circle cx="-13" cy="-12" r="12" fill="#15803d" />
        <circle cx="13" cy="-12" r="12" fill="#166534" />
        <circle cx="0" cy="-28" r="10" fill="#22c55e" opacity=".72" />
        <circle cx="-7" cy="-22" r="6" fill="#86efac" opacity=".45" />
        <circle cx="8" cy="-18" r="5" fill="#bbf7d0" opacity=".35" />
      </g>

      <!-- Aldea central entre las ramas -->
      <g opacity=".9">
        <use href="#sm-house" transform="translate(320 442) scale(.95)" />
        <use href="#sm-house" transform="translate(296 456) scale(.72)" />
        <use href="#sm-house" transform="translate(344 456) scale(.74)" />
        <path d="M308 436 L308 424 L312 424 L312 430 L316 430 L316 420 L320 420 L320 430 L323 430 L323 442 L308 442 Z" fill="#475569" opacity=".8" />
      </g>
      <g opacity=".82">
        <use href="#sm-house" transform="translate(506 1054) scale(.8)" />
        <use href="#sm-house" transform="translate(528 1066) scale(.62)" />
        <use href="#sm-ruin" transform="translate(544 512) scale(.85)" />
        <use href="#sm-ruin" transform="translate(286 760) scale(.72)" />
      </g>

      <!-- Líneas de contorno -->
      <g fill="none" stroke="#cbd5e1" stroke-width="1" opacity=".075">
        <path d="M-12 132 C68 102 152 116 218 166 C282 214 340 228 414 210" />
        <path d="M-12 356 C82 328 170 340 238 382 C296 418 358 424 436 402" />
        <path d="M-12 556 C78 524 172 538 244 578 C304 612 362 620 436 600" />
        <path d="M-12 770 C80 738 176 748 246 788 C306 822 364 830 438 810" />
        <path d="M164 1088 C232 1054 314 1058 378 1092 C426 1118 508 1118 574 1092" />
        <path d="M430 34 C494 4 566 12 654 58" />
      </g>

      <!-- Carreteras de tierra generadas a partir del recorrido real entre fases -->
      @for (link of links; track link.id) {
        <path class="story-map__road story-map__road--edge" [attr.d]="link.d" />
        <path class="story-map__road story-map__road--base" [attr.d]="link.d" />
        <path class="story-map__road story-map__road--grain" [attr.d]="link.d" />
        <path class="story-map__road story-map__road--stones" [attr.d]="link.d" />
      }

      <!-- Nubes definidas, en zonas libres del mapa -->
      <g class="story-map__cloud story-map__cloud--a">
        <use href="#sm-cloud-shape" transform="translate(112 -24) scale(1.15)" />
      </g>
      <g class="story-map__cloud story-map__cloud--b">
        <use href="#sm-cloud-shape" transform="translate(486 112) scale(.82)" />
      </g>
      <g class="story-map__cloud story-map__cloud--c">
        <use href="#sm-cloud-shape" transform="translate(96 548) scale(.88)" />
      </g>
      <g class="story-map__cloud story-map__cloud--d">
        <use href="#sm-cloud-shape" transform="translate(540 1004) scale(.78)" />
      </g>

      <!-- Rosa de los vientos -->
      <g transform="translate(578 -18) scale(1.05)" opacity=".7">
        <circle r="24" fill="#0b1421" fill-opacity=".72" stroke="#94a3b8" stroke-width="1.2" />
        <circle r="18" fill="none" stroke="#94a3b8" stroke-width=".8" stroke-dasharray="2 4" />
        <path d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z" fill="#cbd5e1" opacity=".2" />
        <path d="M0 -22 L5 -5 L0 0 Z M0 22 L5 5 L0 0 Z" fill="#f1f5f9" opacity=".82" />
        <path d="M0 -22 L-5 -5 L0 0 Z M0 22 L-5 5 L0 0 Z" fill="#64748b" opacity=".8" />
        <path d="M0 -16 L3 -4 L0 0 Z" fill="#ffffff" opacity=".85" />
        <circle r="3" fill="#f8fafc" />
      </g>
    </svg>
  `,
})
export class StoryMapBackdropComponent {
  protected readonly STORY_MAP_PADDING_TOP = STORY_MAP_PADDING_TOP;
  protected readonly STORY_MAP_WIDTH = STORY_MAP_WIDTH;
  protected readonly STORY_MAP_VIEW_HEIGHT = STORY_MAP_VIEW_HEIGHT;
  protected readonly viewBox = `0 -${STORY_MAP_PADDING_TOP} ${STORY_MAP_WIDTH} ${STORY_MAP_VIEW_HEIGHT}`;
  protected readonly links = storyMapLinks();
}

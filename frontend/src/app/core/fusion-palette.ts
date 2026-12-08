import type { Element } from '@shared/models/card.model';

export interface FusionPalette {
  accent: string;
  border: string;
  borderStrong: string;
  bg1: string;
  bg2: string;
  glow: string;
  flash1: string;
  flash2: string;
  flash3: string;
}

const FIRE_PALETTE: FusionPalette = {
  accent: '#fdba74',
  border: 'rgba(253, 186, 116, 0.35)',
  borderStrong: 'rgba(253, 186, 116, 0.8)',
  bg1: 'rgba(124, 45, 18, 0.58)',
  bg2: 'rgba(249, 115, 22, 0.16)',
  glow: 'rgba(249, 115, 22, 0.55)',
  flash1: '#fde68a',
  flash2: '#fb923c',
  flash3: 'rgba(239, 68, 68, 0.55)',
};

const GRAVITY_PALETTE: FusionPalette = {
  accent: '#d8b4fe',
  border: 'rgba(196, 181, 253, 0.4)',
  borderStrong: 'rgba(196, 181, 253, 0.85)',
  bg1: 'rgba(76, 29, 149, 0.58)',
  bg2: 'rgba(168, 85, 247, 0.18)',
  glow: 'rgba(168, 85, 247, 0.55)',
  flash1: '#e9d5ff',
  flash2: '#c084fc',
  flash3: 'rgba(139, 92, 246, 0.55)',
};

const ICE_PALETTE: FusionPalette = {
  accent: '#bae6fd',
  border: 'rgba(125, 211, 252, 0.38)',
  borderStrong: 'rgba(125, 211, 252, 0.85)',
  bg1: 'rgba(12, 74, 110, 0.6)',
  bg2: 'rgba(56, 189, 248, 0.18)',
  glow: 'rgba(56, 189, 248, 0.55)',
  flash1: '#e0f2fe',
  flash2: '#7dd3fc',
  flash3: 'rgba(59, 130, 246, 0.55)',
};

const WIND_PALETTE: FusionPalette = {
  accent: '#d1fae5',
  border: 'rgba(167, 243, 208, 0.4)',
  borderStrong: 'rgba(167, 243, 208, 0.85)',
  bg1: 'rgba(6, 78, 59, 0.55)',
  bg2: 'rgba(16, 185, 129, 0.16)',
  glow: 'rgba(16, 185, 129, 0.55)',
  flash1: '#ecfdf5',
  flash2: '#6ee7b7',
  flash3: 'rgba(16, 185, 129, 0.55)',
};

const LIGHTNING_PALETTE: FusionPalette = {
  accent: '#fde047',
  border: 'rgba(250, 204, 21, 0.4)',
  borderStrong: 'rgba(250, 204, 21, 0.85)',
  bg1: 'rgba(51, 65, 85, 0.6)',
  bg2: 'rgba(250, 204, 21, 0.16)',
  glow: 'rgba(250, 204, 21, 0.55)',
  flash1: '#fefce8',
  flash2: '#fde047',
  flash3: 'rgba(250, 204, 21, 0.55)',
};

const WATER_PALETTE: FusionPalette = {
  accent: '#93c5fd',
  border: 'rgba(96, 165, 250, 0.4)',
  borderStrong: 'rgba(96, 165, 250, 0.85)',
  bg1: 'rgba(12, 74, 110, 0.62)',
  bg2: 'rgba(37, 99, 235, 0.18)',
  glow: 'rgba(59, 130, 246, 0.55)',
  flash1: '#eff6ff',
  flash2: '#60a5fa',
  flash3: 'rgba(37, 99, 235, 0.55)',
};

const EARTH_PALETTE: FusionPalette = {
  accent: '#a3e635',
  border: 'rgba(163, 230, 53, 0.4)',
  borderStrong: 'rgba(163, 230, 53, 0.85)',
  bg1: 'rgba(63, 46, 24, 0.6)',
  bg2: 'rgba(120, 113, 108, 0.2)',
  glow: 'rgba(101, 163, 13, 0.55)',
  flash1: '#ecfccb',
  flash2: '#a3e635',
  flash3: 'rgba(74, 222, 128, 0.55)',
};

const LIGHT_PALETTE: FusionPalette = {
  accent: '#ffe066',
  border: 'rgba(255, 215, 84, 0.4)',
  borderStrong: 'rgba(255, 215, 84, 0.85)',
  bg1: 'rgba(113, 63, 18, 0.55)',
  bg2: 'rgba(255, 215, 84, 0.18)',
  glow: 'rgba(255, 215, 84, 0.55)',
  flash1: '#fffbe6',
  flash2: '#ffd754',
  flash3: 'rgba(250, 204, 21, 0.55)',
};

const DEATH_PALETTE: FusionPalette = {
  accent: '#e9d5ff',
  border: 'rgba(196, 181, 253, 0.35)',
  borderStrong: 'rgba(196, 181, 253, 0.8)',
  bg1: 'rgba(30, 27, 75, 0.7)',
  bg2: 'rgba(91, 33, 182, 0.2)',
  glow: 'rgba(168, 85, 247, 0.55)',
  flash1: '#f5f3ff',
  flash2: '#c4b5fd',
  flash3: 'rgba(91, 33, 182, 0.6)',
};

export function fusionPalette(element: Element): FusionPalette {
  switch (element) {
    case 'gravedad':
      return GRAVITY_PALETTE;
    case 'hielo':
      return ICE_PALETTE;
    case 'viento':
      return WIND_PALETTE;
    case 'rayo':
      return LIGHTNING_PALETTE;
    case 'agua':
      return WATER_PALETTE;
    case 'oscuridad':
      return DEATH_PALETTE;
    case 'luz':
      return LIGHT_PALETTE;
    case 'tierra':
      return EARTH_PALETTE;
    default:
      return FIRE_PALETTE;
  }
}

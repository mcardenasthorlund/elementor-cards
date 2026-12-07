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

export function fusionPalette(element: Element): FusionPalette {
  return element === 'gravedad' ? GRAVITY_PALETTE : FIRE_PALETTE;
}

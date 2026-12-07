export type StickerCategory = 'combat' | 'taunt' | 'sportsmanship' | 'elemental';

export interface StickerDef {
  readonly id: string;
  readonly text: string;
  readonly category: StickerCategory;
  readonly emoji: string;
  /** Ruta relativa a /assets/. Se sustituye por sprites propios sin tocar el código. */
  readonly sprite: string;
  readonly accent: string;
}

export const STICKER_CATEGORIES = [
  { id: 'combat', label: 'Combate' },
  { id: 'taunt', label: 'Pique' },
  { id: 'sportsmanship', label: 'Deportividad' },
  { id: 'elemental', label: 'Elemental' },
] as const satisfies readonly { id: StickerCategory; label: string }[];

/**
 * Catálogo cerrado del primer lote. El servidor solo acepta estos IDs, así que
 * nunca circula texto libre y el receptor siempre pinta arte conocido.
 */
export const STICKERS = [
  {
    id: 'boom',
    text: '¡Boom!',
    category: 'combat',
    emoji: '💥',
    sprite: 'stickers/boom.jpg',
    accent: '#fb923c',
  },
  {
    id: 'critico',
    text: '¡Crítico!',
    category: 'combat',
    emoji: '🎯',
    sprite: 'stickers/critico.jpg',
    accent: '#f43f5e',
  },
  {
    id: 'ko',
    text: 'KO',
    category: 'combat',
    emoji: '💀',
    sprite: 'stickers/ko.jpg',
    accent: '#a78bfa',
  },
  {
    id: 'casi',
    text: 'Casi...',
    category: 'combat',
    emoji: '😬',
    sprite: 'stickers/casi.jpg',
    accent: '#fbbf24',
  },
  {
    id: 'te-veo',
    text: 'Te veo venir',
    category: 'taunt',
    emoji: '👀',
    sprite: 'stickers/te-veo.jpg',
    accent: '#38bdf8',
  },
  {
    id: 'mmm',
    text: 'Mmm...',
    category: 'taunt',
    emoji: '🤔',
    sprite: 'stickers/mmm.jpg',
    accent: '#94a3b8',
  },
  {
    id: 'gg',
    text: 'GG',
    category: 'sportsmanship',
    emoji: '🤝',
    sprite: 'stickers/gg.jpg',
    accent: '#34d399',
  },
  {
    id: 'buena',
    text: 'Buena jugada',
    category: 'sportsmanship',
    emoji: '👏',
    sprite: 'stickers/buena.jpg',
    accent: '#22d3ee',
  },
  {
    id: 'animo',
    text: '¡Ánimo!',
    category: 'sportsmanship',
    emoji: '💪',
    sprite: 'stickers/animo.jpg',
    accent: '#facc15',
  },
  {
    id: 'ups',
    text: 'Ups',
    category: 'sportsmanship',
    emoji: '😅',
    sprite: 'stickers/ups.jpg',
    accent: '#fda4af',
  },
  {
    id: 'respeto',
    text: 'Respeto',
    category: 'sportsmanship',
    emoji: '🙌',
    sprite: 'stickers/respeto.jpg',
    accent: '#4ade80',
  },
  {
    id: 'fusion',
    text: '¡Fusión!',
    category: 'elemental',
    emoji: '🧬',
    sprite: 'stickers/fusion.jpg',
    accent: '#c084fc',
  },
] as const satisfies readonly StickerDef[];

export type StickerId = (typeof STICKERS)[number]['id'];

export const STICKER_BY_ID = Object.fromEntries(
  STICKERS.map((sticker) => [sticker.id, sticker]),
) as Record<StickerId, StickerDef>;

export function stickerById(id: string): StickerDef | null {
  return (STICKER_BY_ID as Record<string, StickerDef>)[id] ?? null;
}

export function isStickerId(id: string): id is StickerId {
  return Object.prototype.hasOwnProperty.call(STICKER_BY_ID, id);
}

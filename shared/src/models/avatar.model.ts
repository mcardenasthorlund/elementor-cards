export const AVATAR_SEXES = ['male', 'female', 'neutral'] as const;
export type AvatarSex = (typeof AVATAR_SEXES)[number];

export const AVATAR_SKIN_TONES = ['porcelain', 'fair', 'tan', 'olive', 'brown', 'deep'] as const;
export type AvatarSkinTone = (typeof AVATAR_SKIN_TONES)[number];

export const AVATAR_HAIR_STYLES = ['short', 'long', 'ponytail', 'spiky', 'bob', 'curly', 'bald'] as const;
export type AvatarHairStyle = (typeof AVATAR_HAIR_STYLES)[number];

export const AVATAR_HAIR_COLORS = [
  'black',
  'brown',
  'blonde',
  'red',
  'white',
  'blue',
  'purple',
  'green',
] as const;
export type AvatarHairColor = (typeof AVATAR_HAIR_COLORS)[number];

export const AVATAR_OUTFITS = ['tunic', 'mage', 'armor', 'traveler', 'elemental', 'royal'] as const;
export type AvatarOutfit = (typeof AVATAR_OUTFITS)[number];

export const AVATAR_SHOES = ['boots', 'sandals', 'greaves', 'shoes'] as const;
export type AvatarShoes = (typeof AVATAR_SHOES)[number];

export interface AvatarConfig {
  sex: AvatarSex;
  skinTone: AvatarSkinTone;
  hairStyle: AvatarHairStyle;
  hairColor: AvatarHairColor;
  outfit: AvatarOutfit;
  shoes: AvatarShoes;
}

export const DEFAULT_AVATAR: AvatarConfig = {
  sex: 'neutral',
  skinTone: 'fair',
  hairStyle: 'short',
  hairColor: 'brown',
  outfit: 'traveler',
  shoes: 'boots',
};

export const AVATAR_SKIN_PALETTE: Record<AvatarSkinTone, string> = {
  porcelain: '#fbe4d5',
  fair: '#f3c9a8',
  tan: '#d99b6c',
  olive: '#b97a4e',
  brown: '#8b5a3c',
  deep: '#5c3a26',
};

export const AVATAR_HAIR_PALETTE: Record<AvatarHairColor, string> = {
  black: '#1f1720',
  brown: '#6b3f22',
  blonde: '#e8c15a',
  red: '#b8402a',
  white: '#e8e6f0',
  blue: '#3b82f6',
  purple: '#8b5cf6',
  green: '#22a06b',
};

export const AVATAR_OUTFIT_PALETTE: Record<
  AvatarOutfit,
  { main: string; dark: string; accent: string }
> = {
  tunic: { main: '#3f8f7a', dark: '#24594c', accent: '#fcd34d' },
  mage: { main: '#5b3fa8', dark: '#34216b', accent: '#67e8f9' },
  armor: { main: '#8091a8', dark: '#3f4c60', accent: '#fbbf24' },
  traveler: { main: '#8a5a3c', dark: '#4d3020', accent: '#f97316' },
  elemental: { main: '#2563eb', dark: '#16357c', accent: '#93c5fd' },
  royal: { main: '#9d174d', dark: '#5b0c2e', accent: '#fcd34d' },
};

function pickOption<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function normalizeAvatar(input: unknown): AvatarConfig {
  const value = (input ?? {}) as Partial<Record<keyof AvatarConfig, unknown>>;
  return {
    sex: pickOption(AVATAR_SEXES, value.sex, DEFAULT_AVATAR.sex),
    skinTone: pickOption(AVATAR_SKIN_TONES, value.skinTone, DEFAULT_AVATAR.skinTone),
    hairStyle: pickOption(AVATAR_HAIR_STYLES, value.hairStyle, DEFAULT_AVATAR.hairStyle),
    hairColor: pickOption(AVATAR_HAIR_COLORS, value.hairColor, DEFAULT_AVATAR.hairColor),
    outfit: pickOption(AVATAR_OUTFITS, value.outfit, DEFAULT_AVATAR.outfit),
    shoes: pickOption(AVATAR_SHOES, value.shoes, DEFAULT_AVATAR.shoes),
  };
}

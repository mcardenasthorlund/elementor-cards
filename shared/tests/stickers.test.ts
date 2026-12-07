import { describe, expect, it } from 'vitest';
import {
  STICKERS,
  STICKER_BY_ID,
  STICKER_CATEGORIES,
  isStickerId,
  stickerById,
} from '../src/index';

describe('catálogo de stickers', () => {
  it('usa IDs y sprites únicos', () => {
    const ids = STICKERS.map((sticker) => sticker.id);
    const sprites = STICKERS.map((sticker) => sticker.sprite);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(sprites).size).toBe(sprites.length);
  });

  it('solo usa categorías declaradas y textos cortos', () => {
    const categories = new Set(STICKER_CATEGORIES.map((category) => category.id));
    for (const sticker of STICKERS) {
      expect(categories.has(sticker.category)).toBe(true);
      expect(sticker.text.length).toBeGreaterThan(0);
      expect(sticker.text.length).toBeLessThanOrEqual(20);
    }
  });

  it('resuelve IDs y rechaza desconocidos', () => {
    expect(stickerById('gg')?.text).toBe('GG');
    expect(stickerById('no-existe')).toBeNull();
    expect(isStickerId('gg')).toBe(true);
    expect(isStickerId('no-existe')).toBe(false);
    expect(STICKER_BY_ID.gg.sprite).toBe('stickers/gg.jpg');
  });
});

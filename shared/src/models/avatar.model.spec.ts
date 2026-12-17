import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR, normalizeAvatar } from './avatar.model';

describe('normalizeAvatar', () => {
  it('devuelve el avatar por defecto para valores desconocidos', () => {
    expect(normalizeAvatar({ hairStyle: 'curly' }).hairStyle).toBe('curly');
    expect(normalizeAvatar({ sex: 'alien', hairStyle: 'mohawk', outfit: 'nope' })).toEqual(
      DEFAULT_AVATAR,
    );
    expect(normalizeAvatar(undefined)).toEqual(DEFAULT_AVATAR);
  });

  it('conserva las opciones válidas', () => {
    expect(
      normalizeAvatar({
        sex: 'female',
        skinTone: 'brown',
        hairStyle: 'ponytail',
        hairColor: 'red',
        outfit: 'royal',
        shoes: 'sandals',
      }),
    ).toEqual({
      sex: 'female',
      skinTone: 'brown',
      hairStyle: 'ponytail',
      hairColor: 'red',
      outfit: 'royal',
      shoes: 'sandals',
    });
  });
});

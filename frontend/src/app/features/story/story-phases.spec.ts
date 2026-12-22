import { describe, expect, it } from 'vitest';
import { phaseById, storyWorldFor } from './story-phases';

const PLAYER_RADIUS = 14;

function collides(
  obstacles: ReturnType<typeof storyWorldFor>['obstacles'],
  x: number,
  y: number,
): boolean {
  return obstacles.some(
    (obstacle) =>
      x - PLAYER_RADIUS < obstacle.x + obstacle.width &&
      x + PLAYER_RADIUS > obstacle.x &&
      y - PLAYER_RADIUS < obstacle.y + obstacle.height &&
      y + PLAYER_RADIUS > obstacle.y,
  );
}

describe('storyWorldFor: mundo de Fuego', () => {
  const fire = storyWorldFor(phaseById('fuego')!);

  it('es más grande, tiene textura volcánica y el spawn en la plaza del pueblo', () => {
    expect(fire.width).toBe(3000);
    expect(fire.height).toBe(2200);
    expect(fire.custom).toBe(true);
    expect(fire.floorTexture).toContain('story/fuego/ground-volcanic.webp');
    expect(fire.backgroundImage).toBe('assets/story/fuego/world-background.webp');
    expect(fire.spawn).toEqual({ x: 700, y: 1760 });
    expect(collides(fire.obstacles, fire.spawn.x, fire.spawn.y)).toBe(false);
  });

  it('incluye volcán, casas, mercado, campamento, caminos y acceso al volcán', () => {
    const ids = (fire.sprites ?? []).map((sprite) => sprite.id);
    expect(ids).toContain('volcano');
    expect(ids.filter((id) => id.startsWith('town-house-')).length).toBeGreaterThanOrEqual(6);
    expect(ids.filter((id) => id.startsWith('market-stall-')).length).toBeGreaterThanOrEqual(4);
    expect(ids.filter((id) => id.startsWith('market-house-')).length).toBeGreaterThanOrEqual(2);
    expect(ids.filter((id) => id.startsWith('camp-tent-')).length).toBeGreaterThanOrEqual(4);
    expect(ids).toContain('campfire');
    expect(ids.filter((id) => id.startsWith('camp-palisade-')).length).toBeGreaterThanOrEqual(4);

    const pathIds = (fire.paths ?? []).map((path) => path.id);
    expect(pathIds).toEqual(
      expect.arrayContaining([
        'town-volcano',
        'town-market',
        'town-camp',
        'market-volcano',
        'volcano-entrance',
      ]),
    );
    expect(fire.gate).toMatchObject({ x: 1500, y: 980 });
  });

  it('ajusta las colisiones a la base de casas y deja libre la entrada al volcán', () => {
    const house = (fire.sprites ?? []).find((sprite) => sprite.id === 'town-house-1')!;
    // La base de la casa bloquea; la zona del tejado no.
    expect(collides(fire.obstacles, house.x + house.width / 2, house.y + house.height * 0.85)).toBe(true);
    expect(collides(fire.obstacles, house.x + house.width / 2, house.y + house.height * 0.2)).toBe(false);

    // El cuerpo del volcán bloquea, pero el pasillo central y la puerta están libres.
    expect(collides(fire.obstacles, 1100, 600)).toBe(true);
    expect(collides(fire.obstacles, 1900, 600)).toBe(true);
    expect(collides(fire.obstacles, 1500, 560)).toBe(true);
    expect(collides(fire.obstacles, 1500, 800)).toBe(false);
    expect(collides(fire.obstacles, 1500, 980)).toBe(false);
  });

  it('reparte varios NPCs por las zonas sin bloquear su posición', () => {
    expect(fire.npcs.length).toBeGreaterThanOrEqual(5);
    expect(new Set(fire.npcs.map((npc) => npc.id)).size).toBe(fire.npcs.length);
    for (const npc of fire.npcs) {
      expect(npc.sprite).toContain('story/fuego/sprites/');
      expect(collides(fire.obstacles, npc.x, npc.y)).toBe(false);
    }
  });

  it('mantiene el mundo genérico para las demás fases', () => {
    const water = storyWorldFor(phaseById('agua')!);
    expect(water.width).toBe(1600);
    expect(water.height).toBe(1200);
    expect(water.custom).toBeUndefined();
    expect(water.npcs).toHaveLength(1);
  });
});

import type { Element } from '@shared/models/card.model';

export type StoryObstacleKind =
  | 'volcano'
  | 'mountain'
  | 'tree'
  | 'rock'
  | 'lake'
  | 'crystal'
  | 'pillar'
  | 'obelisk'
  | 'floating';

export interface StoryObstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: StoryObstacleKind;
}

export interface StoryPhase {
  id: string;
  element: Element;
  /** Clave i18n opcional para el nombre propio del mundo. */
  worldTitleKey?: string;
  /** Posición del nodo en el mapa SVG (viewBox 640×1080). */
  mapX: number;
  mapY: number;
  requires: string[];
  obstacleKinds: [StoryObstacleKind, StoryObstacleKind];
}

export type StorySpriteLayer = 'ground' | 'decor' | 'structure' | 'landmark';

export interface StoryWorldSprite {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  layer: StorySpriteLayer;
  flip?: boolean;
  opacity?: number;
  rotation?: number;
}

export interface StoryWorldNpc {
  id: string;
  x: number;
  y: number;
  sprite?: string;
  nameKey: string;
  lineKey: string;
  /** Ofrece entrar al prototipo de práctica de lucha. */
  practice?: boolean;
}

export interface StoryWorldPath {
  id: string;
  d: string;
  width: number;
}

export interface StoryWorldGate {
  x: number;
  y: number;
  labelKey: string;
}

export interface StoryWorldConfig {
  width: number;
  height: number;
  spawn: { x: number; y: number };
  npcs: StoryWorldNpc[];
  obstacles: StoryObstacle[];
  custom?: boolean;
  floorTexture?: string;
  backgroundImage?: string;
  sprites?: StoryWorldSprite[];
  paths?: StoryWorldPath[];
  plaza?: { x: number; y: number; width: number; height: number };
  gate?: StoryWorldGate;
}

export const STORY_START_PHASE = 'fuego';
export const STORY_MAP_WIDTH = 640;
export const STORY_MAP_HEIGHT = 1080;
/** Márgenes del mapa para que el avatar del primer nodo y las etiquetas no se recorten. */
export const STORY_MAP_PADDING_TOP = 80;
export const STORY_MAP_PADDING_BOTTOM = 35;
export const STORY_MAP_VIEW_HEIGHT =
  STORY_MAP_HEIGHT + STORY_MAP_PADDING_TOP + STORY_MAP_PADDING_BOTTOM;

export const STORY_PHASES: StoryPhase[] = [
  {
    id: 'fuego',
    element: 'fuego',
    worldTitleKey: 'story.world.fuego',
    mapX: 320,
    mapY: 95,
    requires: [],
    obstacleKinds: ['volcano', 'rock'],
  },
  {
    id: 'agua',
    element: 'agua',
    mapX: 320,
    mapY: 225,
    requires: ['fuego'],
    obstacleKinds: ['lake', 'rock'],
  },
  {
    id: 'tierra',
    element: 'tierra',
    mapX: 175,
    mapY: 365,
    requires: ['agua'],
    obstacleKinds: ['mountain', 'rock'],
  },
  {
    id: 'viento',
    element: 'viento',
    mapX: 465,
    mapY: 365,
    requires: ['agua'],
    obstacleKinds: ['pillar', 'rock'],
  },
  {
    id: 'rayo',
    element: 'rayo',
    mapX: 320,
    mapY: 505,
    requires: ['tierra', 'viento'],
    obstacleKinds: ['obelisk', 'rock'],
  },
  {
    id: 'hielo',
    element: 'hielo',
    mapX: 320,
    mapY: 640,
    requires: ['rayo'],
    obstacleKinds: ['crystal', 'rock'],
  },
  {
    id: 'luz',
    element: 'luz',
    mapX: 175,
    mapY: 780,
    requires: ['hielo'],
    obstacleKinds: ['pillar', 'crystal'],
  },
  {
    id: 'oscuridad',
    element: 'oscuridad',
    mapX: 465,
    mapY: 780,
    requires: ['hielo'],
    obstacleKinds: ['tree', 'rock'],
  },
  {
    id: 'gravedad',
    element: 'gravedad',
    mapX: 320,
    mapY: 915,
    requires: ['luz', 'oscuridad'],
    obstacleKinds: ['floating', 'rock'],
  },
  {
    id: 'arcoiris',
    element: 'arcoiris',
    mapX: 320,
    mapY: 1025,
    requires: ['gravedad'],
    obstacleKinds: ['crystal', 'pillar'],
  },
];

const BASE_OBSTACLES: Array<Pick<StoryObstacle, 'x' | 'y' | 'width' | 'height'>> = [
  { x: 430, y: 150, width: 230, height: 160 },
  { x: 1000, y: 210, width: 190, height: 140 },
  { x: 150, y: 480, width: 160, height: 230 },
  { x: 690, y: 350, width: 170, height: 150 },
  { x: 1190, y: 520, width: 230, height: 170 },
  { x: 470, y: 770, width: 190, height: 150 },
  { x: 930, y: 900, width: 210, height: 160 },
  { x: 1320, y: 960, width: 150, height: 150 },
];

export interface StoryMapLink {
  id: string;
  d: string;
}

export function storyMapLinkPath(from: StoryPhase, to: StoryPhase): string {
  const midY = (from.mapY + to.mapY) / 2;
  return `M ${from.mapX} ${from.mapY} C ${from.mapX} ${midY}, ${to.mapX} ${midY}, ${to.mapX} ${to.mapY}`;
}

/** Conexiones reales entre fases; se usan tanto para las rutas como para las carreteras del fondo. */
export function storyMapLinks(): StoryMapLink[] {
  const links: StoryMapLink[] = [];
  for (const phase of STORY_PHASES) {
    for (const required of phase.requires) {
      const from = STORY_PHASES.find((candidate) => candidate.id === required);
      if (!from) continue;
      links.push({
        id: `${from.id}-${phase.id}`,
        d: storyMapLinkPath(from, phase),
      });
    }
  }
  return links;
}

export function phaseById(id: string | null): StoryPhase | null {
  if (!id) return null;
  return STORY_PHASES.find((phase) => phase.id === id) ?? null;
}

const FIRE_SPRITES = 'assets/story/fuego/sprites';
const FIRE_FLOOR = 'assets/story/fuego/ground-volcanic.webp';
const sprite = (name: string) => `${FIRE_SPRITES}/${name}.webp`;

const FIRE_WORLD_SPRITES: StoryWorldSprite[] = [
  // Volcán superior
  {
    id: 'volcano',
    src: sprite('volcano'),
    x: 930,
    y: 5,
    width: 1140,
    height: 910,
    layer: 'landmark',
  },

  // Pueblo (abajo a la izquierda)
  { id: 'town-house-1', src: sprite('house-fire-a'), x: 120, y: 1230, width: 250, height: 230, layer: 'structure' },
  { id: 'town-house-2', src: sprite('house-fire-b'), x: 470, y: 1200, width: 250, height: 225, layer: 'structure' },
  { id: 'town-house-3', src: sprite('house-fire-a'), x: 880, y: 1220, width: 240, height: 220, layer: 'structure', flip: true },
  { id: 'town-house-4', src: sprite('house-fire-b'), x: 1130, y: 1410, width: 250, height: 225, layer: 'structure' },
  { id: 'town-house-5', src: sprite('house-fire-a'), x: 160, y: 1600, width: 240, height: 220, layer: 'structure' },
  { id: 'town-house-6', src: sprite('house-fire-b'), x: 210, y: 1900, width: 250, height: 225, layer: 'structure', flip: true },
  { id: 'town-house-7', src: sprite('house-fire-a'), x: 940, y: 1770, width: 230, height: 210, layer: 'structure' },
  { id: 'town-house-8', src: sprite('house-fire-b'), x: 1220, y: 1940, width: 230, height: 207, layer: 'structure' },
  { id: 'town-house-9', src: sprite('house-fire-a'), x: 640, y: 1980, width: 210, height: 195, layer: 'structure', flip: true },

  // Mercado (arriba a la derecha)
  { id: 'market-house-1', src: sprite('house-fire-b'), x: 2070, y: 460, width: 240, height: 210, layer: 'structure' },
  { id: 'market-house-2', src: sprite('house-fire-a'), x: 2590, y: 440, width: 240, height: 215, layer: 'structure', flip: true },
  { id: 'market-house-3', src: sprite('house-fire-b'), x: 2770, y: 840, width: 220, height: 200, layer: 'structure' },
  { id: 'market-stall-1', src: sprite('market-stall-a'), x: 2120, y: 760, width: 220, height: 210, layer: 'structure' },
  { id: 'market-stall-2', src: sprite('market-stall-b'), x: 2520, y: 770, width: 220, height: 205, layer: 'structure' },
  { id: 'market-stall-3', src: sprite('market-stall-b'), x: 2040, y: 1080, width: 220, height: 205, layer: 'structure', flip: true },
  { id: 'market-stall-4', src: sprite('market-stall-a'), x: 2580, y: 1090, width: 220, height: 210, layer: 'structure', flip: true },

  // Campamento enemigo (abajo a la derecha)
  { id: 'camp-tent-1', src: sprite('tent-a'), x: 2010, y: 1460, width: 250, height: 230, layer: 'structure' },
  { id: 'camp-tent-2', src: sprite('tent-b'), x: 2370, y: 1430, width: 250, height: 230, layer: 'structure' },
  { id: 'camp-tent-3', src: sprite('tent-a'), x: 2700, y: 1590, width: 250, height: 230, layer: 'structure', flip: true },
  { id: 'camp-tent-4', src: sprite('tent-b'), x: 2010, y: 1810, width: 250, height: 230, layer: 'structure' },
  { id: 'camp-tent-5', src: sprite('tent-a'), x: 2430, y: 1910, width: 250, height: 230, layer: 'structure' },
  { id: 'campfire', src: sprite('campfire'), x: 2350, y: 1680, width: 130, height: 130, layer: 'decor' },
  { id: 'camp-palisade-1', src: sprite('palisade'), x: 1810, y: 1470, width: 190, height: 145, layer: 'decor' },
  { id: 'camp-palisade-2', src: sprite('palisade'), x: 2180, y: 1350, width: 180, height: 140, layer: 'decor' },
  { id: 'camp-palisade-3', src: sprite('palisade'), x: 2640, y: 1410, width: 190, height: 145, layer: 'decor', flip: true },
  { id: 'camp-palisade-4', src: sprite('palisade'), x: 1760, y: 1960, width: 180, height: 140, layer: 'decor' },

  // Decoración volcánica
  { id: 'dead-tree-1', src: sprite('dead-tree'), x: 330, y: 950, width: 150, height: 185, layer: 'decor' },
  { id: 'dead-tree-2', src: sprite('dead-tree'), x: 1700, y: 1110, width: 140, height: 175, layer: 'decor', flip: true },
  { id: 'dead-tree-3', src: sprite('dead-tree'), x: 1120, y: 590, width: 140, height: 175, layer: 'decor' },
  { id: 'dead-tree-4', src: sprite('dead-tree'), x: 2840, y: 1360, width: 130, height: 165, layer: 'decor', flip: true },
  { id: 'rock-lava-1', src: sprite('rock-lava'), x: 110, y: 790, width: 210, height: 160, layer: 'decor' },
  { id: 'rock-lava-2', src: sprite('rock-lava'), x: 2790, y: 360, width: 190, height: 145, layer: 'decor', flip: true },
  { id: 'rock-lava-3', src: sprite('rock-lava'), x: 300, y: 2110, width: 170, height: 130, layer: 'decor' },
  { id: 'rock-lava-4', src: sprite('rock-lava'), x: 2690, y: 2030, width: 190, height: 145, layer: 'decor' },
  { id: 'rock-lava-5', src: sprite('rock-lava'), x: 1480, y: 1430, width: 160, height: 125, layer: 'decor' },
];

const FIRE_WORLD_PATHS: StoryWorldPath[] = [
  {
    id: 'town-volcano',
    d: 'M 710 1640 C 760 1430 800 1210 1020 1040 C 1200 895 1360 890 1500 980',
    width: 68,
  },
  {
    id: 'town-market',
    d: 'M 850 1730 C 1120 1700 1380 1540 1640 1450 C 1900 1360 2180 1470 2380 1380 C 2480 1330 2460 1200 2450 1060',
    width: 74,
  },
  {
    id: 'town-camp',
    d: 'M 830 1800 C 1080 1720 1320 1680 1580 1720 C 1840 1770 2100 1700 2320 1740',
    width: 70,
  },
  {
    id: 'market-volcano',
    d: 'M 2450 1060 C 2460 960 2460 820 2450 720 C 2420 690 2290 710 2150 735 C 1990 760 1820 730 1680 800 C 1580 850 1510 930 1500 980',
    width: 60,
  },
  {
    id: 'volcano-entrance',
    d: 'M 1500 1050 C 1500 1010 1500 970 1500 900',
    width: 64,
  },
];

const FIRE_WORLD_NPCS: StoryWorldNpc[] = [
  {
    id: 'elder',
    x: 580,
    y: 1750,
    sprite: sprite('npc-elder'),
    nameKey: 'story.npc.fire.elder.name',
    lineKey: 'story.npc.fire.elder.line',
  },
  {
    id: 'blacksmith',
    x: 1180,
    y: 1710,
    sprite: sprite('npc-blacksmith'),
    nameKey: 'story.npc.fire.blacksmith.name',
    lineKey: 'story.npc.fire.blacksmith.line',
  },
  {
    id: 'merchant',
    x: 2450,
    y: 1070,
    sprite: sprite('npc-merchant'),
    nameKey: 'story.npc.fire.merchant.name',
    lineKey: 'story.npc.fire.merchant.line',
  },
  {
    id: 'explorer',
    x: 1320,
    y: 1180,
    sprite: sprite('npc-explorer'),
    nameKey: 'story.npc.fire.explorer.name',
    lineKey: 'story.npc.fire.explorer.line',
  },
  {
    id: 'enemy-scout',
    x: 2240,
    y: 1780,
    sprite: sprite('npc-enemy-scout'),
    nameKey: 'story.npc.fire.enemyScout.name',
    lineKey: 'story.npc.fire.enemyScout.line',
    practice: true,
  },
];

function footprint(
  sprite: StoryWorldSprite,
  ratios: [left: number, top: number, width: number, height: number],
): StoryObstacle {
  return {
    x: Math.round(sprite.x + sprite.width * ratios[0]),
    y: Math.round(sprite.y + sprite.height * ratios[1]),
    width: Math.round(sprite.width * ratios[2]),
    height: Math.round(sprite.height * ratios[3]),
    kind: 'rock',
  };
}

/**
 * Colliders del mundo de fuego derivados de la base real de cada sprite.
 * Las casas y el volcán solo bloquean su huella inferior; el volcán deja un
 * pasillo central que conecta el camino con la entrada de la cueva.
 */
export function fireWorldColliders(sprites: readonly StoryWorldSprite[]): StoryObstacle[] {
  const colliders: StoryObstacle[] = [];
  for (const sprite of sprites) {
    const id = sprite.id;
    if (id === 'volcano') {
      const centerX = sprite.x + sprite.width / 2;
      const openingHalf = 90;
      const baseTop = sprite.y + 420;
      const baseHeight = 470;
      colliders.push(
        {
          x: Math.round(sprite.x + 45),
          y: baseTop,
          width: Math.round(centerX - openingHalf - (sprite.x + 45)),
          height: baseHeight,
          kind: 'volcano',
        },
        {
          x: Math.round(centerX + openingHalf),
          y: baseTop,
          width: Math.round(sprite.x + sprite.width - 45 - (centerX + openingHalf)),
          height: baseHeight,
          kind: 'volcano',
        },
        {
          x: Math.round(centerX - openingHalf),
          y: baseTop,
          width: openingHalf * 2,
          height: 260,
          kind: 'volcano',
        },
      );
      continue;
    }
    if (/^(town-house|market-house)/.test(id)) {
      colliders.push(footprint(sprite, [0.1, 0.62, 0.8, 0.36]));
    } else if (id.startsWith('market-stall-')) {
      colliders.push(footprint(sprite, [0.08, 0.56, 0.84, 0.4]));
    } else if (id.startsWith('camp-tent-')) {
      colliders.push(footprint(sprite, [0.08, 0.56, 0.84, 0.42]));
    } else if (id.startsWith('camp-palisade-')) {
      colliders.push(footprint(sprite, [0.06, 0.42, 0.88, 0.52]));
    } else if (id === 'campfire') {
      colliders.push(footprint(sprite, [0.24, 0.52, 0.52, 0.4]));
    } else if (id.startsWith('dead-tree-')) {
      colliders.push(footprint(sprite, [0.35, 0.52, 0.3, 0.44]));
    } else if (id.startsWith('rock-lava-')) {
      colliders.push(footprint(sprite, [0.12, 0.44, 0.76, 0.48]));
    }
  }
  return colliders;
}

const FIRE_WORLD_OBSTACLES: StoryObstacle[] = fireWorldColliders(FIRE_WORLD_SPRITES);

const FIRE_WORLD: StoryWorldConfig = {
  width: 3000,
  height: 2200,
  spawn: { x: 700, y: 1760 },
  npcs: FIRE_WORLD_NPCS,
  obstacles: FIRE_WORLD_OBSTACLES,
  custom: true,
  floorTexture: FIRE_FLOOR,
  backgroundImage: 'assets/story/fuego/world-background.webp',
  sprites: FIRE_WORLD_SPRITES,
  paths: FIRE_WORLD_PATHS,
  plaza: { x: 700, y: 1760, width: 440, height: 340 },
  gate: {
    x: 1500,
    y: 980,
    labelKey: 'story.fire.volcanoGate',
  },
};

export function storyWorldFor(phase: StoryPhase): StoryWorldConfig {
  if (phase.id === 'fuego') return FIRE_WORLD;
  return {
    width: 1600,
    height: 1200,
    spawn: { x: 190, y: 1000 },
    npcs: [
      {
        id: 'guide',
        x: 800,
        y: 620,
        nameKey: 'story.npcName',
        lineKey: 'story.npcLine',
      },
    ],
    obstacles: BASE_OBSTACLES.map((obstacle, index) => ({
      ...obstacle,
      kind: phase.obstacleKinds[index % phase.obstacleKinds.length]!,
    })),
  };
}

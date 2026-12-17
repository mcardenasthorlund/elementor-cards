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

export interface StoryWorldConfig {
  width: number;
  height: number;
  spawn: { x: number; y: number };
  npc: { x: number; y: number };
  obstacles: StoryObstacle[];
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

export function storyWorldFor(phase: StoryPhase): StoryWorldConfig {
  return {
    width: 1600,
    height: 1200,
    spawn: { x: 190, y: 1000 },
    npc: { x: 800, y: 620 },
    obstacles: BASE_OBSTACLES.map((obstacle, index) => ({
      ...obstacle,
      kind: phase.obstacleKinds[index % phase.obstacleKinds.length]!,
    })),
  };
}

import type { PracticeCard } from './story-practice.model';
import { rollPracticeCards } from './story-practice.model';

export type VolcanoCell = 0 | 1 | 2 | 3;

export const VOLCANO_SIZE = 25;
export const VOLCANO_LOGICAL_CELLS = 8;
export const VOLCANO_PLAYER_RADIUS = 0.22;
export const VOLCANO_PLAYER_SPEED = 2.75;
export const VOLCANO_MAX_HP = 10;
export const VOLCANO_BOSS_HP = 30;
export const VOLCANO_BOSS_RADIUS = 0.56;
export const VOLCANO_ENEMY_RADIUS = 0.36;
export const VOLCANO_FOV = (72 * Math.PI) / 180;
export const VOLCANO_SPRITE_ASPECT = {
  brute: 487 / 640,
  hound: 633 / 640,
  boss: 589 / 720,
} as const;
export const VOLCANO_ENEMY_HEIGHT_UNITS = { brute: 1.15, hound: 0.9 } as const;
export const VOLCANO_BOSS_HEIGHT_UNITS = 2.35;
export interface VolcanoViewport {
  width: number;
  height: number;
}
export const VOLCANO_DEFAULT_VIEWPORT: VolcanoViewport = { width: 1000, height: 700 };

export interface VolcanoRenderProfile {
  maxInternalWidth: number;
  maxPixels: number;
  targetFps: number;
}

/** Perfil de calidad: los móviles renderizan a menos píxeles y a 30 fps estables. */
export function volcanoRenderProfile(coarsePointer: boolean, cores = 8): VolcanoRenderProfile {
  if (coarsePointer || cores <= 4) {
    return { maxInternalWidth: 280, maxPixels: 52000, targetFps: 30 };
  }
  return { maxInternalWidth: 540, maxPixels: 140000, targetFps: 60 };
}

/** FOV horizontal algo más abierto en vertical para que el pasillo no se vea estrecho. */
export function volcanoFovForViewport(viewport: VolcanoViewport): number {
  const aspect = viewport.width / Math.max(1, viewport.height);
  return aspect < 0.85 ? (88 * Math.PI) / 180 : (76 * Math.PI) / 180;
}

/** Compensa la altura extra de las pantallas verticales sin deformar los sprites. */
export function volcanoVerticalScale(viewport: VolcanoViewport): number {
  const aspect = viewport.width / Math.max(1, viewport.height);
  return Math.max(1, Math.min(1.85, 1 + Math.max(0, 1.1 - aspect) * 1.15));
}

export const VOLCANO_SPRITES = {
  brute: 'assets/story/fuego/practice/enemy-brute.png',
  hound: 'assets/story/fuego/practice/enemy-hound.png',
  boss: 'assets/story/fuego/practice/boss-colossus.png',
  door: 'assets/story/fuego/volcano/lava-door.webp',
  wallTexture: 'assets/story/fuego/volcano/wall-texture.webp',
  floorTexture: 'assets/story/fuego/volcano/floor-texture.webp',
} as const;

export interface VolcanoGrid {
  width: number;
  height: number;
  cells: VolcanoCell[][];
  spawn: { x: number; y: number };
  spawnAngle: number;
  bossSpawn: { x: number; y: number };
  door: { x: number; y: number };
  altar: { x: number; y: number };
  arena: { x0: number; x1: number; y0: number; y1: number };
}

export interface VolcanoEnemy {
  id: number;
  kind: 'brute' | 'hound';
  x: number;
  y: number;
  speed: number;
  alerted: boolean;
  hitFlashMs: number;
}

export interface VolcanoBoss {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  fireCooldownMs: number;
  hitFlashMs: number;
  engaged: boolean;
}

export interface VolcanoProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
}

export interface VolcanoState {
  grid: VolcanoGrid;
  x: number;
  y: number;
  angle: number;
  hp: number;
  kills: number;
  cards: PracticeCard[];
  selected: 0 | 1 | 2;
  enemies: VolcanoEnemy[];
  boss: VolcanoBoss;
  projectiles: VolcanoProjectile[];
  doorOpen: boolean;
  gameOver: boolean;
  victory: boolean;
  elapsedMs: number;
  nextProjectileId: number;
  hitFlashMs: number;
}

export interface VolcanoRayHit {
  hit: boolean;
  distance: number;
  cellX: number;
  cellY: number;
  side: 0 | 1;
  value: number;
}

export type VolcanoEvent =
  | { type: 'playerHit'; hp: number }
  | { type: 'enemyRemoved'; enemy: VolcanoEnemy }
  | { type: 'bossHit'; hp: number }
  | { type: 'bossDefeated' }
  | { type: 'doorOpened' }
  | { type: 'bossShot'; projectile: VolcanoProjectile }
  | { type: 'gameOver' }
  | { type: 'victory' };

export interface VolcanoFireResult {
  card: PracticeCard;
  hit: 'enemy' | 'boss' | null;
  targetId?: number;
  enemy?: VolcanoEnemy;
  damage: number;
  bossDefeated?: boolean;
  doorOpened?: boolean;
  bossHp?: number;
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex]!, copy[index]!];
  }
  return copy;
}

export function normalizeAngle(angle: number): number {
  let result = angle;
  while (result > Math.PI) result -= Math.PI * 2;
  while (result < -Math.PI) result += Math.PI * 2;
  return result;
}

/**
 * Laberinto volcánico determinista: pasillos tallados con backtracking, algunos
 * bucles, arena del boss, puerta de lava y cámara final con altar.
 */
export function buildVolcanoMaze(seed = 0x5f3759df): VolcanoGrid {
  const logical = VOLCANO_LOGICAL_CELLS;
  const width = VOLCANO_SIZE;
  const height = VOLCANO_SIZE;
  const cells: VolcanoCell[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 1 as VolcanoCell),
  );
  const rng = mulberry32(seed);

  // Cada celda lógica es una sala de 2x2 celdas; las paredes ocupan 1 celda.
  // Así todos los pasillos miden 2 celdas de ancho como mínimo.
  const carveRoom = (cx: number, cy: number): void => {
    for (let dy = 0; dy < 2; dy += 1) {
      for (let dx = 0; dx < 2; dx += 1) {
        cells[3 * cy + 1 + dy]![3 * cx + 1 + dx] = 0;
      }
    }
  };
  const carveLink = (cx: number, cy: number, nx: number, ny: number): void => {
    if (nx !== cx) {
      const wallX = 3 * Math.max(cx, nx);
      for (let dy = 0; dy < 2; dy += 1) cells[3 * cy + 1 + dy]![wallX] = 0;
    } else {
      const wallY = 3 * Math.max(cy, ny);
      for (let dx = 0; dx < 2; dx += 1) cells[wallY]![3 * cx + 1 + dx] = 0;
    }
  };

  const visited: boolean[][] = Array.from({ length: logical }, () =>
    Array.from({ length: logical }, () => false),
  );
  const start: [number, number] = [0, logical - 1];
  const stack: Array<[number, number]> = [start];
  visited[start[1]]![start[0]] = true;
  carveRoom(start[0], start[1]);

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1]!;
    const neighbors = shuffled(
      [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ].filter(
        ([nx, ny]) =>
          nx >= 0 && nx < logical && ny >= 0 && ny < logical && !visited[ny]![nx],
      ),
      rng,
    );
    const next = neighbors[0];
    if (!next) {
      stack.pop();
      continue;
    }
    const [nx, ny] = next;
    visited[ny]![nx] = true;
    carveRoom(nx, ny);
    carveLink(cx, cy, nx, ny);
    stack.push([nx, ny]);
  }

  // Abre algunos bucles extra para que haya rutas alternativas.
  for (let cy = 0; cy < logical; cy += 1) {
    for (let cx = 0; cx < logical; cx += 1) {
      if (cx + 1 < logical && cells[3 * cy + 1]![3 * (cx + 1)] === 1 && rng() < 0.18) {
        carveLink(cx, cy, cx + 1, cy);
      }
      if (cy + 1 < logical && cells[3 * (cy + 1)]![3 * cx + 1] === 1 && rng() < 0.18) {
        carveLink(cx, cy, cx, cy + 1);
      }
    }
  }

  const arena = { x0: 8, x1: 16, y0: 6, y1: 13 };
  const door = { x: 12, y: 5 };
  const altar = { x: 12, y: 2 };
  // Cámara final (filas 1-4, columnas 9-15).
  for (let y = 1; y <= 4; y += 1) {
    for (let x = 9; x <= 15; x += 1) cells[y]![x] = 0;
  }
  // Muro perimetral de la cámara y fila de la puerta de lava.
  for (let y = 1; y <= 5; y += 1) {
    cells[y]![8] = 1;
    cells[y]![16] = 1;
  }
  for (let x = 8; x <= 16; x += 1) cells[5]![x] = 1;
  cells[door.y]![door.x] = 2;
  cells[altar.y]![altar.x] = 0;
  // Arena del boss.
  for (let y = arena.y0; y <= arena.y1; y += 1) {
    for (let x = arena.x0; x <= arena.x1; x += 1) cells[y]![x] = 0;
  }

  // Elige como entrada la sala inferior con la vista recta más larga por el laberinto.
  let spawn = { x: 2, y: 23 };
  let spawnAngle = 0;
  let bestSight = -1;
  const sight = (x: number, y: number, angle: number): number => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let distance = 0.25; distance <= 20; distance += 0.25) {
      const gx = Math.floor(x + cos * distance);
      const gy = Math.floor(y + sin * distance);
      if (cells[gy]?.[gx] !== 0) return distance;
    }
    return 20;
  };
  for (let cy = 5; cy < logical; cy += 1) {
    for (let cx = 0; cx < logical; cx += 1) {
      const sx = 3 * cx + 2;
      const sy = 3 * cy + 2;
      if (cells[Math.floor(sy)]?.[Math.floor(sx)] !== 0) continue;
      for (const angle of [0, -Math.PI / 2, Math.PI, Math.PI / 2]) {
        const distance = sight(sx, sy, angle);
        if (distance > bestSight + 0.01) {
          bestSight = distance;
          spawn = { x: sx, y: sy };
          spawnAngle = angle;
        }
      }
    }
  }
  return {
    width,
    height,
    cells,
    spawn,
    spawnAngle,
    bossSpawn: { x: 12.5, y: 9.5 },
    door,
    altar,
    arena,
  };
}

function cellAt(grid: VolcanoGrid, x: number, y: number): VolcanoCell {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return 1;
  return grid.cells[y]![x] ?? 1;
}

function circleHitsBlocked(grid: VolcanoGrid, x: number, y: number, radius: number): boolean {
  const minX = Math.floor(x - radius);
  const maxX = Math.floor(x + radius);
  const minY = Math.floor(y - radius);
  const maxY = Math.floor(y + radius);
  for (let gy = minY; gy <= maxY; gy += 1) {
    for (let gx = minX; gx <= maxX; gx += 1) {
      if (cellAt(grid, gx, gy) === 0) continue;
      const nearestX = Math.max(gx, Math.min(x, gx + 1));
      const nearestY = Math.max(gy, Math.min(y, gy + 1));
      if (Math.hypot(x - nearestX, y - nearestY) < radius) return true;
    }
  }
  return false;
}

export function isWalkable(grid: VolcanoGrid, x: number, y: number, radius = 0): boolean {
  return !circleHitsBlocked(grid, x, y, radius);
}

/** DDA: distancia hasta la primera pared o puerta cerrada. */
export function castRay(
  grid: VolcanoGrid,
  originX: number,
  originY: number,
  angle: number,
  maxDistance = 40,
): VolcanoRayHit {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  let mapX = Math.floor(originX);
  let mapY = Math.floor(originY);
  const deltaX = dirX === 0 ? 1e30 : Math.abs(1 / dirX);
  const deltaY = dirY === 0 ? 1e30 : Math.abs(1 / dirY);
  const stepX = dirX < 0 ? -1 : 1;
  const stepY = dirY < 0 ? -1 : 1;
  let sideDistX = dirX < 0 ? (originX - mapX) * deltaX : (mapX + 1 - originX) * deltaX;
  let sideDistY = dirY < 0 ? (originY - mapY) * deltaY : (mapY + 1 - originY) * deltaY;
  let side: 0 | 1 = 0;

  for (let guard = 0; guard < 160; guard += 1) {
    if (sideDistX < sideDistY) {
      sideDistX += deltaX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaY;
      mapY += stepY;
      side = 1;
    }
    const distance = side === 0 ? sideDistX - deltaX : sideDistY - deltaY;
    if (distance > maxDistance) break;
    const value = cellAt(grid, mapX, mapY);
    if (value !== 0) {
      return { hit: true, distance: Math.max(0.0001, distance), cellX: mapX, cellY: mapY, side, value };
    }
  }
  return { hit: false, distance: maxDistance, cellX: mapX, cellY: mapY, side, value: 0 };
}

export function lineOfSight(
  grid: VolcanoGrid,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return true;
  const hit = castRay(grid, x1, y1, Math.atan2(dy, dx), dist);
  return hit.distance >= dist - 0.08;
}

export interface VolcanoSpriteProjection {
  visible: boolean;
  screenX: number;
  halfWidth: number;
  top: number;
  bottom: number;
  distance: number;
  relativeAngle: number;
}

/**
 * Proyección de un sprite a pantalla. La usan tanto el renderizador como la
 * detección de impactos para que el área de daño coincida con lo que se ve.
 */
export function projectVolcanoSprite(
  cameraX: number,
  cameraY: number,
  cameraAngle: number,
  targetX: number,
  targetY: number,
  heightUnits: number,
  spriteAspect: number,
  viewport: VolcanoViewport,
): VolcanoSpriteProjection {
  const dx = targetX - cameraX;
  const dy = targetY - cameraY;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.15 || viewport.width <= 0 || viewport.height <= 0) {
    return {
      visible: false,
      screenX: viewport.width / 2,
      halfWidth: 0,
      top: viewport.height / 2,
      bottom: viewport.height / 2,
      distance,
      relativeAngle: 0,
    };
  }
  const fov = volcanoFovForViewport(viewport);
  const halfFov = fov / 2;
  const verticalScale = volcanoVerticalScale(viewport);
  const planeDistance = viewport.width / 2 / Math.tan(halfFov);
  const relativeAngle = normalizeAngle(Math.atan2(dy, dx) - cameraAngle);
  const tanHalf = Math.tan(halfFov);
  const screenX = viewport.width / 2 + (Math.tan(relativeAngle) / tanHalf) * (viewport.width / 2);
  const wallHeight = (planeDistance * verticalScale) / distance;
  const spriteHeight = wallHeight * heightUnits;
  const spriteWidth = spriteHeight * spriteAspect;
  const bottom = viewport.height * 0.5 + wallHeight / 2;
  const top = bottom - spriteHeight;
  return {
    visible: Math.abs(relativeAngle) <= halfFov + 0.55,
    screenX,
    halfWidth: spriteWidth / 2,
    top,
    bottom,
    distance,
    relativeAngle,
  };
}

function crosshairOnSprite(
  state: VolcanoState,
  targetX: number,
  targetY: number,
  heightUnits: number,
  spriteAspect: number,
  viewport: VolcanoViewport,
): { hit: boolean; distance: number } {
  const projection = projectVolcanoSprite(
    state.x,
    state.y,
    state.angle,
    targetX,
    targetY,
    heightUnits,
    spriteAspect,
    viewport,
  );
  if (!projection.visible) return { hit: false, distance: projection.distance };
  const aimX = viewport.width / 2;
  const aimY = viewport.height / 2;
  const verticalMargin = Math.max(8, viewport.height * 0.025);
  const horizontalMargin = Math.max(10, viewport.width * 0.025);
  return {
    hit:
      Math.abs(aimX - projection.screenX) <= projection.halfWidth * 1.16 + horizontalMargin &&
      aimY >= projection.top - verticalMargin &&
      aimY <= projection.bottom + verticalMargin,
    distance: projection.distance,
  };
}

function bfsDistances(grid: VolcanoGrid, startX: number, startY: number): number[][] {
  const dist: number[][] = Array.from({ length: grid.height }, () =>
    Array.from({ length: grid.width }, () => -1),
  );
  const queue: Array<[number, number]> = [[startX, startY]];
  dist[startY]![startX] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const [x, y] = queue[head]!;
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as const) {
      if (cellAt(grid, nx, ny) !== 0) continue;
      if (dist[ny]?.[nx] !== -1) continue;
      dist[ny]![nx] = dist[y]![x]! + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

function spawnEnemies(grid: VolcanoGrid, rng: () => number): VolcanoEnemy[] {
  const distances = bfsDistances(grid, Math.floor(grid.spawn.x), Math.floor(grid.spawn.y));
  const candidates: Array<{ x: number; y: number; tie: number }> = [];
  for (let y = 1; y < grid.height - 1; y += 1) {
    for (let x = 1; x < grid.width - 1; x += 1) {
      if (grid.cells[y]![x] !== 0) continue;
      const d = distances[y]?.[x] ?? -1;
      if (d < 4) continue;
      const inArena =
        x >= grid.arena.x0 && x <= grid.arena.x1 && y >= grid.arena.y0 && y <= grid.arena.y1;
      const inFinal = x >= 8 && x <= 16 && y < grid.door.y;
      if (inArena || inFinal) continue;
      candidates.push({ x: x + 0.5, y: y + 0.5, tie: rng() });
    }
  }
  candidates.sort((a, b) => a.tie - b.tie);
  const chosen: Array<{ x: number; y: number }> = [];
  for (const candidate of candidates) {
    if (chosen.length >= 10) break;
    if (chosen.some((entry) => Math.hypot(entry.x - candidate.x, entry.y - candidate.y) < 2.2)) {
      continue;
    }
    chosen.push({ x: candidate.x, y: candidate.y });
  }
  return chosen.map((entry, index) => {
    const kind: 'brute' | 'hound' = index % 2 === 0 ? 'brute' : 'hound';
    return {
      id: index + 1,
      kind,
      x: entry.x,
      y: entry.y,
      speed: kind === 'hound' ? 1.3 : 0.95,
      alerted: false,
      hitFlashMs: 0,
    };
  });
}

export function createVolcanoState(rng: () => number = Math.random): VolcanoState {
  const grid = buildVolcanoMaze();
  const enemyRng = mulberry32(0x1a2b3c4d);
  return {
    grid,
    x: grid.spawn.x,
    y: grid.spawn.y,
    angle: grid.spawnAngle,
    hp: VOLCANO_MAX_HP,
    kills: 0,
    cards: rollPracticeCards(rng),
    selected: 1,
    enemies: spawnEnemies(grid, enemyRng),
    boss: {
      x: grid.bossSpawn.x,
      y: grid.bossSpawn.y,
      hp: VOLCANO_BOSS_HP,
      maxHp: VOLCANO_BOSS_HP,
      alive: true,
      fireCooldownMs: 1300,
      hitFlashMs: 0,
      engaged: false,
    },
    projectiles: [],
    doorOpen: false,
    gameOver: false,
    victory: false,
    elapsedMs: 0,
    nextProjectileId: 1,
    hitFlashMs: 0,
  };
}

export function selectVolcanoCard(state: VolcanoState, index: number): boolean {
  if (index !== 0 && index !== 1 && index !== 2) return false;
  if (state.selected === index) return false;
  state.selected = index;
  return true;
}

function moveCircle(
  grid: VolcanoGrid,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
): { x: number; y: number } {
  let nextX = x;
  let nextY = y;
  if (!circleHitsBlocked(grid, nextX + dx, nextY, radius)) nextX += dx;
  if (!circleHitsBlocked(grid, nextX, nextY + dy, radius)) nextY += dy;
  return { x: nextX, y: nextY };
}

export function moveVolcanoPlayer(
  state: VolcanoState,
  forward: number,
  strafe: number,
  deltaMs: number,
): void {
  if (state.gameOver || state.victory) return;
  const dt = Math.max(0, Math.min(100, deltaMs)) / 1000;
  const length = Math.hypot(forward, strafe);
  if (length < 0.001) return;
  const f = forward / Math.max(1, length);
  const s = strafe / Math.max(1, length);
  const cos = Math.cos(state.angle);
  const sin = Math.sin(state.angle);
  const dx = (cos * f - sin * s) * VOLCANO_PLAYER_SPEED * dt;
  const dy = (sin * f + cos * s) * VOLCANO_PLAYER_SPEED * dt;
  const next = moveCircle(
    state.grid,
    state.x,
    state.y,
    dx,
    dy,
    VOLCANO_PLAYER_RADIUS,
  );
  state.x = next.x;
  state.y = next.y;
}

export function rotateVolcanoPlayer(state: VolcanoState, deltaRadians: number): void {
  if (state.gameOver || state.victory) return;
  state.angle = normalizeAngle(state.angle + deltaRadians);
}

function inArena(grid: VolcanoGrid, x: number, y: number): boolean {
  return (
    x >= grid.arena.x0 &&
    x <= grid.arena.x1 + 1 &&
    y >= grid.arena.y0 &&
    y <= grid.arena.y1 + 1
  );
}

function openDoor(state: VolcanoState): void {
  if (state.doorOpen) return;
  state.doorOpen = true;
  state.grid.cells[state.grid.door.y]![state.grid.door.x] = 0;
}

/** Dispara la carta seleccionada hacia el centro de la vista. */
export function fireVolcanoCard(
  state: VolcanoState,
  viewport: VolcanoViewport = VOLCANO_DEFAULT_VIEWPORT,
): VolcanoFireResult | null {
  if (state.gameOver || state.victory) return null;
  const card = state.cards[state.selected];
  if (!card || card.cooldownMs > 0) return null;
  card.cooldownMs = card.reloadMs;

  const wallDistance = castRay(state.grid, state.x, state.y, state.angle).distance;
  let targetEnemy: VolcanoEnemy | null = null;
  let targetEnemyDistance = Infinity;
  for (const enemy of state.enemies) {
    const aim = crosshairOnSprite(
      state,
      enemy.x,
      enemy.y,
      VOLCANO_ENEMY_HEIGHT_UNITS[enemy.kind],
      VOLCANO_SPRITE_ASPECT[enemy.kind],
      viewport,
    );
    if (!aim.hit || aim.distance > wallDistance + 0.25) continue;
    if (aim.distance < targetEnemyDistance) {
      targetEnemy = enemy;
      targetEnemyDistance = aim.distance;
    }
  }

  let bossHit = false;
  if (state.boss.alive) {
    const aim = crosshairOnSprite(
      state,
      state.boss.x,
      state.boss.y,
      VOLCANO_BOSS_HEIGHT_UNITS,
      VOLCANO_SPRITE_ASPECT.boss,
      viewport,
    );
    bossHit =
      aim.hit &&
      aim.distance <= wallDistance + 0.25 &&
      aim.distance < targetEnemyDistance;
  }

  if (targetEnemy) {
    state.enemies = state.enemies.filter((entry) => entry.id !== targetEnemy!.id);
    state.kills += 1;
    return {
      card,
      hit: 'enemy',
      targetId: targetEnemy.id,
      enemy: targetEnemy,
      damage: card.damage,
    };
  }

  if (bossHit) {
    state.boss.hp = Math.max(0, state.boss.hp - card.damage);
    state.boss.hitFlashMs = 220;
    state.boss.engaged = true;
    const bossDefeated = state.boss.hp <= 0;
    if (bossDefeated) {
      state.boss.alive = false;
      state.kills += 1;
      openDoor(state);
    }
    return {
      card,
      hit: 'boss',
      targetId: 0,
      damage: card.damage,
      bossHp: state.boss.hp,
      bossDefeated,
      doorOpened: bossDefeated,
    };
  }

  return { card, hit: null, damage: card.damage };
}

export function advanceVolcano(state: VolcanoState, deltaMs: number): VolcanoEvent[] {
  if (state.gameOver || state.victory) return [];
  const events: VolcanoEvent[] = [];
  const dtMs = Math.max(0, Math.min(100, deltaMs));
  const dt = dtMs / 1000;
  state.elapsedMs += dtMs;

  for (const card of state.cards) {
    card.cooldownMs = Math.max(0, card.cooldownMs - dtMs);
  }
  state.hitFlashMs = Math.max(0, state.hitFlashMs - dtMs);
  state.boss.hitFlashMs = Math.max(0, state.boss.hitFlashMs - dtMs);
  for (const enemy of state.enemies) {
    enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dtMs);
  }

  let damageTaken = 0;
  for (const enemy of [...state.enemies]) {
    const dx = state.x - enemy.x;
    const dy = state.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const seesPlayer =
      dist < 7.5 && lineOfSight(state.grid, enemy.x, enemy.y, state.x, state.y);
    if (seesPlayer || dist < 2.4) enemy.alerted = true;
    if (enemy.alerted && dist > 0.0001) {
      const step = enemy.speed * dt;
      const moved = moveCircle(
        state.grid,
        enemy.x,
        enemy.y,
        (dx / dist) * step,
        (dy / dist) * step,
        VOLCANO_ENEMY_RADIUS,
      );
      enemy.x = moved.x;
      enemy.y = moved.y;
    }
    const newDist = Math.hypot(state.x - enemy.x, state.y - enemy.y);
    if (newDist < 0.52) {
      state.enemies = state.enemies.filter((entry) => entry.id !== enemy.id);
      damageTaken += 1;
      events.push({ type: 'enemyRemoved', enemy });
    }
  }

  const boss = state.boss;
  if (boss.alive) {
    const distToPlayer = Math.hypot(state.x - boss.x, state.y - boss.y);
    const canSee =
      distToPlayer < 9 && lineOfSight(state.grid, boss.x, boss.y, state.x, state.y);
    if (inArena(state.grid, state.x, state.y) || (canSee && distToPlayer < 7)) {
      boss.engaged = true;
    }
    boss.fireCooldownMs -= dtMs;
    if (boss.engaged && canSee && distToPlayer > 0.3 && boss.fireCooldownMs <= 0) {
      boss.fireCooldownMs = Math.max(650, 1450 - state.elapsedMs * 0.008);
      const projectile: VolcanoProjectile = {
        id: state.nextProjectileId,
        x: boss.x,
        y: boss.y,
        vx: ((state.x - boss.x) / distToPlayer) * 2.5,
        vy: ((state.y - boss.y) / distToPlayer) * 2.5,
        lifeMs: 4500,
      };
      state.nextProjectileId += 1;
      state.projectiles.push(projectile);
      events.push({ type: 'bossShot', projectile });
    }
  }

  for (const projectile of [...state.projectiles]) {
    const next = moveCircle(
      state.grid,
      projectile.x,
      projectile.y,
      projectile.vx * dt,
      projectile.vy * dt,
      0.14,
    );
    const blocked = next.x === projectile.x && next.y === projectile.y;
    projectile.x = next.x;
    projectile.y = next.y;
    projectile.lifeMs -= dtMs;
    if (blocked || projectile.lifeMs <= 0) {
      state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
      continue;
    }
    if (Math.hypot(projectile.x - state.x, projectile.y - state.y) < 0.42) {
      state.projectiles = state.projectiles.filter((entry) => entry.id !== projectile.id);
      damageTaken += 1;
    }
  }

  if (damageTaken > 0) {
    state.hp = Math.max(0, state.hp - damageTaken);
    state.hitFlashMs = 420;
    events.push({ type: 'playerHit', hp: state.hp });
    if (state.hp <= 0) {
      state.gameOver = true;
      events.push({ type: 'gameOver' });
      return events;
    }
  }

  if (state.doorOpen) {
    const altarX = state.grid.altar.x + 0.5;
    const altarY = state.grid.altar.y + 0.5;
    if (Math.hypot(state.x - altarX, state.y - altarY) < 0.72) {
      state.victory = true;
      events.push({ type: 'victory' });
    }
  }

  return events;
}

export function applyVolcanoReward(state: VolcanoState): void {
  openDoor(state);
}

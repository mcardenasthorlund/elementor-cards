import type { PracticeCard } from './story-practice.model';
import { rollPracticeCards } from './story-practice.model';

export type VolcanoCell = 0 | 1 | 2 | 3;

export const VOLCANO_SIZE = 21;
export const VOLCANO_PLAYER_RADIUS = 0.22;
export const VOLCANO_PLAYER_SPEED = 2.75;
export const VOLCANO_MAX_HP = 10;
export const VOLCANO_BOSS_HP = 30;
export const VOLCANO_BOSS_RADIUS = 0.56;
export const VOLCANO_ENEMY_RADIUS = 0.36;
export const VOLCANO_FOV = (72 * Math.PI) / 180;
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
  const width = VOLCANO_SIZE;
  const height = VOLCANO_SIZE;
  const cells: VolcanoCell[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 1 as VolcanoCell),
  );
  const rng = mulberry32(seed);
  const stack: Array<[number, number]> = [[1, 19]];
  cells[19]![1] = 0;

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1]!;
    const neighbors = shuffled(
      [
        [cx + 2, cy],
        [cx - 2, cy],
        [cx, cy + 2],
        [cx, cy - 2],
      ].filter(
        ([nx, ny]) => nx >= 1 && nx < width - 1 && ny >= 1 && ny < height - 1 && cells[ny]![nx] === 1,
      ),
      rng,
    );
    const next = neighbors[0];
    if (!next) {
      stack.pop();
      continue;
    }
    const [nx, ny] = next;
    cells[(cy + ny) / 2]![(cx + nx) / 2] = 0;
    cells[ny]![nx] = 0;
    stack.push([nx, ny]);
  }

  // Abre algunos bucles para que haya rutas alternativas y escapes.
  for (let y = 2; y < height - 2; y += 1) {
    for (let x = 2; x < width - 2; x += 1) {
      if (cells[y]![x] !== 1) continue;
      const horizontal = cells[y]![x - 1] === 0 && cells[y]![x + 1] === 0;
      const vertical = cells[y - 1]![x] === 0 && cells[y + 1]![x] === 0;
      if ((horizontal || vertical) && rng() < 0.16) cells[y]![x] = 0;
    }
  }

  const arena = { x0: 6, x1: 14, y0: 4, y1: 9 };
  for (let y = arena.y0; y <= arena.y1; y += 1) {
    for (let x = arena.x0; x <= arena.x1; x += 1) cells[y]![x] = 0;
  }
  // Cámara final (filas 1-2) y puerta de lava en (10,3).
  for (let y = 1; y <= 2; y += 1) {
    for (let x = 7; x <= 13; x += 1) cells[y]![x] = 0;
  }
  const door = { x: 10, y: 3 };
  const altar = { x: 10, y: 1 };
  cells[door.y]![door.x] = 2;
  // El altar se dibuja como sprite; su celda es transitable.
  cells[altar.y]![altar.x] = 0;

  return {
    width,
    height,
    cells,
    spawn: { x: 7.5, y: 19.5 },
    spawnAngle: 0,
    bossSpawn: { x: 10.5, y: 6.5 },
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
      const inFinal = y <= 2 && x >= 7 && x <= 13;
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
export function fireVolcanoCard(state: VolcanoState): VolcanoFireResult | null {
  if (state.gameOver || state.victory) return null;
  const card = state.cards[state.selected];
  if (!card || card.cooldownMs > 0) return null;
  card.cooldownMs = card.reloadMs;

  const wallDistance = castRay(state.grid, state.x, state.y, state.angle).distance;
  let targetEnemy: VolcanoEnemy | null = null;
  let targetEnemyDistance = Infinity;
  for (const enemy of state.enemies) {
    const dx = enemy.x - state.x;
    const dy = enemy.y - state.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= wallDistance || dist >= targetEnemyDistance) continue;
    const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - state.angle));
    if (diff <= Math.atan2(VOLCANO_ENEMY_RADIUS, Math.max(0.25, dist))) {
      targetEnemy = enemy;
      targetEnemyDistance = dist;
    }
  }

  let bossHit = false;
  if (state.boss.alive) {
    const dx = state.boss.x - state.x;
    const dy = state.boss.y - state.y;
    const dist = Math.hypot(dx, dy);
    const diff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - state.angle));
    if (
      dist < wallDistance &&
      dist < targetEnemyDistance &&
      diff <= Math.atan2(VOLCANO_BOSS_RADIUS, Math.max(0.3, dist))
    ) {
      bossHit = true;
    }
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

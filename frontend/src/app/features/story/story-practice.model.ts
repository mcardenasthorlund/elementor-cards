import type { Element } from '@shared/models/card.model';

export type PracticeCardDamage = 1 | 2 | 3;
export type PracticeReloadMs = 250 | 500 | 1000;
export type PracticeEnemyKind = 'brute' | 'hound';

export interface PracticeCard {
  id: number;
  element: Element;
  damage: PracticeCardDamage;
  reloadMs: PracticeReloadMs;
  cooldownMs: number;
}

export interface PracticeEnemy {
  id: number;
  kind: PracticeEnemyKind;
  lane: number;
  progress: number;
  speed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmount: number;
  jitterPhase: number;
}

export interface PracticeState {
  cards: PracticeCard[];
  selected: 0 | 1 | 2;
  hp: number;
  kills: number;
  enemies: PracticeEnemy[];
  elapsedMs: number;
  spawnCooldownMs: number;
  nextId: number;
  gameOver: boolean;
}

export interface PracticeFireResult {
  card: PracticeCard;
  hit: PracticeEnemy | null;
}

export type PracticeEvent =
  | { type: 'spawn'; enemy: PracticeEnemy }
  | { type: 'enemyReached'; enemy: PracticeEnemy }
  | { type: 'hpChanged'; hp: number }
  | { type: 'gameOver'; kills: number };

export interface PracticeScreenBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  scale: number;
}

export const PRACTICE_MAX_HP = 10;
export const PRACTICE_CARD_COUNT = 3;

export const PRACTICE_ELEMENTS: readonly Element[] = [
  'fuego',
  'agua',
  'tierra',
  'viento',
  'rayo',
  'hielo',
  'luz',
  'oscuridad',
  'gravedad',
];

export const PRACTICE_ENEMY_SPRITES: Record<PracticeEnemyKind, string> = {
  brute: 'assets/story/fuego/practice/enemy-brute.png',
  hound: 'assets/story/fuego/practice/enemy-hound.png',
};


export const PRACTICE_ENEMY_BASE_HEIGHT = 170;
export const PRACTICE_LANES = [0.16, 0.32, 0.5, 0.68, 0.84] as const;
export const PRACTICE_MAX_ENEMIES = 18;

/** Probabilidades acumuladas: daño 1 (50 %), 2 (30 %), 3 (20 %). */
export const PRACTICE_DAMAGE_THRESHOLDS = [0.5, 0.8] as const;
/** Probabilidades acumuladas: recarga 250 ms (20 %), 500 ms (45 %), 1000 ms (35 %). */
export const PRACTICE_RELOAD_THRESHOLDS = [0.2, 0.65] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function rollDamage(rng: () => number): PracticeCardDamage {
  const roll = rng();
  if (roll < PRACTICE_DAMAGE_THRESHOLDS[0]) return 1;
  if (roll < PRACTICE_DAMAGE_THRESHOLDS[1]) return 2;
  return 3;
}

function rollReload(rng: () => number): PracticeReloadMs {
  const roll = rng();
  if (roll < PRACTICE_RELOAD_THRESHOLDS[0]) return 250;
  if (roll < PRACTICE_RELOAD_THRESHOLDS[1]) return 500;
  return 1000;
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.floor(rng() * (index + 1)));
    [copy[index], copy[swapIndex]] = [copy[swapIndex]!, copy[index]!];
  }
  return copy;
}

/** Asigna tres cartas de elementos distintos con daño y recarga aleatorios. */
export function rollPracticeCards(rng: () => number = Math.random): PracticeCard[] {
  const elements = shuffled(PRACTICE_ELEMENTS, rng).slice(0, PRACTICE_CARD_COUNT);
  return elements.map((element, index) => ({
    id: index + 1,
    element,
    damage: rollDamage(rng),
    reloadMs: rollReload(rng),
    cooldownMs: 0,
  }));
}

export function createPracticeState(rng: () => number = Math.random): PracticeState {
  return {
    cards: rollPracticeCards(rng),
    selected: 1,
    hp: PRACTICE_MAX_HP,
    kills: 0,
    enemies: [],
    elapsedMs: 0,
    spawnCooldownMs: 1100,
    nextId: 1,
    gameOver: false,
  };
}

/** Intervalo entre apariciones: empieza holgado y se acelera con el tiempo. */
export function spawnIntervalMs(elapsedMs: number, rng: () => number = Math.random): number {
  const ramp = clamp(elapsedMs / 90_000, 0, 1);
  const base = 1500 - ramp * 850;
  return Math.round(base * (0.8 + rng() * 0.4));
}

export function enemyApproachSpeed(elapsedMs: number, rng: () => number = Math.random): number {
  const ramp = clamp(elapsedMs / 90_000, 0, 1);
  const base = 0.105 + ramp * 0.095;
  return base * (0.85 + rng() * 0.3);
}

export function spawnEnemy(state: PracticeState, rng: () => number = Math.random): PracticeEnemy {
  const lane = Math.min(
    PRACTICE_LANES.length - 1,
    Math.max(0, Math.floor(rng() * PRACTICE_LANES.length)),
  );
  const enemy: PracticeEnemy = {
    id: state.nextId,
    kind: rng() < 0.56 ? 'brute' : 'hound',
    lane,
    progress: 0,
    speed: enemyApproachSpeed(state.elapsedMs, rng),
    swayPhase: rng() * Math.PI * 2,
    swaySpeed: 1.8 + rng() * 1.9,
    swayAmount: 0.035 + rng() * 0.045,
    jitterPhase: rng() * Math.PI * 2,
  };
  state.nextId += 1;
  state.enemies.push(enemy);
  return enemy;
}

/** Posición horizontal normalizada (0..1) con vaivén errático según el progreso. */
export function enemyNormalizedX(enemy: PracticeEnemy, elapsedMs: number): number {
  const base = PRACTICE_LANES[enemy.lane] ?? 0.5;
  const sway =
    Math.sin(elapsedMs * 0.001 * enemy.swaySpeed + enemy.swayPhase) * enemy.swayAmount +
    Math.sin(elapsedMs * 0.001 * enemy.swaySpeed * 2.7 + enemy.jitterPhase) *
      enemy.swayAmount *
      0.45;
  const amplitude = 0.5 + enemy.progress * 0.65;
  return clamp(base + sway * amplitude, 0.07, 0.93);
}

export function enemyNormalizedY(enemy: PracticeEnemy): number {
  return 0.18 + enemy.progress * 0.54;
}

/** Caja de impacto aproximada del sprite en píxeles de pantalla. */
export function enemyScreenBox(
  enemy: PracticeEnemy,
  elapsedMs: number,
  arenaWidth: number,
  arenaHeight: number,
): PracticeScreenBox {
  const scale = 0.34 + enemy.progress * 1.1;
  const height = PRACTICE_ENEMY_BASE_HEIGHT * scale;
  const width = height * 0.82;
  const cx = enemyNormalizedX(enemy, elapsedMs) * arenaWidth;
  const groundY = enemyNormalizedY(enemy) * arenaHeight;
  return {
    cx,
    cy: groundY - height * 0.48,
    halfW: width * 0.34,
    halfH: height * 0.42,
    scale,
  };
}

function hitTest(
  enemy: PracticeEnemy,
  elapsedMs: number,
  aim: { x: number; y: number },
  arenaWidth: number,
  arenaHeight: number,
  assist: number,
): boolean {
  const box = enemyScreenBox(enemy, elapsedMs, arenaWidth, arenaHeight);
  return (
    Math.abs(aim.x - box.cx) <= box.halfW + assist &&
    Math.abs(aim.y - box.cy) <= box.halfH + assist
  );
}

export function findEnemyAt(
  state: PracticeState,
  aim: { x: number; y: number },
  arenaWidth: number,
  arenaHeight: number,
  assist = 10,
): PracticeEnemy | null {
  let target: PracticeEnemy | null = null;
  for (const enemy of state.enemies) {
    if (!hitTest(enemy, state.elapsedMs, aim, arenaWidth, arenaHeight, assist)) continue;
    if (!target || enemy.progress > target.progress) target = enemy;
  }
  return target;
}

/**
 * Dispara la carta seleccionada si su recarga está lista. Cada impacto elimina
 * al enemigo (1 de vida); el daño de la carta queda registrado para el futuro.
 */
export function fireSelectedCard(
  state: PracticeState,
  aim: { x: number; y: number },
  arenaWidth: number,
  arenaHeight: number,
): PracticeFireResult | null {
  if (state.gameOver) return null;
  const card = state.cards[state.selected];
  if (!card || card.cooldownMs > 0) return null;

  card.cooldownMs = card.reloadMs;
  const target = findEnemyAt(state, aim, arenaWidth, arenaHeight);
  if (target) {
    state.enemies = state.enemies.filter((enemy) => enemy.id !== target.id);
    state.kills += 1;
  }
  return { card, hit: target };
}

export function selectPracticeCard(state: PracticeState, index: number): boolean {
  if (index !== 0 && index !== 1 && index !== 2) return false;
  if (state.selected === index) return false;
  state.selected = index;
  return true;
}

/** Avanza el bucle: recargas, aparición, movimiento y golpes al jugador. */
export function advancePractice(
  state: PracticeState,
  deltaMs: number,
  rng: () => number = Math.random,
): PracticeEvent[] {
  if (state.gameOver) return [];
  const events: PracticeEvent[] = [];
  const dt = Math.max(0, Math.min(100, deltaMs));
  state.elapsedMs += dt;

  for (const card of state.cards) {
    card.cooldownMs = Math.max(0, card.cooldownMs - dt);
  }

  state.spawnCooldownMs -= dt;
  if (state.spawnCooldownMs <= 0) {
    if (state.enemies.length < PRACTICE_MAX_ENEMIES) {
      const enemy = spawnEnemy(state, rng);
      events.push({ type: 'spawn', enemy });
    }
    state.spawnCooldownMs = spawnIntervalMs(state.elapsedMs, rng);
  }

  const reached: PracticeEnemy[] = [];
  for (const enemy of state.enemies) {
    enemy.progress += enemy.speed * (dt / 1000);
    if (enemy.progress >= 1) reached.push(enemy);
  }
  if (reached.length > 0) {
    const ids = new Set(reached.map((enemy) => enemy.id));
    state.enemies = state.enemies.filter((enemy) => !ids.has(enemy.id));
    for (const enemy of reached) {
      state.hp = Math.max(0, state.hp - 1);
      events.push({ type: 'enemyReached', enemy });
      events.push({ type: 'hpChanged', hp: state.hp });
      if (state.hp <= 0) {
        state.gameOver = true;
        events.push({ type: 'gameOver', kills: state.kills });
        break;
      }
    }
  }
  return events;
}

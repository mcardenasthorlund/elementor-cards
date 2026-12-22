import { describe, expect, it } from 'vitest';
import {
  PRACTICE_ENEMY_SPRITES,
  PRACTICE_MAX_HP,
  advancePractice,
  createPracticeState,
  enemyApproachSpeed,
  enemyNormalizedX,
  enemyNormalizedY,
  enemyScreenBox,
  fireSelectedCard,
  rollPracticeCards,
  selectPracticeCard,
  spawnEnemy,
  spawnIntervalMs,
  type PracticeEnemy,
  type PracticeState,
} from './story-practice.model';

function enemyAt(overrides: Partial<PracticeEnemy> = {}): PracticeEnemy {
  return {
    id: 99,
    kind: 'brute',
    lane: 2,
    progress: 0.5,
    speed: 0.1,
    swayPhase: 0,
    swaySpeed: 1,
    swayAmount: 0.04,
    jitterPhase: 0,
    ...overrides,
  };
}

function quietState(): PracticeState {
  const state = createPracticeState(() => 0.4);
  state.spawnCooldownMs = 999_999;
  return state;
}

describe('story-practice model', () => {
  it('asigna tres cartas de elementos distintos con la carta central seleccionada', () => {
    const state = createPracticeState(() => 0.42);
    expect(state.cards).toHaveLength(3);
    expect(new Set(state.cards.map((card) => card.element)).size).toBe(3);
    expect(state.selected).toBe(1);
    expect(state.hp).toBe(PRACTICE_MAX_HP);
    expect(state.kills).toBe(0);
    expect(state.gameOver).toBe(false);
    for (const card of state.cards) {
      expect([1, 2, 3]).toContain(card.damage);
      expect([250, 500, 1000]).toContain(card.reloadMs);
    }
  });

  it('respeta los tramos de daño y recarga', () => {
    const low = rollPracticeCards(() => 0.1);
    expect(low.every((card) => card.damage === 1 && card.reloadMs === 250)).toBe(true);

    const mid = rollPracticeCards(() => 0.6);
    expect(mid.every((card) => card.damage === 2 && card.reloadMs === 500)).toBe(true);

    const high = rollPracticeCards(() => 0.9);
    expect(high.every((card) => card.damage === 3 && card.reloadMs === 1000)).toBe(true);
  });

  it('permite cambiar la carta seleccionada solo entre 0, 1 y 2', () => {
    const state = quietState();
    expect(selectPracticeCard(state, 0)).toBe(true);
    expect(state.selected).toBe(0);
    expect(selectPracticeCard(state, 0)).toBe(false);
    expect(selectPracticeCard(state, 2)).toBe(true);
    expect(state.selected).toBe(2);
    expect(selectPracticeCard(state, 5)).toBe(false);
    expect(state.selected).toBe(2);
  });

  it('dispara sola cuando la recarga está lista y elimina al enemigo apuntado', () => {
    const state = quietState();
    const enemy = enemyAt();
    state.enemies = [enemy];
    const box = enemyScreenBox(enemy, state.elapsedMs, 1000, 700);
    const shot = fireSelectedCard(state, { x: box.cx, y: box.cy }, 1000, 700);

    expect(shot?.hit?.id).toBe(enemy.id);
    expect(shot?.card.damage).toBeGreaterThanOrEqual(1);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(shot?.card.cooldownMs).toBe(shot?.card.reloadMs);
    expect(fireSelectedCard(state, { x: box.cx, y: box.cy }, 1000, 700)).toBeNull();

    let remaining = (shot?.card.reloadMs ?? 250) - 1;
    while (remaining > 0) {
      const step = Math.min(50, remaining);
      advancePractice(state, step, () => 0.5);
      remaining -= step;
    }
    expect(fireSelectedCard(state, { x: 10, y: 10 }, 1000, 700)).toBeNull();
    advancePractice(state, 1, () => 0.5);
    expect(fireSelectedCard(state, { x: 10, y: 10 }, 1000, 700)).not.toBeNull();
  });

  it('falla el disparo sin enemigo bajo la mira pero consume la recarga', () => {
    const state = quietState();
    const shot = fireSelectedCard(state, { x: 500, y: 300 }, 1000, 700);
    expect(shot).not.toBeNull();
    expect(shot?.hit).toBeNull();
    expect(state.kills).toBe(0);
    expect(shot?.card.cooldownMs).toBe(shot?.card.reloadMs);
  });

  it('las recargas son independientes por carta', () => {
    const state = quietState();
    state.cards[0]!.reloadMs = 250;
    state.cards[1]!.reloadMs = 1000;
    state.cards[0]!.cooldownMs = 0;
    state.cards[1]!.cooldownMs = 0;

    state.selected = 1;
    fireSelectedCard(state, { x: 5, y: 5 }, 1000, 700);
    expect(state.cards[1]!.cooldownMs).toBe(1000);
    expect(state.cards[0]!.cooldownMs).toBe(0);

    selectPracticeCard(state, 0);
    const second = fireSelectedCard(state, { x: 5, y: 5 }, 1000, 700);
    expect(second?.card.id).toBe(state.cards[0]!.id);
    expect(second?.card.cooldownMs).toBe(250);
  });

  it('un enemigo que llega resta 1 de vida y desaparece', () => {
    const state = quietState();
    state.enemies = [enemyAt({ progress: 0.99, speed: 1 })];
    const events = advancePractice(state, 100, () => 0.5);

    expect(state.hp).toBe(PRACTICE_MAX_HP - 1);
    expect(state.enemies).toHaveLength(0);
    expect(events.some((event) => event.type === 'enemyReached')).toBe(true);
    expect(events.some((event) => event.type === 'hpChanged' && event.hp === 9)).toBe(true);
  });

  it('termina la práctica cuando la vida llega a 0 y no sigue avanzando', () => {
    const state = quietState();
    state.hp = 2;
    state.enemies = [
      enemyAt({ id: 1, progress: 0.99, speed: 1 }),
      enemyAt({ id: 2, progress: 0.99, speed: 1 }),
    ];
    const events = advancePractice(state, 100, () => 0.5);

    expect(state.hp).toBe(0);
    expect(state.gameOver).toBe(true);
    expect(events.some((event) => event.type === 'gameOver')).toBe(true);
    expect(advancePractice(state, 500, () => 0.5)).toEqual([]);
    expect(fireSelectedCard(state, { x: 100, y: 100 }, 1000, 700)).toBeNull();
  });

  it('genera enemigos con el tiempo y acelera la dificultad', () => {
    const state = quietState();
    state.spawnCooldownMs = 10;
    const events = advancePractice(state, 20, () => 0.4);
    expect(events.some((event) => event.type === 'spawn')).toBe(true);
    expect(state.enemies.length).toBeGreaterThan(0);
    expect(spawnIntervalMs(90_000, () => 0.5)).toBeLessThan(spawnIntervalMs(0, () => 0.5));
    expect(enemyApproachSpeed(90_000, () => 0.5)).toBeGreaterThan(enemyApproachSpeed(0, () => 0.5));
  });

  it('mueve a los enemigos de forma errática sin salirse de la pantalla', () => {
    const state = quietState();
    const enemy = spawnEnemy(state, () => 0.5);
    const startX = enemyNormalizedX(enemy, 0);
    const samples = [500, 1000, 1500, 2000, 2500].map((time) =>
      enemyNormalizedX(enemy, time),
    );
    expect(samples.some((x) => x !== startX)).toBe(true);
    for (const x of [startX, ...samples]) {
      expect(x).toBeGreaterThanOrEqual(0.07);
      expect(x).toBeLessThanOrEqual(0.93);
    }
    enemy.progress = 0.9;
    expect(enemyNormalizedY(enemy)).toBeGreaterThan(0.6);
  });

  it('usa sprites ilustrados para los enemigos', () => {
    expect(PRACTICE_ENEMY_SPRITES.brute).toMatch(/enemy-brute\.png$/);
    expect(PRACTICE_ENEMY_SPRITES.hound).toMatch(/enemy-hound\.png$/);
  });
});

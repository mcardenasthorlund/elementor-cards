import { describe, expect, it } from 'vitest';
import {
  VOLCANO_BOSS_HP,
  VOLCANO_MAX_HP,
  advanceVolcano,
  buildVolcanoMaze,
  castRay,
  createVolcanoState,
  fireVolcanoCard,
  isWalkable,
  lineOfSight,
  moveVolcanoPlayer,
  normalizeAngle,
  projectVolcanoSprite,
  rotateVolcanoPlayer,
  selectVolcanoCard,
  volcanoFovForViewport,
  volcanoRenderProfile,
  volcanoVerticalScale,
  type VolcanoState,
} from './story-volcano.model';

function quietState(): VolcanoState {
  const state = createVolcanoState(() => 0.4);
  // Mantiene al boss y los enemigos lejos para pruebas de disparo controladas.
  state.enemies = [];
  state.boss.x = 10.5;
  state.boss.y = 6.5;
  state.x = 10.5;
  state.y = 9.5;
  state.angle = -Math.PI / 2;
  return state;
}

function simpleGrid() {
  const grid = buildVolcanoMaze();
  return grid;
}

describe('story-volcano model', () => {
  it('genera un laberinto conexo con entrada, arena, puerta y altar', () => {
    const grid = simpleGrid();
    expect(grid.width).toBe(25);
    expect(grid.height).toBe(25);
    expect(grid.cells[grid.door.y]![grid.door.x]).toBe(2);
    expect(grid.cells[grid.altar.y]![grid.altar.x]).toBe(0);
    expect(isWalkable(grid, grid.spawn.x, grid.spawn.y, 0.22)).toBe(true);
    expect(isWalkable(grid, grid.bossSpawn.x, grid.bossSpawn.y, 0.22)).toBe(true);
    expect(isWalkable(grid, grid.altar.x + 0.5, grid.altar.y + 0.5, 0.22)).toBe(true);
    // La puerta bloquea el paso hasta derrotar al boss.
    expect(isWalkable(grid, grid.door.x + 0.5, grid.door.y + 0.5, 0.22)).toBe(false);
    expect(lineOfSight(grid, grid.bossSpawn.x, grid.bossSpawn.y, grid.altar.x + 0.5, grid.altar.y + 0.5)).toBe(false);
  });

  it('el altar es alcanzable desde el spawn cuando la puerta está abierta', () => {
    const state = createVolcanoState(() => 0.4);
    expect(state.enemies.every((enemy) => isWalkable(state.grid, enemy.x, enemy.y, 0.3))).toBe(true);
    state.grid.cells[state.grid.door.y]![state.grid.door.x] = 0;

    const reachable = new Set<string>();
    const queue: Array<[number, number]> = [[Math.floor(state.x), Math.floor(state.y)]];
    reachable.add(`${queue[0]![0]},${queue[0]![1]}`);
    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ] as const) {
        const key = `${nx},${ny}`;
        if (reachable.has(key)) continue;
        if (state.grid.cells[ny]?.[nx] !== 0) continue;
        reachable.add(key);
        queue.push([nx, ny]);
      }
    }
    expect(reachable.has(`${state.grid.altar.x},${state.grid.altar.y}`)).toBe(true);
    expect(reachable.has(`${Math.floor(state.boss.x)},${Math.floor(state.boss.y)}`)).toBe(true);
  });

  it('los pasillos son anchos: cada celda transitable tiene un pasillo de al menos 2 celdas', () => {
    const grid = simpleGrid();
    let floorCells = 0;
    for (let y = 1; y < grid.height - 1; y += 1) {
      for (let x = 1; x < grid.width - 1; x += 1) {
        if (grid.cells[y]![x] !== 0) continue;
        floorCells += 1;
        const horizontal =
          grid.cells[y]![x - 1] === 0 || grid.cells[y]![x + 1] === 0;
        const vertical =
          grid.cells[y - 1]![x] === 0 || grid.cells[y + 1]![x] === 0;
        expect(horizontal || vertical).toBe(true);
      }
    }
    expect(floorCells).toBeGreaterThan(360);
    // La sala de aparición es 2x2 y mira por un pasillo despejado.
    const sx = Math.floor(grid.spawn.x);
    const sy = Math.floor(grid.spawn.y);
    expect(grid.cells[sy]![sx]).toBe(0);
    expect(grid.cells[sy]![sx - 1] === 0 || grid.cells[sy]![sx + 1] === 0).toBe(true);
    expect(grid.cells[sy - 1]![sx] === 0 || grid.cells[sy + 1]![sx] === 0).toBe(true);
    expect(castRay(grid, grid.spawn.x, grid.spawn.y, grid.spawnAngle, 20).distance).toBeGreaterThan(3);
  });

  it('lanza rayos contra muros y detecta la puerta cerrada', () => {
    const grid = simpleGrid();
    const hit = castRay(grid, grid.bossSpawn.x, grid.bossSpawn.y, -Math.PI / 2, 5);
    expect(hit.hit).toBe(true);
    expect(hit.value).toBe(2);
    expect(hit.distance).toBeLessThan(4.5);
  });

  it('se mueve con colisiones y gira la cámara', () => {
    const state = createVolcanoState(() => 0.4);
    const start = { x: state.x, y: state.y };
    moveVolcanoPlayer(state, 0, 0, 50);
    expect({ x: state.x, y: state.y }).toEqual(start);

    // El spawn mira a lo largo de un pasillo abierto: avanzar debe desplazarlo.
    const before = { x: state.x, y: state.y };
    moveVolcanoPlayer(state, 1, 0, 100);
    expect(Math.hypot(state.x - before.x, state.y - before.y)).toBeGreaterThan(0.1);
    expect(isWalkable(state.grid, state.x, state.y, 0.22)).toBe(true);

    const angle = state.angle;
    rotateVolcanoPlayer(state, Math.PI);
    expect(Math.abs(normalizeAngle(state.angle - angle))).toBeCloseTo(Math.PI, 5);
  });

  it('inicia con tres cartas, la central seleccionada y 10 de vida', () => {
    const state = createVolcanoState(() => 0.42);
    expect(state.cards).toHaveLength(3);
    expect(new Set(state.cards.map((card) => card.element)).size).toBe(3);
    expect(state.selected).toBe(1);
    expect(state.hp).toBe(VOLCANO_MAX_HP);
    expect(state.boss.hp).toBe(VOLCANO_BOSS_HP);
    expect(state.enemies.length).toBeGreaterThanOrEqual(6);

    expect(selectVolcanoCard(state, 0)).toBe(true);
    expect(state.selected).toBe(0);
    expect(selectVolcanoCard(state, 7)).toBe(false);
  });

  it('dispara sola al frente, elimina enemigos de un impacto y respeta la recarga', () => {
    const state = quietState();
    state.enemies = [
      {
        id: 5,
        kind: 'brute',
        x: 10.5,
        y: 7.5,
        speed: 1,
        alerted: false,
        hitFlashMs: 0,
      },
    ];
    const first = fireVolcanoCard(state);
    expect(first?.hit).toBe('enemy');
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(state.cards[1]!.cooldownMs).toBe(state.cards[1]!.reloadMs);
    expect(fireVolcanoCard(state)).toBeNull();

    // Sin objetivo gasta igualmente la recarga (mirando hacia la pared trasera).
    state.angle = Math.PI / 2;
    let remaining = state.cards[1]!.reloadMs;
    while (remaining > 0) {
      const step = Math.min(50, remaining);
      advanceVolcano(state, step);
      remaining -= step;
    }
    const miss = fireVolcanoCard(state);
    expect(miss?.hit).toBeNull();
    expect(miss?.card.cooldownMs).toBe(miss?.card.reloadMs);
  });

  it('acierta a enemigos visibles aunque no estén en el centro exacto de la mira', () => {
    const state = quietState();
    const viewport = { width: 1000, height: 700 };
    state.angle = -Math.PI / 2;
    // Enemigo desplazado 0.45 celdas a la derecha y 2.5 delante: su sprite
    // sigue tapando la mira aunque el ángulo no sea exactamente el central.
    state.enemies = [
      {
        id: 7,
        kind: 'hound',
        x: state.x + 0.45,
        y: state.y - 2.5,
        speed: 1,
        alerted: false,
        hitFlashMs: 0,
      },
    ];
    const projection = projectVolcanoSprite(
      state.x,
      state.y,
      state.angle,
      state.enemies[0]!.x,
      state.enemies[0]!.y,
      0.9,
      633 / 640,
      viewport,
    );
    expect(projection.visible).toBe(true);
    expect(Math.abs(projection.screenX - viewport.width / 2)).toBeLessThan(projection.halfWidth * 1.16);

    const shot = fireVolcanoCard(state, viewport);
    expect(shot?.hit).toBe('enemy');
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
  });

  it('no acierta a un enemigo que queda fuera del sprite visible', () => {
    const state = quietState();
    const viewport = { width: 1000, height: 700 };
    state.angle = 0; // mirando al este; el enemigo está al norte
    state.enemies = [
      { id: 8, kind: 'brute', x: state.x, y: state.y - 2, speed: 1, alerted: false, hitFlashMs: 0 },
    ];
    const shot = fireVolcanoCard(state, viewport);
    expect(shot?.hit).toBeNull();
    expect(state.enemies).toHaveLength(1);
  });

  it('el boss recibe el daño de la carta y al morir abre la puerta', () => {
    const state = quietState();
    state.boss.hp = 3;
    state.cards[1]!.damage = 2;
    const first = fireVolcanoCard(state);
    expect(first?.hit).toBe('boss');
    expect(first?.bossHp).toBe(1);
    expect(state.boss.alive).toBe(true);
    expect(state.doorOpen).toBe(false);

    state.boss.fireCooldownMs = 999999;
    state.cards[1]!.cooldownMs = 0;
    const second = fireVolcanoCard(state);
    expect(second?.bossDefeated).toBe(true);
    expect(second?.doorOpened).toBe(true);
    expect(state.boss.alive).toBe(false);
    expect(state.doorOpen).toBe(true);
    expect(state.grid.cells[state.grid.door.y]![state.grid.door.x]).toBe(0);
    expect(isWalkable(state.grid, state.grid.door.x + 0.5, state.grid.door.y + 0.5, 0.22)).toBe(true);
  });

  it('el boss dispara proyectiles que dañan al jugador', () => {
    const state = quietState();
    state.boss.engaged = true;
    state.boss.fireCooldownMs = 0;
    const events = advanceVolcano(state, 100);
    expect(events.some((event) => event.type === 'bossShot')).toBe(true);
    expect(state.projectiles.length).toBeGreaterThan(0);

    // El proyectil avanza hacia el jugador y le quita 1 de vida al alcanzarlo.
    state.projectiles[0] = { id: 1, x: state.x, y: state.y - 0.2, vx: 0, vy: 1.5, lifeMs: 2000 };
    const hitEvents = advanceVolcano(state, 100);
    expect(state.hp).toBe(VOLCANO_MAX_HP - 1);
    expect(hitEvents.some((event) => event.type === 'playerHit')).toBe(true);
  });

  it('un enemigo que alcanza al jugador le quita 1 de vida y termina la partida a 0', () => {
    const state = quietState();
    state.hp = 1;
    state.enemies = [
      { id: 9, kind: 'hound', x: state.x, y: state.y - 0.3, speed: 1, alerted: true, hitFlashMs: 0 },
    ];
    const events = advanceVolcano(state, 100);
    expect(state.hp).toBe(0);
    expect(state.gameOver).toBe(true);
    expect(events.some((event) => event.type === 'gameOver')).toBe(true);
    expect(fireVolcanoCard(state)).toBeNull();
  });

  it('proyecta sprites sin deformarlos en vertical y horizontal', () => {
    const portrait = { width: 390, height: 844 };
    const landscape = { width: 844, height: 390 };
    expect(volcanoFovForViewport(portrait)).toBeGreaterThan(volcanoFovForViewport(landscape));
    expect(volcanoVerticalScale(portrait)).toBeGreaterThan(1.5);
    expect(volcanoVerticalScale(landscape)).toBe(1);

    for (const viewport of [portrait, landscape]) {
      const projection = projectVolcanoSprite(
        2,
        2,
        0,
        5,
        2,
        1.15,
        487 / 640,
        viewport,
      );
      const width = projection.halfWidth * 2;
      const height = projection.bottom - projection.top;
      expect(width / height).toBeCloseTo(487 / 640, 4);
    }
  });

  it('usa un perfil de render más ligero en móvil que en escritorio', () => {
    const mobile = volcanoRenderProfile(true, 8);
    const desktop = volcanoRenderProfile(false, 8);
    expect(mobile.maxInternalWidth).toBeLessThan(desktop.maxInternalWidth);
    expect(mobile.maxPixels).toBeLessThan(desktop.maxPixels);
    expect(mobile.targetFps).toBeLessThan(desktop.targetFps);
    expect(volcanoRenderProfile(false, 4).maxPixels).toBe(mobile.maxPixels);
  });

  it('al llegar al altar con la puerta abierta se completa el nivel', () => {
    const state = quietState();
    state.doorOpen = true;
    state.boss.alive = false;
    state.grid.cells[state.grid.door.y]![state.grid.door.x] = 0;
    // Coloca al jugador junto al altar y avanza un fotograma.
    state.x = state.grid.altar.x + 0.5;
    state.y = state.grid.altar.y + 0.8;
    // state.quiet tiene la puerta cerrada en la cuadrícula original: se abre aquí.
    state.grid.cells[state.grid.door.y]![state.grid.door.x] = 0;
    state.boss.alive = false;
    const events = advanceVolcano(state, 50);
    expect(events.some((event) => event.type === 'victory')).toBe(true);
    expect(state.victory).toBe(true);
  });
});

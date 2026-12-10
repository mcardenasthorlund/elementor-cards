import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import type { GameState } from '@shared/models/game-state.model';
import { BATTLE_INTRO_MS, createGame } from '@shared/index';
import { diceSettleMs } from '../shared/components/dice-timing';
import { CURSE_FX_MS } from './curse-fx';
import { deathDuration, deathHitDelay } from './death-timing';
import { LocalGameService } from './local-game.service';

function createService(): LocalGameService {
  return TestBed.runInInjectionContext(() => new LocalGameService());
}

function playableState(): { state: GameState; attackerId: string; targetId: string } {
  const state = createGame({ seed: 1 });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  state.initiativeWinner = 'P1';
  const attacker = state.players.P1.field[0]!;
  const target = state.players.P2.field[0]!;
  // Evita que la defensa aleatoria abra una ventana antes del impacto.
  target.definition.active = null;
  target.currentHp = 10;
  target.maxHp = 10;
  return { state, attackerId: attacker.instanceId, targetId: target.instanceId };
}

function swapState(
  outgoingHp: number,
  deckMaxHp: number,
  deckHp: number,
): { state: GameState; outgoingId: string } {
  const state = createGame({ seed: 2 });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  state.initiativeWinner = 'P1';
  state.turnNumber = 1;
  const outgoing = state.players.P1.field[0]!;
  outgoing.maxHp = 7;
  outgoing.currentHp = outgoingHp;
  for (const card of state.players.P1.deck) {
    card.maxHp = deckMaxHp;
    card.currentHp = deckHp;
  }
  return { state, outgoingId: outgoing.instanceId };
}

describe('LocalGameService: animación de impacto', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retrasa la actualización del estado hasta que termina el impacto', () => {
    const service = createService();
    const { state, attackerId, targetId } = playableState();
    service.state.set(state);
    service.attack(attackerId, targetId);
    const pendingState = service.state();

    // El ataque ya arranca su propia tirada al confirmarse.
    expect(service.dice()?.value).not.toBeNull();
    expect(service.animating()).toBe(true);
    expect(service.fx()).toBeNull();
    expect(service.state()).toBe(pendingState);

    // Al aterrizar el dado aparece el impacto, pero el estado sigue intacto.
    vi.advanceTimersByTime(diceSettleMs(false));
    expect(service.fx()?.kind).toBe('attack');
    expect(service.animating()).toBe(true);
    expect(service.state()).toBe(pendingState);

    vi.advanceTimersByTime(1000);
    expect(service.state()).not.toBe(pendingState);
    expect(service.state()?.pendingAttack?.stage).not.toBe('ROLL');
  });

  it('no resuelve el ataque hasta que el dado muestra la puntuación', () => {
    const service = createService();
    const { state, attackerId, targetId } = playableState();
    service.state.set(state);
    service.attack(attackerId, targetId);
    const pendingState = service.state();

    expect(service.dice()?.value).not.toBeNull();
    expect(service.fx()).toBeNull();
    expect(service.state()).toBe(pendingState);

    vi.advanceTimersByTime(diceSettleMs(false) - 20);
    expect(service.fx()).toBeNull();
    expect(service.state()).toBe(pendingState);

    vi.advanceTimersByTime(20);
    expect(service.fx()?.kind).toBe('attack');
  });

  it('anima la vida de la carta que entra con penalización', () => {
    const service = createService();
    const { state, outgoingId } = swapState(4, 10, 10);
    service.state.set(state);

    service.swap([outgoingId]);

    expect(service.hpFx()).toHaveLength(1);
    expect(service.animating()).toBe(true);
    expect(service.hpFx()[0]?.amount).toBe(3);
    expect(service.spawnIds().size).toBeGreaterThan(0);

    vi.advanceTimersByTime(500);
    expect(service.spawnIds().size).toBe(0);

    vi.advanceTimersByTime(200);
    expect(service.hpFx()).toHaveLength(0);
    expect(service.animating()).toBe(false);
  });

  it('muestra la explosión y retrasa el reemplazo hasta que el rayo golpea la vida', () => {
    const service = createService();
    const { state, outgoingId } = swapState(1, 4, 4);
    service.state.set(state);
    const hpBefore = state.players.P1.hp;
    const fieldBefore = [...state.players.P1.field];

    service.swap([outgoingId]);

    expect(service.deathFx()).toBeTruthy();
    expect(service.deathFx()?.cards[0]?.mode).toBe('penalty');
    expect(service.hiddenIds().size).toBeGreaterThan(0);
    expect(service.animating()).toBe(true);
    // La mesa y la vida todavía no cambian.
    expect(service.state()?.players.P1.hp).toBe(hpBefore);
    expect(service.state()?.players.P1.field).toEqual(fieldBefore);

    // Impacto del rayo: baja la vida y entra el reemplazo en el mismo hueco.
    vi.advanceTimersByTime(deathHitDelay(false));
    expect(service.deathFx()).toBeTruthy();
    expect(service.animating()).toBe(true);
    expect(service.state()?.players.P1.hp).toBe(hpBefore - 1);
    expect(service.state()?.players.P1.field[0]?.instanceId).not.toBe(outgoingId);

    // Fin de la animación: se revela el reemplazo.
    vi.advanceTimersByTime(deathDuration(false) - deathHitDelay(false));
    expect(service.deathFx()).toBeNull();
    expect(service.hiddenIds().size).toBe(0);
    expect(service.spawnIds().size).toBeGreaterThan(0);
    expect(service.animating()).toBe(false);

    vi.advanceTimersByTime(500);
    expect(service.spawnIds().size).toBe(0);
  });

  it('aplica el aura de La Muerte después de su animación', () => {
    const service = createService();
    const { state, attackerId, targetId } = playableState();
    const attacker = state.players.P1.field[0]!;
    const hpBefore = attacker.currentHp;
    state.pendingAttack = {
      attackerInstanceId: attackerId,
      targetInstanceId: targetId,
      stage: 'CURSE',
      roll: 1,
      damage: 1,
      blocked: 0,
      counterRoll: 6,
      rerolled: false,
      curseAmount: 1,
      curseSourceName: 'La Muerte',
      curseSourcePlayerId: 'P2',
    };
    service.state.set(state);

    service.rollCurrent();

    expect(service.curseFx()).toBeTruthy();
    expect(service.animating()).toBe(true);
    // El daño del aura todavía no se ha aplicado.
    expect(service.state()?.players.P1.field[0]!.currentHp).toBe(hpBefore);

    vi.advanceTimersByTime(CURSE_FX_MS);

    expect(service.curseFx()).toBeNull();
    expect(service.animating()).toBe(false);
    expect(service.state()?.players.P1.field[0]!.currentHp).toBe(hpBefore - 1);
    expect(service.state()?.pendingAttack).toBeNull();
  });

  it('cancela la animación al reiniciar', () => {
    const service = createService();
    const { state, attackerId, targetId } = playableState();
    service.state.set(state);
    service.attack(attackerId, targetId);
    expect(service.animating()).toBe(true);

    service.reset();
    expect(service.animating()).toBe(false);
    expect(service.fx()).toBeNull();

    vi.advanceTimersByTime(2000);
    expect(service.state()).toBeNull();
  });
});

describe('LocalGameService: modo bot', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('inicia con Jugador 1 y Bot Sistema y guarda la dificultad', () => {
    const service = createService();
    service.startBotGame('hard');
    const state = service.state()!;

    expect(service.mode()).toBe('bot');
    expect(service.difficulty()).toBe('hard');
    expect(state.players.P1.name).toBe('Jugador 1');
    expect(state.players.P2.name).toBe('Bot Sistema');
    service.reset();
  });

  it('prepara al bot automáticamente tras confirmar el humano', () => {
    const service = createService();
    service.startBotGame('normal');
    service.prepare('P1', []);
    expect(service.state()?.players.P2.ready).toBe(false);

    vi.advanceTimersByTime(700);

    expect(service.state()?.players.P2.ready).toBe(true);
    expect(service.state()?.phase).not.toBe('PREPARE');
    service.reset();
  });

  it('el bot usa su defensa cuando el humano le ataca', () => {
    const service = createService();
    service.startBotGame('easy');
    service.prepare('P1', []);
    service.prepare('P2', []);
    if (service.state()?.phase === 'INITIATIVE_TIE') {
      service.rollInitiative();
      vi.advanceTimersByTime(diceSettleMs(false));
    }

    const state = service.state()!;
    state.phase = 'PLAY';
    state.activePlayer = 'P1';
    state.turnNumber = 1;
    state.pendingAttack = null;

    const attacker = state.players.P1.field[0]!;
    const defender = state.players.P2.field[0]!;
    attacker.currentHp = attacker.maxHp;
    attacker.actedThisTurn = false;
    attacker.exhaustedUntilTurn = 0;
    defender.currentHp = defender.maxHp;
    defender.definition.active = {
      name: 'Bloqueo total',
      text: 'Bloquea todo el daño.',
      timing: 'onDefend',
      cooldown: 3,
      effects: [{ type: 'blockAllDamage' }],
    };

    service.attack(attacker.instanceId, defender.instanceId);
    vi.advanceTimersByTime(diceSettleMs(false) + 3_000);

    const defended = service
      .state()
      ?.players.P2.field.find((card) => card.instanceId === defender.instanceId);
    expect(defended?.cooldownRemaining).toBe(3);
    service.reset();
  });

  it('el bot juega su turno sin intervención humana', () => {
    const service = createService();
    service.startBotGame('easy');
    service.prepare('P1', []);
    service.prepare('P2', []);
    if (service.state()?.phase === 'INITIATIVE_TIE') {
      service.rollInitiative();
      vi.advanceTimersByTime(diceSettleMs(false));
    }

    const state = service.state()!;
    state.phase = 'PLAY';
    state.activePlayer = 'P2';
    state.turnNumber = 1;
    state.pendingAttack = null;
    // Sin defensas manuales de P1 para que el turno del bot no espere input humano.
    for (const card of state.players.P1.field) {
      card.definition.active = null;
    }
    for (const card of state.players.P2.field) {
      card.actedThisTurn = false;
      card.exhaustedUntilTurn = 0;
    }

    // Cualquier acción válida del servicio vuelve a programar al bot.
    service.debugSetLife();
    // Margen suficiente para fusiones, contraataques, aura de muerte y animaciones.
    vi.advanceTimersByTime(60_000);

    expect(
      (service.state()?.turnNumber ?? 0) > 1 ||
        service.state()?.activePlayer === 'P1' ||
        service.state()?.phase === 'GAME_OVER',
    ).toBe(true);
    service.reset();
  });

  it('inicia Modo DEV con Jugador 1 y Jugador 2', () => {
    const service = createService();
    service.startDevGame();
    const state = service.state()!;

    expect(service.mode()).toBe('dev');
    expect(state.players.P1.name).toBe('Jugador 1');
    expect(state.players.P2.name).toBe('Jugador 2');
    service.reset();
  });

  it('muestra la selección del bot antes de ejecutar la acción', () => {
    const service = createService();
    service.startGame('Jugador 1', 'Bot Sistema');
    service.mode.set('bot');
    service.difficulty.set('easy');

    const state = createGame({ seed: 1 });
    state.phase = 'PLAY';
    state.activePlayer = 'P2';
    state.initiativeWinner = 'P2';
    state.turnNumber = 1;
    state.pendingAttack = null;
    state.players.P1.hp = 4;
    state.players.P2.hp = 4;
    for (const card of state.players.P2.field) {
      card.actedThisTurn = false;
      card.exhaustedUntilTurn = 0;
    }
    service.state.set(state);

    service.debugSetLife();
    vi.advanceTimersByTime(700);

    const intent = service.botIntent();
    expect(intent).not.toBeNull();
    expect(['attack', 'swap', 'fuse', 'ability']).toContain(intent?.type);

    vi.advanceTimersByTime(1_300);
    expect(service.botIntent()).toBeNull();

    service.reset();
    expect(service.botIntent()).toBeNull();
  });

  it('mantiene modo y dificultad en la revancha', () => {
    const service = createService();
    service.startBotGame('expert');
    service.restartGame();

    expect(service.mode()).toBe('bot');
    expect(service.difficulty()).toBe('expert');
    expect(service.state()?.players.P2.name).toBe('Bot Sistema');
    service.reset();
  });
});

describe('LocalGameService: temporizador de turno', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function startPlay(service: LocalGameService): void {
    service.startGame('Ana', 'Luis');
    service.prepare('P1', []);
    service.prepare('P2', []);
    if (service.state()?.phase === 'INITIATIVE_TIE') {
      service.rollInitiative();
    }
    // Deja aterrizar el dado de iniciativa antes de leer el estado.
    vi.advanceTimersByTime(diceSettleMs(false));
    // La cinemática de inicio retrasa el reloj del primer turno.
    vi.advanceTimersByTime(BATTLE_INTRO_MS);
  }

  it('cierra el turno a los 30 segundos', () => {
    const service = createService();
    startPlay(service);
    const active = service.state()?.activePlayer;

    expect(service.turnDeadline()).not.toBeNull();
    vi.advanceTimersByTime(30_000);

    expect(service.lastEvents().some((event) => event.type === 'timeout')).toBe(true);
    expect(service.state()?.turnNumber).toBe(2);
    expect(service.state()?.activePlayer).not.toBe(active);
    service.reset();
  });

  it('lanza el ataque y el contraataque automáticamente y pausa el reloj', () => {
    const service = createService();
    startPlay(service);
    const state = service.state()!;
    const active = state.activePlayer!;
    const rival = active === 'P1' ? 'P2' : 'P1';
    const attacker = state.players[active].field[0]!;
    const target = state.players[rival].field[0]!;
    attacker.definition.atk = 2;
    attacker.definition.damage = [0, 1, 1, 1, 2, 2];
    attacker.definition.ca = 1;
    attacker.definition.passive = null;
    attacker.definition.active = null;
    target.definition.active = null;
    target.definition.passive = null;
    target.currentHp = 20;
    target.maxHp = 20;

    service.attack(attacker.instanceId, target.instanceId);
    expect(service.animating()).toBe(true);
    expect(service.dice()?.purpose).toBe('attack');
    expect(service.state()?.pendingAttack?.stage).toBe('ROLL');
    expect(service.turnDeadline()).toBeNull();

    // Aterriza el ataque y el contraataque arranca solo.
    vi.advanceTimersByTime(diceSettleMs(false) + 1000);
    expect(service.state()?.pendingAttack?.stage).toBe('COUNTER');
    expect(service.dice()?.purpose).toBe('counter');
    expect(service.animating()).toBe(true);

    // Aterriza el contraataque y el ataque termina pasando el turno.
    vi.advanceTimersByTime(diceSettleMs(false) + 1000);
    expect(service.state()?.pendingAttack).toBeNull();
    expect(service.state()?.activePlayer).not.toBe(active);
    service.reset();
  });

  it('reduce a 15 segundos cuando ambos están a 5 o menos', () => {
    const service = createService();
    startPlay(service);
    const state = service.state()!;
    const active = state.activePlayer!;
    state.players.P1.hp = 5;
    state.players.P2.hp = 5;
    const outgoing = state.players[active].field[0]!;
    outgoing.currentHp = outgoing.maxHp;

    service.swap([outgoing.instanceId]);

    expect(service.turnDurationMs()).toBe(15_000);
    expect(service.turnDeadline()).not.toBeNull();
    service.reset();
  });
});

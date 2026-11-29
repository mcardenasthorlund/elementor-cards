import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '../src/models/game-state.model';
import {
  activateActiveAbility,
  applyGameOverIfNeeded,
  createCardInstance,
  createGame,
  declareAttack,
  deploy,
  mulligan,
  nextRound,
  respondDefense,
  respondOnKill,
  respondOnRoll6,
  respondPreAttack,
  rollAttack,
  rollCounter,
  rollInitiative,
  resolveReroll,
  tickActiveDeckCooldowns,
} from '../src/index';
import { attackAndRoll, fieldId, makeCard, setupCombat } from './test-helpers';

describe('creacion de partida y mazos', () => {
  it('reparte 3 cartas, 30 de vida y un mazo de 20 cartas por jugador', () => {
    const state = createGame({ seed: 123, p1Name: 'Ana', p2Name: 'Luis' });
    expect(state.phase).toBe('PREPARE');
    expect(state.round).toBe(1);
    expect(state.players.P1.hp).toBe(30);
    expect(state.players.P2.hp).toBe(30);
    expect(state.players.P1.name).toBe('Ana');
    expect(state.players.P2.name).toBe('Luis');
    for (const playerId of ['P1', 'P2'] as const) {
      const player = state.players[playerId];
      expect(player.hand).toHaveLength(3);
      expect(player.activeDeck).toHaveLength(17);
      expect(player.usedDeck).toHaveLength(0);
      const total = player.hand.length + player.activeDeck.length + player.usedDeck.length;
      expect(total).toBe(20);
    }
  });

  it('es determinista con la misma semilla', () => {
    const a = createGame({ seed: 99 });
    const b = createGame({ seed: 99 });
    expect(a.players.P1.hand.map((card) => card.cardId)).toEqual(
      b.players.P1.hand.map((card) => card.cardId),
    );
    expect(a.players.P2.hand.map((card) => card.cardId)).toEqual(
      b.players.P2.hand.map((card) => card.cardId),
    );
  });
});

describe('preparacion: cambio y despliegue', () => {
  it('permite cambiar cartas una sola vez por ronda', () => {
    const state = createGame({ seed: 7 });
    const selected = state.players.P1.hand.slice(0, 2).map((card) => card.instanceId);
    const changed = mulligan(state, 'P1', selected);
    expect(changed.state.players.P1.hand).toHaveLength(3);
    expect(changed.state.players.P1.mulliganUsed).toBe(true);
    expect(() => mulligan(changed.state, 'P1', [])).toThrow('una vez por ronda');
  });

  it('despliega 1-3 cartas y revela cuando ambos confirman', () => {
    let state = createGame({ seed: 11 });
    state.players.P1.hand = [makeCard('chispa_de_tormenta', 'P1')];
    state.players.P2.hand = [makeCard('furia_del_trueno', 'P2')];
    state.players.P1.activeDeck = [];
    state.players.P2.activeDeck = [];

    state = deploy(state, 'P1', [state.players.P1.hand[0]!.instanceId]).state;
    expect(state.phase).toBe('PREPARE');
    expect(state.players.P1.field).toHaveLength(1);
    expect(state.players.P1.field[0]!.revealed).toBe(false);

    state = deploy(state, 'P2', [state.players.P2.hand[0]!.instanceId]).state;
    expect(state.phase).toBe('COMBAT');
    expect(state.players.P1.field[0]!.revealed).toBe(true);
    expect(state.players.P2.field[0]!.revealed).toBe(true);
    expect(state.valSums).toEqual({ P1: 1, P2: 5 });
    expect(state.initiativeWinner).toBe('P1');
    expect(state.currentAttacker).toBe('P1');
  });

  it('resuelve el empate de iniciativa con par/impar', () => {
    let state = createGame({ seed: 12 });
    state.players.P1.hand = [makeCard('chispa_de_tormenta', 'P1')];
    state.players.P2.hand = [makeCard('sombra_susurrante', 'P2')];
    state.players.P1.activeDeck = [];
    state.players.P2.activeDeck = [];
    state = deploy(state, 'P1', [state.players.P1.hand[0]!.instanceId]).state;
    state = deploy(state, 'P2', [state.players.P2.hand[0]!.instanceId]).state;
    expect(state.phase).toBe('INITIATIVE_TIE');
    expect(state.valSums).toEqual({ P1: 1, P2: 1 });

    const even = rollInitiative(state, 4);
    expect(even.state.phase).toBe('COMBAT');
    expect(even.state.currentAttacker).toBe('P1');

    const odd = rollInitiative(state, 5);
    expect(odd.state.currentAttacker).toBe('P2');
  });

  it('exige entre 1 y 3 cartas al desplegar', () => {
    const state = createGame({ seed: 13 });
    expect(() => deploy(state, 'P1', [])).toThrow('entre 1 y 3');
  });
});

describe('combate basico y dano', () => {
  it('aplica la tabla exacta del d6', () => {
    const result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['muralla_de_granito']),
      'P1:chispa_de_tormenta',
      'P2:muralla_de_granito',
      5,
    );
    // Chispa: 2 de tabla + 1 por sacar 5.
    expect(result.state.players.P2.field[0]!.currentHp).toBe(5);
  });

  it('un 1 en el dado no hace dano', () => {
    const result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['muralla_de_granito']),
      'P1:chispa_de_tormenta',
      'P2:muralla_de_granito',
      1,
    );
    expect(result.state.players.P2.field[0]!.currentHp).toBe(8);
    expect(result.state.pendingAttack?.stage).toBe('COUNTER');
  });

  it('el contraataque con 4-6 aplica el CA y con 1-3 falla', () => {
    const base = setupCombat(['centella_de_cielo'], ['muralla_de_granito']);
    const hit = attackAndRoll(
      base,
      'P1:centella_de_cielo',
      'P2:muralla_de_granito',
      4,
    );
    expect(hit.state.pendingAttack?.stage).toBe('COUNTER');

    const failed = rollCounter(hit.state, 3);
    expect(failed.state.players.P1.field[0]!.currentHp).toBe(6);

    const success = rollCounter(hit.state, 4);
    // Muralla: CA 3 + 1 por haber sobrevivido.
    expect(success.state.players.P1.field[0]!.currentHp).toBe(2);
  });

  it('aplica dano excedente a la vida del jugador', () => {
    const result = attackAndRoll(
      setupCombat(['furia_del_trueno'], ['gota_de_manantial']),
      'P1:furia_del_trueno',
      'P2:gota_de_manantial',
      6,
    );
    // 8 de dano, Gota tiene 5: 3 pasan al jugador.
    expect(result.state.players.P2.hp).toBe(27);
    expect(result.state.pendingAttack?.stage).toBe('ON_KILL');
    const afterKill = respondOnKill(result.state, false);
    expect(afterKill.state.players.P2.hp).toBe(27);
    expect(afterKill.state.players.P2.field[0]!.currentHp).toBeLessThanOrEqual(0);
  });

  it('permite atacar directamente si el rival no tiene cartas', () => {
    const result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], []),
      'P1:chispa_de_tormenta',
      null,
      6,
    );
    expect(result.state.players.P2.hp).toBe(26);
    expect(result.state.phase).toBe('ROUND_END');
  });

  it('prohibe atacar directamente si el rival tiene cartas vivas', () => {
    const state = setupCombat(['chispa_de_tormenta'], ['gota_de_manantial']);
    expect(() => declareAttack(state, 'P1:chispa_de_tormenta', null)).toThrow(
      'Debes elegir una carta rival',
    );
  });

  it('alterna los ataques entre jugadores', () => {
    let state = setupCombat(['chispa_de_tormenta', 'rafaga_cortante'], ['muralla_de_granito', 'gota_de_manantial']);
    let result = attackAndRoll(state, fieldId(state, 'P1', 0), fieldId(state, 'P2', 0), 1);
    result = rollCounter(result.state, 1);
    expect(result.state.currentAttacker).toBe('P2');

    state = result.state;
    result = attackAndRoll(state, fieldId(state, 'P2', 0), fieldId(state, 'P1', 0), 1);
    result = rollCounter(result.state, 1);
    expect(result.state.currentAttacker).toBe('P1');

    state = result.state;
    result = attackAndRoll(state, fieldId(state, 'P1', 1), fieldId(state, 'P2', 0), 1);
    result = rollCounter(result.state, 1);
    expect(result.state.currentAttacker).toBe('P2');
  });

  it('una carta derrotada antes de actuar pierde su ataque', () => {
    const state = setupCombat(['furia_del_trueno'], ['gota_de_manantial', 'chispa_de_tormenta']);
    // Gota cae y Chispa no puede atacar este turno; el rival conserva sus ataques.
    let result = attackAndRoll(state, 'P1:furia_del_trueno', 'P2:gota_de_manantial', 6);
    result = respondOnKill(result.state, false);
    expect(result.state.phase).toBe('COMBAT');
    expect(result.state.currentAttacker).toBe('P2');
    expect(() => declareAttack(result.state, 'P2:gota_de_manantial', 'P1:furia_del_trueno')).toThrow(
      'derrotada',
    );
  });
});

describe('habilidades defensivas', () => {
  it('Guijarro bloquea 3 y evita el excedente', () => {
    const state = setupCombat(['furia_del_trueno'], ['guijarro_firme']);
    state.players.P2.field[0]!.currentHp = 2;
    let result = attackAndRoll(state, 'P1:furia_del_trueno', 'P2:guijarro_firme', 6);
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    expect(result.state.players.P2.hp).toBe(30);
    expect(result.state.players.P2.field[0]!.currentHp).toBeLessThanOrEqual(0);
    expect(result.state.pendingAttack?.stage).toBe('ON_KILL');
  });

  it('sin bloqueo, el excedente si pasa al jugador', () => {
    let result = attackAndRoll(
      setupCombat(['furia_del_trueno'], ['guijarro_firme']),
      'P1:furia_del_trueno',
      'P2:guijarro_firme',
      6,
    );
    result = respondDefense(result.state, false);
    // Guijarro tiene 6 de vida: 2 de excedente pasan al jugador.
    expect(result.state.players.P2.hp).toBe(28);
  });

  it('Brisa bloquea por completo el primer ataque', () => {
    const state = setupCombat(['chispa_de_tormenta'], ['brisa_errante']);
    let result = attackAndRoll(state, 'P1:chispa_de_tormenta', 'P2:brisa_errante', 6);
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    expect(result.state.players.P2.field[0]!.currentHp).toBe(4);
    expect(result.state.players.P2.field[0]!.abilityUsedThisRound).toBe(true);
    expect(result.state.players.P2.field[0]!.cooldownRemaining).toBe(3);
  });

  it('Vendaval obliga a repetir el dado', () => {
    let result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['vendaval_de_cumbre']),
      'P1:chispa_de_tormenta',
      'P2:vendaval_de_cumbre',
      5,
    );
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    expect(result.state.pendingAttack?.stage).toBe('REROLL');
    result = resolveReroll(result.state, 2);
    // Chispa con d6=2: 1 de dano.
    expect(result.state.players.P2.field[0]!.currentHp).toBe(5);
  });

  it('Centella bloquea 2 y reduce el ATQ del atacante', () => {
    let result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['centella_de_cielo']),
      'P1:chispa_de_tormenta',
      'P2:centella_de_cielo',
      6,
    );
    result = respondDefense(result.state, true);
    expect(result.state.players.P2.field[0]!.currentHp).toBe(4);
    expect(result.state.players.P1.field[0]!.atkModifier).toBe(-1);
  });

  it('Aurora bloquea y cura a la carta aliada mas danada', () => {
    const state = setupCombat(['chispa_de_tormenta'], ['aurora_radiante', 'guijarro_firme']);
    state.players.P2.field[1]!.currentHp = 3;
    let result = attackAndRoll(state, 'P1:chispa_de_tormenta', 'P2:aurora_radiante', 6);
    result = respondDefense(result.state, true);
    // Guijarro 3 -> 5; Aurora recibe 2 de dano (4 - 2).
    expect(result.state.players.P2.field[1]!.currentHp).toBe(5);
    expect(result.state.players.P2.field[0]!.currentHp).toBe(4);
  });

  it('Ventisca bloquea 2 y evita el excedente', () => {
    const state = setupCombat(['furia_del_trueno'], ['ventisca_glaciar']);
    state.players.P2.field[0]!.currentHp = 2;
    let result = attackAndRoll(state, 'P1:furia_del_trueno', 'P2:ventisca_glaciar', 6);
    result = respondDefense(result.state, true);
    expect(result.state.players.P2.hp).toBe(30);
  });

  it('Abismo Marino bloquea hasta 3 de daño', () => {
    let result = attackAndRoll(
      setupCombat(['furia_del_trueno'], ['abismo_marino']),
      'P1:furia_del_trueno',
      'P2:abismo_marino',
      6,
    );
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    // 8 - 3 = 5; Abismo tiene 7 y sobrevive con 2.
    expect(result.state.players.P2.field[0]!.currentHp).toBe(2);
    expect(result.state.players.P2.hp).toBe(30);
  });
});

describe('habilidades de ataque y pasivas', () => {
  it('Chispa anade +1 solo con 5 o 6', () => {
    const withFive = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['muralla_de_granito']),
      'P1:chispa_de_tormenta',
      'P2:muralla_de_granito',
      5,
    );
    expect(withFive.state.players.P2.field[0]!.currentHp).toBe(5);
    const withFour = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['muralla_de_granito']),
      'P1:chispa_de_tormenta',
      'P2:muralla_de_granito',
      4,
    );
    expect(withFour.state.players.P2.field[0]!.currentHp).toBe(6);
  });

  it('Rafaga suma +2 contra Tierra', () => {
    let result = attackAndRoll(
      setupCombat(['rafaga_cortante'], ['guijarro_firme']),
      'P1:rafaga_cortante',
      'P2:guijarro_firme',
      6,
    );
    result = respondDefense(result.state, false);
    // 4 de tabla + 2 contra Tierra = 6; Guijarro tiene 6.
    expect(result.state.players.P2.field[0]!.currentHp).toBeLessThanOrEqual(0);
  });

  it('Destello nunca baja de 3 contra Oscuridad', () => {
    const result = attackAndRoll(
      setupCombat(['destello_del_alba'], ['eco_nocturno']),
      'P1:destello_del_alba',
      'P2:eco_nocturno',
      1,
    );
    // d6 1 -> 3; tabla de ATQ 4 en 3 = 2.
    expect(result.state.players.P2.field[0]!.currentHp).toBe(4);
  });

  it('Eco suma +2 contra Luz', () => {
    let result = attackAndRoll(
      setupCombat(['eco_nocturno'], ['aurora_radiante']),
      'P1:eco_nocturno',
      'P2:aurora_radiante',
      6,
    );
    result = respondDefense(result.state, false);
    // 5 + 2 = 7; Aurora 6 -> muere y 1 de excedente.
    expect(result.state.players.P2.hp).toBe(29);
  });

  it('Sol del Cenit evita su excedente y reduce ATQ', () => {
    let result = declareAttack(
      setupCombat(['sol_del_cenit'], ['gota_de_manantial']),
      'P1:sol_del_cenit',
      'P2:gota_de_manantial',
    );
    expect(result.state.pendingAttack?.stage).toBe('PRE_ATTACK');
    result = respondPreAttack(result.state, true);
    expect(result.state.players.P2.field[0]!.atkModifier).toBe(-2);
    result = rollAttack(result.state, 6);
    // 8 de dano, Gota 5 -> 3 de excedente evitados.
    expect(result.state.players.P2.hp).toBe(30);
  });

  it('Escarcha reduce el ATQ del objetivo y por tanto su CA', () => {
    let result = declareAttack(
      setupCombat(['escarcha_cortante'], ['muralla_de_granito']),
      'P1:escarcha_cortante',
      'P2:muralla_de_granito',
    );
    result = respondPreAttack(result.state, true);
    result = rollAttack(result.state, 4);
    expect(result.state.players.P2.field[0]!.atkModifier).toBe(-2);
    result = rollCounter(result.state, 4);
    // Muralla ATQ 6 - 2 = 4 -> CA 2 (+1 por sobrevivir) = 3.
    expect(result.state.players.P1.field[0]!.currentHp).toBe(2);
  });

  it('Furia activa Retumbo al derrotar una carta', () => {
    let result = attackAndRoll(
      setupCombat(['furia_del_trueno'], ['gota_de_manantial']),
      'P1:furia_del_trueno',
      'P2:gota_de_manantial',
      6,
    );
    expect(result.state.pendingAttack?.stage).toBe('ON_KILL');
    result = respondOnKill(result.state, true);
    // 3 de excedente + 2 de Retumbo.
    expect(result.state.players.P2.hp).toBe(25);
    expect(result.state.players.P1.field[0]!.cooldownRemaining).toBe(3);
  });

  it('Eclipse anade +2 directo al sacar 6', () => {
    let result = attackAndRoll(
      setupCombat(['eclipse_profundo'], ['gota_de_manantial']),
      'P1:eclipse_profundo',
      'P2:gota_de_manantial',
      6,
    );
    expect(result.state.pendingAttack?.stage).toBe('ON_ROLL6');
    result = respondOnRoll6(result.state, true);
    // 3 de excedente + 2 de Ocaso total.
    expect(result.state.players.P2.hp).toBe(25);
  });

  it('Marea resta 1 al proximo dado del atacante', () => {
    let result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['marea_creciente']),
      'P1:chispa_de_tormenta',
      'P2:marea_creciente',
      6,
    );
    result = rollCounter(result.state, 5);
    expect(result.state.players.P1.field[0]!.nextRollModifier).toBe(-1);
  });

  it('Brasa anade +2 al contraataque exitoso', () => {
    let result = attackAndRoll(
      setupCombat(['chispa_de_tormenta'], ['brasa_ardiente']),
      'P1:chispa_de_tormenta',
      'P2:brasa_ardiente',
      6,
    );
    result = rollCounter(result.state, 4);
    // CA 3 + 2 = 5; Chispa 4 -> muere y 1 de excedente a P1.
    expect(result.state.players.P1.hp).toBe(29);
  });

  it('Sombra no puede ser el primer objetivo si hay otra carta', () => {
    const state = setupCombat(['chispa_de_tormenta'], ['sombra_susurrante', 'gota_de_manantial']);
    expect(() => declareAttack(state, 'P1:chispa_de_tormenta', 'P2:sombra_susurrante')).toThrow(
      'primer objetivo',
    );
    expect(() =>
      declareAttack(state, 'P1:chispa_de_tormenta', 'P2:gota_de_manantial'),
    ).not.toThrow();
  });
});

describe('habilidades activas', () => {
  it('Gota cura a otra carta aliada y entra en CD 3', () => {
    const state = setupCombat(['gota_de_manantial', 'chispa_de_tormenta'], []);
    state.players.P1.field[1]!.currentHp = 2;
    const result = activateActiveAbility(state, 'P1:gota_de_manantial', {
      kind: 'card',
      instanceId: 'P1:chispa_de_tormenta',
    });
    expect(result.state.players.P1.field[1]!.currentHp).toBe(4);
    expect(result.state.players.P1.field[0]!.cooldownRemaining).toBe(3);
    expect(() =>
      activateActiveAbility(result.state, 'P1:gota_de_manantial', {
        kind: 'card',
        instanceId: 'P1:chispa_de_tormenta',
      }),
    ).toThrow('no está disponible');
  });

  it('Gota puede curar al jugador', () => {
    const state = setupCombat(['gota_de_manantial'], []);
    state.players.P1.hp = 20;
    const result = activateActiveAbility(state, 'P1:gota_de_manantial', { kind: 'player' });
    expect(result.state.players.P1.hp).toBe(22);
  });
});

describe('cierre de ronda y enfriamiento', () => {
  it('mueve las cartas jugadas a usadas y no baja su CD', () => {
    let state = setupCombat(['gota_de_manantial', 'chispa_de_tormenta'], []);
    state.players.P1.field[1]!.currentHp = 2;
    state = activateActiveAbility(state, 'P1:gota_de_manantial', {
      kind: 'card',
      instanceId: 'P1:chispa_de_tormenta',
    }).state;
    state.phase = 'ROUND_END';
    const next = nextRound(state);
    const gota = [...next.state.players.P1.usedDeck, ...next.state.players.P1.hand].find(
      (card) => card.cardId === 'gota_de_manantial',
    );
    expect(gota?.cooldownRemaining).toBe(3);
  });

  it('baja el CD de las cartas que están en el mazo activo', () => {
    const state = setupCombat([], []);
    const cooling = makeCard('furia_del_trueno', 'P1');
    cooling.cooldownRemaining = 2;
    state.players.P1.activeDeck = [cooling];
    state.players.P1.usedDeck = [];
    state.players.P1.hand = [];
    state.players.P1.field = [];
    state.players.P2.field = [];
    state.players.P2.hand = [];
    state.players.P2.activeDeck = [];
    state.players.P2.usedDeck = [];
    state.phase = 'ROUND_END';
    const next = nextRound(state);
    const found = [...next.state.players.P1.hand, ...next.state.players.P1.activeDeck].find(
      (card) => card.cardId === 'furia_del_trueno',
    );
    expect(found?.cooldownRemaining).toBe(1);
  });

  it('recicla el mazo de usadas cuando el activo se agota', () => {
    const state = setupCombat([], []);
    state.players.P1.field = [];
    state.players.P1.hand = [];
    state.players.P1.activeDeck = [];
    state.players.P1.usedDeck = [
      makeCard('chispa_de_tormenta', 'P1'),
      makeCard('gota_de_manantial', 'P1'),
      makeCard('furia_del_trueno', 'P1'),
      makeCard('brisa_errante', 'P1'),
      makeCard('rafaga_cortante', 'P1'),
    ];
    state.players.P2.field = [];
    state.players.P2.hand = [];
    state.players.P2.activeDeck = [];
    state.players.P2.usedDeck = [];
    state.phase = 'ROUND_END';
    const next = nextRound(state);
    expect(next.state.players.P1.hand).toHaveLength(3);
    expect(next.state.players.P1.activeDeck).toHaveLength(2);
    expect(next.state.players.P1.usedDeck).toHaveLength(0);
    expect(next.state.players.P1.hand.length + next.state.players.P1.activeDeck.length).toBe(5);
  });

  it('tickActiveDeckCooldowns solo toca el mazo activo', () => {
    const player = createGame({ seed: 4 }).players.P1;
    const active = createCardInstance('furia_del_trueno', 'P1', 'active');
    active.cooldownRemaining = 2;
    const used = createCardInstance('gota_de_manantial', 'P1', 'used');
    used.cooldownRemaining = 2;
    player.activeDeck = [active];
    player.usedDeck = [used];
    tickActiveDeckCooldowns(player);
    expect(active.cooldownRemaining).toBe(1);
    expect(used.cooldownRemaining).toBe(2);
  });

  it('reinicia el cambio y la preparacion al empezar la siguiente ronda', () => {
    const state = setupCombat([], []);
    state.phase = 'ROUND_END';
    state.players.P1.ready = true;
    state.players.P2.ready = true;
    state.players.P1.mulliganUsed = true;
    state.players.P2.mulliganUsed = true;
    const next = nextRound(state);
    expect(next.state.players.P1.ready).toBe(false);
    expect(next.state.players.P2.ready).toBe(false);
    expect(next.state.players.P1.mulliganUsed).toBe(false);
    expect(next.state.players.P2.mulliganUsed).toBe(false);
    expect(next.state.phase).toBe('PREPARE');
  });
});

describe('fin de partida', () => {
  it('termina cuando la vida del rival llega a 0', () => {
    const state = setupCombat(['chispa_de_tormenta'], []);
    state.players.P2.hp = 1;
    const result = attackAndRoll(state, 'P1:chispa_de_tormenta', null, 2);
    expect(result.state.phase).toBe('GAME_OVER');
    expect(result.state.winner).toBe('P1');
  });

  it('puede terminar en empate', () => {
    const state = createGame({ seed: 5 });
    state.players.P1.hp = 0;
    state.players.P2.hp = 0;
    const events: GameEvent[] = [];
    expect(applyGameOverIfNeeded(state, events)).toBe(true);
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winner).toBe('draw');
    expect(events).toEqual([{ type: 'gameover', winner: 'draw' }]);
  });
});

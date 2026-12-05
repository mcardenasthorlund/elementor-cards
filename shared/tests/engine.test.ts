import { describe, expect, it } from 'vitest';
import {
  activateActiveAbility,
  canCardAttack,
  createGame,
  damageForAtk,
  ELEMENT_LABELS,
  isSuddenDeathHp,
  passTurn,
  SUDDEN_DEATH_TURN_MS,
  TURN_MS,
  turnDurationForHp,
  declareAttack,
  endTurn,
  generateDeck,
  getAttackPrompt,
  prepare,
  resetCardForDeck,
  resetCardForField,
  resolveReroll,
  respondDefense,
  rollAttack,
  rollCounter,
  rollInitiative,
  swapCards,
} from '../src/index';
import type { GameState, PlayerId } from '../src/models/game-state.model';
import { active, makeBattleState, makeCard, passive } from './test-helpers';

function startedGame(seed = 11): GameState {
  let state = prepare(createGame({ seed }), 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }
  return state;
}

function fieldCard(state: GameState, playerId: PlayerId, instanceId: string) {
  const card = state.players[playerId].field.find((candidate) => candidate.instanceId === instanceId);
  if (!card) throw new Error('Carta no encontrada');
  return card;
}

describe('creación y preparación', () => {
  it('crea 20 cartas por jugador: 3 en mesa y 17 en mazo', () => {
    const state = createGame({ seed: 1 });
    expect(state.phase).toBe('PREPARE');
    expect(state.players.P1.hp).toBe(10);
    expect(state.players.P2.hp).toBe(10);
    for (const player of [state.players.P1, state.players.P2]) {
      expect(player.field).toHaveLength(3);
      expect(player.deck).toHaveLength(17);
      expect(player.field.length + player.deck.length).toBe(20);
    }
  });

  it('es determinista para la misma semilla', () => {
    const a = createGame({ seed: 42 });
    const b = createGame({ seed: 42 });
    expect(a.players.P1.field.map((card) => card.definition.name)).toEqual(
      b.players.P1.field.map((card) => card.definition.name),
    );
    expect(a.players.P2.deck.map((card) => card.definition.name)).toEqual(
      b.players.P2.deck.map((card) => card.definition.name),
    );
  });

  it('permite cambiar cartas una vez y confirma la preparación', () => {
    const state = createGame({ seed: 7 });
    const selected = state.players.P1.field[0]!.instanceId;
    const changed = prepare(state, 'P1', [selected]);
    expect(changed.state.players.P1.mulliganUsed).toBe(true);
    expect(changed.state.players.P1.ready).toBe(true);
    expect(changed.state.players.P1.field).toHaveLength(3);
    expect(changed.state.players.P1.deck).toHaveLength(17);
    expect(() => prepare(changed.state, 'P1', [])).toThrow('confirmado');
  });

  it('revela y empieza la partida cuando ambos confirman', () => {
    const state = startedGame();
    expect(state.phase).toBe('PLAY');
    expect(state.activePlayer).not.toBeNull();
    expect(state.players.P1.field.every((card) => card.revealed)).toBe(true);
    expect(state.players.P2.field.every((card) => card.revealed)).toBe(true);
  });
});

describe('turnos y cambios', () => {
  it('cambiar cartas consume el turno y mantiene 3 en mesa', () => {
    const state = startedGame();
    const active = state.activePlayer!;
    const cardId = state.players[active].field[0]!.instanceId;
    const result = swapCards(state, active, [cardId]);
    expect(result.state.players[active].field).toHaveLength(3);
    expect(result.state.players[active].deck).toHaveLength(17);
    expect(result.state.activePlayer).not.toBe(active);
    expect(result.state.turnNumber).toBe(2);
  });

  it('atacar agota la carta y pasa el turno', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6, name: 'Atacante' });
    const target = makeCard({ playerId: 'P2', atk: 2, hp: 10, name: 'Defensor' });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );

    let result = declareAttack(state, attacker.instanceId, target.instanceId);
    result = rollAttack(result.state, 6);
    expect(result.state.pendingAttack?.stage).toBe('COUNTER');
    result = rollCounter(result.state, 1);

    expect(result.state.activePlayer).toBe('P2');
    expect(result.state.turnNumber).toBe(2);
    expect(fieldCard(result.state, 'P1', attacker.instanceId).actedThisTurn).toBe(true);
    expect(canCardAttack(fieldCard(result.state, 'P1', attacker.instanceId))).toBe(false);
  });

  it('mantiene la carta agotada durante el turno rival y el siguiente turno propio', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({ playerId: 'P2', atk: 2, hp: 10 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    let result = declareAttack(state, attacker.instanceId, target.instanceId);
    result = rollAttack(result.state, 6);
    result = rollCounter(result.state, 1);

    expect(fieldCard(result.state, 'P1', attacker.instanceId).exhaustedUntilTurn).toBe(4);

    // Turno del rival: sigue agotada.
    result = swapCards(result.state, 'P2', [result.state.players.P2.field[0]!.instanceId]);
    expect(result.state.turnNumber).toBe(3);
    expect(fieldCard(result.state, 'P1', attacker.instanceId).actedThisTurn).toBe(true);
    expect(() =>
      declareAttack(
        result.state,
        attacker.instanceId,
        result.state.players.P2.field[0]!.instanceId,
      ),
    ).toThrow('agotada');

    // Su siguiente turno propio: todavía agotada.
    result = swapCards(result.state, 'P1', [result.state.players.P1.field[1]!.instanceId]);
    result = swapCards(result.state, 'P2', [result.state.players.P2.field[0]!.instanceId]);
    expect(result.state.turnNumber).toBe(5);
    expect(fieldCard(result.state, 'P1', attacker.instanceId).actedThisTurn).toBe(false);
    expect(() =>
      declareAttack(
        result.state,
        attacker.instanceId,
        result.state.players.P2.field[0]!.instanceId,
      ),
    ).not.toThrow();
  });

  it('baja el CD al inicio de cada turno propio', () => {
    const state = startedGame();
    const card = state.players.P1.field[0]!;
    card.cooldownRemaining = 3;
    state.activePlayer = 'P2';
    endTurn(state, []);
    expect(card.cooldownRemaining).toBe(2);
  });
});

describe('tabla de daño', () => {
  it('aplica los porcentajes del d6 y el punto extra del 6', () => {
    expect([1, 2, 3, 4, 5, 6].map((roll) => damageForAtk(10, roll))).toEqual([
      5, 6, 8, 9, 10, 11,
    ]);
    expect([1, 2, 3, 4, 5, 6].map((roll) => damageForAtk(4, roll))).toEqual([
      2, 2, 3, 4, 4, 5,
    ]);
    expect([1, 2, 3, 4, 5, 6].map((roll) => damageForAtk(2, roll))).toEqual([
      1, 1, 2, 2, 2, 3,
    ]);
  });
});

describe('temporizador de turno', () => {
  it('usa 30 s normal y 15 s solo cuando ambos están a 5 o menos', () => {
    expect(turnDurationForHp(10, 10)).toBe(TURN_MS);
    expect(turnDurationForHp(5, 6)).toBe(TURN_MS);
    expect(turnDurationForHp(6, 5)).toBe(TURN_MS);
    expect(turnDurationForHp(5, 5)).toBe(SUDDEN_DEATH_TURN_MS);
    expect(turnDurationForHp(3, 1)).toBe(SUDDEN_DEATH_TURN_MS);
    expect(isSuddenDeathHp(5, 5)).toBe(true);
    expect(isSuddenDeathHp(5, 6)).toBe(false);
  });

  it('cierra el turno y emite timeout', () => {
    const state = makeBattleState(
      [makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = passTurn(state);
    expect(result.events.some((event) => event.type === 'timeout')).toBe(true);
    expect(result.state.activePlayer).toBe('P2');
    expect(result.state.turnNumber).toBe(2);
    expect(result.state.log.some((entry) => entry.kind === 'timeout')).toBe(true);
  });

  it('cancela un ataque declarado pero todavía sin tirada', () => {
    const state = makeBattleState(
      [makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const declared = declareAttack(
      state,
      state.players.P1.field[0]!.instanceId,
      state.players.P2.field[0]!.instanceId,
    );
    expect(declared.state.pendingAttack?.stage).toBe('ROLL');

    const result = passTurn(declared.state);
    expect(result.state.pendingAttack).toBeNull();
    expect(result.state.activePlayer).toBe('P2');
  });

  it('no permite cerrar el turno después de tirar el dado', () => {
    const state = makeBattleState(
      [makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const declared = declareAttack(
      state,
      state.players.P1.field[0]!.instanceId,
      state.players.P2.field[0]!.instanceId,
    );
    const rolled = rollAttack(declared.state, 6);
    expect(() => passTurn(rolled.state)).toThrow('resolviendo');
  });
});

describe('cambio con daño retenido', () => {
  it('conserva el daño al volver al mazo y al entrar de nuevo', () => {
    const card = makeCard({ playerId: 'P1', hp: 7 });
    card.currentHp = 4;

    resetCardForDeck(card, true);
    expect(card.currentHp).toBe(4);

    resetCardForField(card, 1);
    expect(card.currentHp).toBe(4);

    resetCardForDeck(card, false);
    expect(card.currentHp).toBe(7);
  });

  it('penaliza a la carta entrante con el daño perdido por la saliente', () => {
    const outgoing = makeCard({ playerId: 'P1', hp: 7 });
    outgoing.currentHp = 4;
    const state = makeBattleState(
      [outgoing, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    for (const card of state.players.P1.deck) card.currentHp = card.maxHp;

    const result = swapCards(state, 'P1', [outgoing.instanceId]);
    const penalty = result.events.find((event) => event.type === 'swapPenalty');
    expect(penalty?.type).toBe('swapPenalty');
    if (penalty?.type !== 'swapPenalty') return;

    expect(penalty.amount).toBe(3);
    expect(penalty.hpBefore - penalty.hpAfter).toBe(3);
    expect(penalty.died).toBe(false);

    const incoming = result.state.players.P1.field.find(
      (card) => card.instanceId === penalty.incoming.instanceId,
    );
    expect(incoming).toBeTruthy();
    expect(incoming?.currentHp).toBe(penalty.hpAfter);

    const outgoingAfter = [...result.state.players.P1.field, ...result.state.players.P1.deck].find(
      (card) => card.instanceId === outgoing.instanceId,
    );
    expect(outgoingAfter).toBeTruthy();
    expect(outgoingAfter?.currentHp).toBe(
      outgoingAfter?.instanceId === penalty.incoming.instanceId ? 1 : 4,
    );
  });

  it('destruye la entrante si la penalización la deja sin vida y da otra sin penalización', () => {
    const outgoing = makeCard({ playerId: 'P1', hp: 7 });
    outgoing.currentHp = 2;
    const state = makeBattleState(
      [outgoing, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    state.players.P1.deck = [
      makeCard({ playerId: 'P1', hp: 4, name: 'Baja A' }),
      makeCard({ playerId: 'P1', hp: 3, name: 'Baja B' }),
      makeCard({ playerId: 'P1', hp: 5, name: 'Baja C' }),
    ];

    const result = swapCards(state, 'P1', [outgoing.instanceId]);
    const penalty = result.events.find((event) => event.type === 'swapPenalty');
    expect(penalty?.type).toBe('swapPenalty');
    if (penalty?.type !== 'swapPenalty') return;

    expect(penalty.amount).toBe(5);
    expect(penalty.hpAfter).toBe(0);
    expect(penalty.died).toBe(true);
    expect(penalty.replacementInstanceId).toBeTruthy();
    expect(result.state.players.P1.hp).toBe(9);
    expect(result.state.players.P1.field).toHaveLength(3);
    expect(result.state.players.P1.deck).toHaveLength(3);
    expect(
      result.state.players.P1.field.some(
        (card) => card.instanceId === penalty.replacementInstanceId,
      ),
    ).toBe(true);
    expect(result.events.some((event) => event.type === 'life' && event.amount === -1)).toBe(true);
  });

  it('mantiene el hueco de la carta cambiada al entrar su reemplazo', () => {
    const state = startedGame();
    const playerId = state.activePlayer!;
    const player = state.players[playerId];
    const outgoing = player.field[1]!;
    outgoing.currentHp = outgoing.maxHp;
    const before = player.field.map((card) => card.instanceId);

    const result = swapCards(state, playerId, [outgoing.instanceId]);
    const after = result.state.players[playerId].field;

    expect(after).toHaveLength(3);
    expect(after[1]!.instanceId).not.toBe(outgoing.instanceId);
    expect(after[0]!.instanceId).toBe(before[0]);
    expect(after[2]!.instanceId).toBe(before[2]);
  });

  it('empareja varias cartas en el orden de selección', () => {
    const first = makeCard({ playerId: 'P1', hp: 7 });
    first.currentHp = 5;
    const second = makeCard({ playerId: 'P1', hp: 7 });
    second.currentHp = 6;
    const state = makeBattleState(
      [first, second, makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    for (const card of state.players.P1.deck) card.currentHp = card.maxHp;

    const result = swapCards(state, 'P1', [first.instanceId, second.instanceId]);
    const penalties = result.events.filter(
      (event): event is Extract<typeof event, { type: 'swapPenalty' }> =>
        event.type === 'swapPenalty',
    );

    expect(penalties.map((event) => event.amount)).toEqual([2, 1]);
    expect(penalties.map((event) => event.outgoingInstanceId)).toEqual([
      first.instanceId,
      second.instanceId,
    ]);
    expect(penalties.every((event) => !event.died)).toBe(true);
  });

  it('no genera penalización si la carta sale a plena vida', () => {
    const full = makeCard({ playerId: 'P1', hp: 7 });
    const state = makeBattleState(
      [full, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );

    const result = swapCards(state, 'P1', [full.instanceId]);
    expect(result.events.some((event) => event.type === 'swapPenalty')).toBe(false);
    expect(result.state.players.P1.hp).toBe(10);
    expect(result.state.players.P1.field).toHaveLength(3);
  });

  it('acumula la penalización con el daño previo de la entrante', () => {
    const outgoing = makeCard({ playerId: 'P1', hp: 7 });
    outgoing.currentHp = 5;
    const state = makeBattleState(
      [outgoing, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    for (const card of state.players.P1.deck) {
      card.maxHp = 10;
      card.currentHp = 5;
    }

    const result = swapCards(state, 'P1', [outgoing.instanceId]);
    const penalty = result.events.find(
      (event): event is Extract<typeof event, { type: 'swapPenalty' }> =>
        event.type === 'swapPenalty',
    );
    expect(penalty).toBeTruthy();
    expect(penalty?.hpBefore).toBe(5);
    expect(penalty?.hpAfter).toBe(3);
  });

  it('termina la partida si la penalización consume la última vida', () => {
    const outgoing = makeCard({ playerId: 'P1', hp: 7 });
    outgoing.currentHp = 1;
    const state = makeBattleState(
      [outgoing, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    state.players.P1.hp = 1;
    state.players.P1.deck = [
      makeCard({ playerId: 'P1', hp: 4 }),
      makeCard({ playerId: 'P1', hp: 4 }),
      makeCard({ playerId: 'P1', hp: 4 }),
    ];

    const result = swapCards(state, 'P1', [outgoing.instanceId]);
    expect(result.state.players.P1.hp).toBe(0);
    expect(result.state.phase).toBe('GAME_OVER');
    expect(result.state.winner).toBe('P2');
    expect(result.state.players.P1.field).toHaveLength(2);
  });
});

describe('muerte, vida y reemplazo', () => {
  it('al morir una carta el jugador pierde 1 de vida y recibe un reemplazo', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const victim = makeCard({ playerId: 'P2', atk: 2, hp: 3, name: 'Víctima' });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [victim, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );

    let result = declareAttack(state, attacker.instanceId, victim.instanceId);
    result = rollAttack(result.state, 6);

    expect(result.state.players.P2.hp).toBe(9);
    expect(result.state.players.P2.field).toHaveLength(3);
    expect(result.state.players.P2.deck).toHaveLength(3);
    const deadInDeck = result.state.players.P2.deck.find(
      (card) => card.instanceId === victim.instanceId,
    );
    expect(deadInDeck).toBeTruthy();
    expect(deadInDeck?.currentHp).toBe(deadInDeck?.maxHp);
    expect(result.events.some((event) => event.type === 'life' && event.amount === -1)).toBe(true);
    expect(result.events.some((event) => event.type === 'replace')).toBe(true);
  });

  it('la partida termina cuando la vida llega a 0', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const victim = makeCard({ playerId: 'P2', atk: 2, hp: 2 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [victim, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    state.players.P2.hp = 1;

    let result = declareAttack(state, attacker.instanceId, victim.instanceId);
    result = rollAttack(result.state, 6);

    expect(result.state.players.P2.hp).toBe(0);
    expect(result.state.phase).toBe('GAME_OVER');
    expect(result.state.winner).toBe('P1');
    expect(result.state.players.P2.field).toHaveLength(2);
  });

  it('no existe daño excedente a la vida del jugador', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 7, hp: 6 });
    const victim = makeCard({ playerId: 'P2', atk: 2, hp: 2 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [victim, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );

    let result = declareAttack(state, attacker.instanceId, victim.instanceId);
    result = rollAttack(result.state, 6);

    expect(result.state.players.P2.hp).toBe(9);
    const lifeEvents = result.events.filter((event) => event.type === 'life');
    expect(lifeEvents).toHaveLength(1);
  });
});

describe('pasivas', () => {
  it('suma daño por tirada', () => {
    const attacker = makeCard({
      playerId: 'P1',
      atk: 4,
      hp: 6,
      passive: passive([{ type: 'bonusDamageIfRoll', rolls: [6], amount: 2 }]),
    });
    const target = makeCard({ playerId: 'P2', hp: 10 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 6);
    expect(fieldCard(result.state, 'P2', target.instanceId).currentHp).toBe(3);
  });

  it('reduce el daño recibido', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({
      playerId: 'P2',
      hp: 10,
      passive: passive([{ type: 'damageReduction', amount: 1 }]),
    });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 6);
    expect(fieldCard(result.state, 'P2', target.instanceId).currentHp).toBe(6);
  });

  it('Manto impide ser objetivo si hay otra aliada viva', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({
      playerId: 'P2',
      hp: 10,
      passive: passive([{ type: 'untargetableWhileAlly' }]),
    });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    expect(() => declareAttack(state, attacker.instanceId, target.instanceId)).toThrow('otra aliada');
  });

  it('Sed de batalla cura al atacante', () => {
    const attacker = makeCard({
      playerId: 'P1',
      atk: 4,
      hp: 6,
      passive: passive([{ type: 'lifesteal', amount: 1 }]),
    });
    attacker.currentHp = 3;
    const target = makeCard({ playerId: 'P2', hp: 10 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 6);
    expect(fieldCard(result.state, 'P1', attacker.instanceId).currentHp).toBe(4);
  });

  it('Regeneración cura al inicio del turno', () => {
    const card = makeCard({
      playerId: 'P1',
      hp: 6,
      passive: passive([{ type: 'regen', amount: 1 }]),
    });
    card.currentHp = 3;
    const state = makeBattleState(
      [card, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    state.activePlayer = 'P2';
    endTurn(state, []);
    expect(fieldCard(state, 'P1', card.instanceId).currentHp).toBe(4);
  });
});

describe('habilidades activas', () => {
  it('cura y marca CD 3', () => {
    const healer = makeCard({
      playerId: 'P1',
      hp: 6,
      active: active([{ type: 'heal', amount: 2, target: 'self' }]),
    });
    healer.currentHp = 2;
    const state = makeBattleState(
      [healer, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = activateActiveAbility(state, 'P1', healer.instanceId, { kind: 'self' });
    expect(fieldCard(result.state, 'P1', healer.instanceId).currentHp).toBe(4);
    expect(fieldCard(result.state, 'P1', healer.instanceId).cooldownRemaining).toBe(3);
    expect(result.state.players.P1.activeUsedThisTurn).toBe(true);
    expect(() =>
      activateActiveAbility(result.state, 'P1', healer.instanceId, { kind: 'self' }),
    ).toThrow();
  });

  it('el daño directo puede eliminar y dar reemplazo', () => {
    const caster = makeCard({
      playerId: 'P1',
      hp: 6,
      active: active([{ type: 'directCardDamage', amount: 2 }]),
    });
    const victim = makeCard({ playerId: 'P2', hp: 2 });
    const state = makeBattleState(
      [caster, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [victim, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    const result = activateActiveAbility(state, 'P1', caster.instanceId, {
      kind: 'card',
      instanceId: victim.instanceId,
    });
    expect(result.state.players.P2.hp).toBe(9);
    expect(result.state.players.P2.field).toHaveLength(3);
  });
});

describe('defensa', () => {
  it('bloquea daño y consume CD', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({
      playerId: 'P2',
      hp: 10,
      active: active([{ type: 'blockDamage', amount: 2 }], 'onDefend'),
    });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    let result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 6);
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    expect(fieldCard(result.state, 'P2', target.instanceId).currentHp).toBe(7);
    expect(fieldCard(result.state, 'P2', target.instanceId).cooldownRemaining).toBe(3);
  });

  it('bloquea todo el daño', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({
      playerId: 'P2',
      hp: 10,
      active: active([{ type: 'blockAllDamage' }], 'onDefend'),
    });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    let result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 6);
    result = respondDefense(result.state, true);
    expect(fieldCard(result.state, 'P2', target.instanceId).currentHp).toBe(10);
  });

  it('obliga a repetir el dado', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({
      playerId: 'P2',
      hp: 10,
      active: active([{ type: 'forceRerollIfRoll', rolls: [5, 6] }], 'onDefend'),
    });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    let result = rollAttack(declareAttack(state, attacker.instanceId, target.instanceId).state, 5);
    expect(result.state.pendingAttack?.stage).toBe('DEFENSE');
    result = respondDefense(result.state, true);
    expect(result.state.pendingAttack?.stage).toBe('REROLL');
    result = resolveReroll(result.state, 2);
    expect(fieldCard(result.state, 'P2', target.instanceId).currentHp).toBe(8);
  });
});

describe('generación aleatoria', () => {
  it('respeta vida 5-10, ATQ 2-7 y la distribución pedida', () => {
    const state = createGame({ seed: 99 });
    const hpCounts = new Map<number, number>();
    let normal = 0;
    let special = 0;

    for (let index = 0; index < 800; index += 1) {
      for (const card of generateDeck(state, 'P1')) {
        if (card.definition.element === 'arcoiris') {
          special += 1;
          expect(card.maxHp).toBe(11);
          expect(card.definition.atk).toBe(10);
          expect(card.definition.passive).toBeNull();
          expect(card.definition.active).toBeNull();
          continue;
        }
        normal += 1;
        expect(card.maxHp).toBeGreaterThanOrEqual(5);
        expect(card.maxHp).toBeLessThanOrEqual(10);
        expect(card.definition.atk).toBeGreaterThanOrEqual(2);
        expect(card.definition.atk).toBeLessThanOrEqual(7);
        hpCounts.set(card.maxHp, (hpCounts.get(card.maxHp) ?? 0) + 1);
      }
    }

    expect(special).toBeGreaterThan(0);
    expect(special / 800).toBeLessThan(0.04);
    const ratio = (hp: number): number => (hpCounts.get(hp) ?? 0) / normal;
    expect(ratio(5)).toBeGreaterThan(0.07);
    expect(ratio(5)).toBeLessThan(0.13);
    expect(ratio(6)).toBeGreaterThan(0.21);
    expect(ratio(6)).toBeLessThan(0.29);
    expect(ratio(7)).toBeGreaterThan(0.31);
    expect(ratio(7)).toBeLessThan(0.39);
    expect(ratio(8)).toBeGreaterThan(0.16);
    expect(ratio(8)).toBeLessThan(0.24);
    expect(ratio(9)).toBeGreaterThan(0.03);
    expect(ratio(9)).toBeLessThan(0.09);
    expect(ratio(10)).toBeGreaterThan(0.015);
    expect(ratio(10)).toBeLessThan(0.05);
  });

  it('usa solo los 9 nombres de elemento y permite repetirlos con atributos distintos', () => {
    const allowed = new Set([
      'Agua',
      'Fuego',
      'Luz',
      'Oscuridad',
      'Hielo',
      'Viento',
      'Tierra',
      'Gravedad',
      'Rayo',
    ]);
    const state = createGame({ seed: 1234 });
    const variants = new Map<string, Set<string>>();
    const elements = new Set<string>();

    for (let index = 0; index < 40; index += 1) {
      for (const card of generateDeck(state, 'P1')) {
        if (card.definition.element === 'arcoiris') continue;
        const definition = card.definition;
        expect(allowed.has(definition.name)).toBe(true);
        expect(definition.name).toBe(ELEMENT_LABELS[definition.element]);
        elements.add(definition.element);
        const fingerprint = `${definition.hp}-${definition.atk}-${definition.passive?.name}-${definition.active?.name}`;
        const bucket = variants.get(definition.name) ?? new Set<string>();
        bucket.add(fingerprint);
        variants.set(definition.name, bucket);
      }
    }

    expect(elements.size).toBe(9);
    expect(elements.has('gravedad')).toBe(true);
    expect(variants.size).toBe(9);
    const repeatedWithVariants = [...variants.values()].filter((bucket) => bucket.size > 1);
    expect(repeatedWithVariants.length).toBeGreaterThan(0);
  });

  it('cada mazo contiene al menos una carta de cada elemento, incluida Gravedad', () => {
    const state = createGame({ seed: 404 });
    for (let index = 0; index < 200; index += 1) {
      const deck = generateDeck(state, 'P1');
      expect(deck).toHaveLength(20);
      const elements = new Set(
        deck
          .filter((card) => card.definition.element !== 'arcoiris')
          .map((card) => card.definition.element),
      );
      expect(elements.size).toBe(9);
      expect(elements.has('gravedad')).toBe(true);
    }
  });

  it('cada carta normal tiene pasiva y algunas tienen activa CD 3', () => {
    const state = createGame({ seed: 5 });
    let withActive = 0;
    let total = 0;
    for (let index = 0; index < 100; index += 1) {
      for (const card of generateDeck(state, 'P2')) {
        if (card.definition.element === 'arcoiris') continue;
        total += 1;
        expect(card.definition.passive).not.toBeNull();
        if (card.definition.active) {
          withActive += 1;
          expect(card.definition.active.cooldown).toBe(3);
          expect(['active', 'onDefend']).toContain(card.definition.active.timing);
        }
      }
    }
    expect(withActive).toBeGreaterThan(0);
    expect(withActive).toBeLessThan(total);
  });
});

describe('prompts', () => {
  it('expone la tirada de ataque y luego el contraataque', () => {
    const attacker = makeCard({ playerId: 'P1', atk: 4, hp: 6 });
    const target = makeCard({ playerId: 'P2', hp: 10 });
    const state = makeBattleState(
      [attacker, makeCard({ playerId: 'P1' }), makeCard({ playerId: 'P1' })],
      [target, makeCard({ playerId: 'P2' }), makeCard({ playerId: 'P2' })],
    );
    let result = declareAttack(state, attacker.instanceId, target.instanceId);
    expect(getAttackPrompt(result.state)?.kind).toBe('rollAttack');
    result = rollAttack(result.state, 6);
    expect(getAttackPrompt(result.state)?.kind).toBe('rollCounter');
  });
});

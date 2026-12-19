import { describe, expect, it } from 'vitest';
import {
  chooseBotAction,
  createGame,
  fusionResultValue,
  type BotDifficulty,
  type CardAbility,
  type CardInstance,
  type Element,
  type GameState,
} from '../src/index';

const DIFFICULTIES: readonly BotDifficulty[] = ['easy', 'normal', 'hard', 'expert'];

interface CardOverrides {
  element?: Element;
  hp?: number;
  damage?: readonly number[];
  passive?: CardAbility | null;
  active?: CardAbility | null;
  splitAttack?: boolean;
  collapseAttack?: boolean;
  exhaustedUntilTurn?: number;
}

function configureCard(card: CardInstance, overrides: CardOverrides = {}): void {
  const hp = overrides.hp ?? 10;
  const damage = overrides.damage ?? [1, 1, 1, 1, 1, 1];
  card.definition.element = overrides.element ?? 'luz';
  card.definition.name = card.definition.element;
  card.definition.tier = 1;
  card.definition.hp = hp;
  card.definition.atk = 4;
  card.definition.damage = [
    damage[0] ?? 1,
    damage[1] ?? 1,
    damage[2] ?? 1,
    damage[3] ?? 1,
    damage[4] ?? 1,
    damage[5] ?? 1,
  ];
  card.definition.ca = 2;
  card.definition.passive = overrides.passive ?? null;
  card.definition.active = overrides.active ?? null;
  card.definition.fusionPassive = null;
  card.definition.splitAttack = overrides.splitAttack ?? false;
  card.definition.collapseAttack = overrides.collapseAttack ?? false;
  card.maxHp = hp;
  card.currentHp = hp;
  card.cooldownRemaining = 0;
  card.atkModifier = 0;
  card.nextRollModifier = 0;
  card.actedThisTurn = false;
  card.exhaustedUntilTurn = overrides.exhaustedUntilTurn ?? 0;
  card.frozenUntilTurn = undefined;
  card.chainReady = false;
  card.attacksReceived = 0;
  card.survivedAttack = false;
}

function activeState(seed: number): GameState {
  const state = createGame({ seed });
  state.phase = 'PLAY';
  state.activePlayer = 'P1';
  state.initiativeWinner = 'P1';
  state.turnNumber = 1;
  state.pendingAttack = null;
  for (const id of state.playerOrder) {
    for (const card of state.players[id]!.field) configureCard(card);
  }
  return state;
}

function fusionState(): {
  state: GameState;
  fireA: CardInstance;
  fireB: CardInstance;
} {
  const state = activeState(101);
  state.players.P1.hp = 10;
  state.players.P2.hp = 10;
  const [fireA, fireB, third] = state.players.P1.field;
  const [enemyA, enemyB, enemyC] = state.players.P2.field;
  configureCard(fireA!, { element: 'fuego', hp: 5 });
  configureCard(fireB!, { element: 'fuego', hp: 5 });
  configureCard(third!, { element: 'luz', hp: 10 });
  configureCard(enemyA!, { element: 'rayo', hp: 10, exhaustedUntilTurn: 99 });
  configureCard(enemyB!, { element: 'rayo', hp: 10, exhaustedUntilTurn: 99 });
  configureCard(enemyC!, { element: 'rayo', hp: 10, exhaustedUntilTurn: 99 });
  return { state, fireA: fireA!, fireB: fireB! };
}

describe('IA: prioridad de fusión', () => {
  it('fusiona cuando hay una fusión legal y ninguna jugada vital', () => {
    for (const difficulty of DIFFICULTIES) {
      const { state, fireA, fireB } = fusionState();
      const action = chooseBotAction(state, 'P1', difficulty);
      expect(action.type).toBe('fuse');
      if (action.type === 'fuse') {
        expect(new Set(action.instanceIds)).toEqual(
          new Set([fireA.instanceId, fireB.instanceId]),
        );
      }
    }
  });

  it('hereda la mejor pasiva eligiendo el orden de la pareja', () => {
    const stoneSkin: CardAbility = {
      name: 'Piel pétrea',
      text: 'Reduce 1 el daño recibido.',
      timing: 'passive',
      cooldown: 0,
      effects: [{ type: 'damageReduction', amount: 1 }],
    };
    for (const difficulty of DIFFICULTIES) {
      const { state, fireA, fireB } = fusionState();
      configureCard(fireA, { element: 'fuego', hp: 5, passive: stoneSkin });
      configureCard(fireB, { element: 'fuego', hp: 5, passive: null });
      const action = chooseBotAction(state, 'P1', difficulty);
      expect(action.type).toBe('fuse');
      if (action.type === 'fuse') {
        expect(action.instanceIds).toEqual([fireA.instanceId, fireB.instanceId]);
      }
    }
  });

  it('valora mejor las fusiones con pasivas más fuertes y por elemento', () => {
    const strong: CardAbility = {
      name: 'Piel pétrea',
      text: '',
      timing: 'passive',
      cooldown: 0,
      effects: [{ type: 'damageReduction', amount: 1 }],
    };
    expect(fusionResultValue('fuego', strong)).toBeGreaterThan(
      fusionResultValue('fuego', null),
    );
    expect(fusionResultValue('luz', null)).toBeGreaterThan(
      fusionResultValue('viento', null),
    );
    expect(fusionResultValue('tierra', null)).toBeGreaterThan(
      fusionResultValue('fuego', null),
    );
  });

  it('prefiere una victoria inmediata antes que fusionar', () => {
    for (const difficulty of DIFFICULTIES) {
      const { state } = fusionState();
      const attacker = state.players.P1.field[2]!;
      configureCard(attacker, {
        element: 'rayo',
        hp: 10,
        damage: [10, 10, 10, 10, 10, 10],
      });
      const target = state.players.P2.field[0]!;
      configureCard(target, { element: 'rayo', hp: 2 });
      state.players.P2.hp = 1;

      const action = chooseBotAction(state, 'P1', difficulty);
      expect(action.type).toBe('attack');
      if (action.type === 'attack') {
        expect(action.attackerId).toBe(attacker.instanceId);
        expect(action.targetIds).toEqual([target.instanceId]);
      }
    }
  });

  it('prefiere evitar una derrota inminente antes que fusionar', () => {
    for (const difficulty of DIFFICULTIES) {
      const { state } = fusionState();
      state.players.P1.hp = 1;
      // El mazo rival solo tiene cartas inofensivas para que, tras eliminar
      // a la única amenaza, el reemplazo no vuelva a poner en peligro al bot.
      const template = state.players.P2.deck[0]!;
      state.players.P2.deck = Array.from({ length: 24 }, (_, index) => {
        const card = structuredClone(template);
        card.instanceId = `P2-harmless-${index}`;
        configureCard(card, {
          element: 'luz',
          hp: 10,
          damage: [0, 0, 0, 0, 0, 0],
        });
        return card;
      });
      const attacker = state.players.P1.field[0]!;
      configureCard(attacker, {
        element: 'fuego',
        hp: 5,
        damage: [10, 10, 10, 10, 10, 10],
      });
      configureCard(state.players.P1.field[1]!, { element: 'fuego', hp: 5 });
      configureCard(state.players.P1.field[2]!, { element: 'luz', hp: 1 });

      const threat = state.players.P2.field[0]!;
      configureCard(threat, {
        element: 'rayo',
        hp: 1,
        damage: [10, 10, 10, 10, 10, 10],
      });
      configureCard(state.players.P2.field[1]!, {
        element: 'rayo',
        hp: 10,
        exhaustedUntilTurn: 99,
      });
      configureCard(state.players.P2.field[2]!, {
        element: 'rayo',
        hp: 10,
        exhaustedUntilTurn: 99,
      });

      const action = chooseBotAction(state, 'P1', difficulty);
      expect(action.type).toBe('attack');
      if (action.type === 'attack') {
        expect(action.targetIds).toEqual([threat.instanceId]);
      }
    }
  });
});

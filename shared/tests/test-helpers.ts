import { caForAtk, damageTableForAtk } from '../src/engine/damage';
import { createGame } from '../src/engine/game-engine';
import type {
  CardAbility,
  CardDefinition,
  CardInstance,
  Element,
} from '../src/models/card.model';
import type { GameState, PlayerId } from '../src/models/game-state.model';

let counter = 0;

export interface MakeCardOptions {
  playerId?: PlayerId;
  name?: string;
  element?: Element;
  hp?: number;
  atk?: number;
  val?: number;
  passive?: CardAbility | null;
  active?: CardAbility | null;
  instanceId?: string;
}

export function makeCard(options: MakeCardOptions = {}): CardInstance {
  counter += 1;
  const atk = options.atk ?? 4;
  const hp = options.hp ?? 6;
  const definition: CardDefinition = {
    id: `test-${counter}`,
    name: options.name ?? `Carta ${counter}`,
    element: options.element ?? 'rayo',
    val: options.val ?? 3,
    hp,
    atk,
    damage: damageTableForAtk(atk),
    ca: caForAtk(atk),
    passive: options.passive ?? null,
    active: options.active ?? null,
  };
  return {
    instanceId: options.instanceId ?? `${options.playerId ?? 'P1'}-${counter}`,
    definition,
    currentHp: hp,
    maxHp: hp,
    cooldownRemaining: 0,
    atkModifier: 0,
    nextRollModifier: 0,
    actedThisTurn: false,
    exhaustedUntilTurn: 0,
    attacksReceived: 0,
    survivedAttack: false,
    revealed: true,
  };
}

export function makeBattleState(
  p1Cards: CardInstance[],
  p2Cards: CardInstance[],
  active: PlayerId = 'P1',
): GameState {
  const state = createGame({ seed: 12345 });
  state.phase = 'PLAY';
  state.activePlayer = active;
  state.initiativeWinner = active;
  state.turnNumber = 1;
  state.pendingAttack = null;
  state.winner = null;
  state.players.P1.hp = 10;
  state.players.P2.hp = 10;
  state.players.P1.field = p1Cards;
  state.players.P2.field = p2Cards;
  state.players.P1.deck = [
    makeCard({ playerId: 'P1', name: 'Reserva P1 A' }),
    makeCard({ playerId: 'P1', name: 'Reserva P1 B' }),
    makeCard({ playerId: 'P1', name: 'Reserva P1 C' }),
  ];
  state.players.P2.deck = [
    makeCard({ playerId: 'P2', name: 'Reserva P2 A' }),
    makeCard({ playerId: 'P2', name: 'Reserva P2 B' }),
    makeCard({ playerId: 'P2', name: 'Reserva P2 C' }),
  ];
  return state;
}

export function passive(effects: CardAbility['effects'], name = 'Pasiva de prueba'): CardAbility {
  return { name, text: name, timing: 'passive', cooldown: 0, effects };
}

export function active(
  effects: CardAbility['effects'],
  timing: 'active' | 'onDefend' = 'active',
  name = 'Activa de prueba',
): CardAbility {
  return { name, text: name, timing, cooldown: 3, effects };
}

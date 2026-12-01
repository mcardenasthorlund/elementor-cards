import { describe, expect, it } from 'vitest';
import {
  activateActiveAbility,
  canBeTargeted,
  createGame,
  declareAttack,
  getActiveAbility,
  prepare,
  resolveReroll,
  respondDefense,
  rollAttack,
  rollCounter,
  rollInitiative,
  swapCards,
} from '../src/index';
import type { GameState, PlayerId } from '../src/models/game-state.model';
import { randomInt } from '../src/engine/rng';

function chooseActive(state: GameState, playerId: PlayerId): void {
  const player = state.players[playerId];
  if (player.activeUsedThisTurn) return;
  const card = player.field.find((candidate) => getActiveAbility(candidate));
  if (!card) return;
  const ability = card.definition.active!;
  const rival = state.players[playerId === 'P1' ? 'P2' : 'P1'];
  for (const effect of ability.effects) {
    if (effect.type === 'heal') {
      const target =
        effect.target === 'self'
          ? card
          : player.field.find((ally) => ally.currentHp < ally.maxHp && ally.currentHp > 0);
      if (!target) continue;
      if (target.instanceId === card.instanceId) {
        activateActiveAbility(state, playerId, card.instanceId, { kind: 'self' });
      } else {
        activateActiveAbility(state, playerId, card.instanceId, {
          kind: 'card',
          instanceId: target.instanceId,
        });
      }
      return;
    }
    if (effect.type === 'modifyAtk' && effect.target === 'self') {
      activateActiveAbility(state, playerId, card.instanceId, { kind: 'self' });
      return;
    }
    if (effect.type === 'modifyAtk' || effect.type === 'directCardDamage') {
      const victim = rival.field.find((candidate) => candidate.currentHp > 0);
      if (!victim) continue;
      activateActiveAbility(state, playerId, card.instanceId, {
        kind: 'card',
        instanceId: victim.instanceId,
      });
      return;
    }
  }
}

function playRandomGame(seed: number): GameState {
  let state = createGame({ seed });
  state = prepare(state, 'P1', []).state;
  state = prepare(state, 'P2', []).state;
  if (state.phase === 'INITIATIVE_TIE') {
    state = rollInitiative(state, 2).state;
  }

  for (let step = 0; step < 900; step += 1) {
    if (state.phase === 'GAME_OVER') return state;

    if (state.pendingAttack) {
      const stage = state.pendingAttack.stage;
      if (stage === 'ROLL') state = rollAttack(state, 1 + randomInt(state, 6)).state;
      else if (stage === 'DEFENSE') state = respondDefense(state, randomInt(state, 2) === 0).state;
      else if (stage === 'REROLL') state = resolveReroll(state, 1 + randomInt(state, 6)).state;
      else if (stage === 'COUNTER') state = rollCounter(state, 1 + randomInt(state, 6)).state;
      continue;
    }

    const active = state.activePlayer;
    if (!active) throw new Error('Turno sin jugador activo');
    const player = state.players[active];

    if (randomInt(state, 10) === 0) {
      chooseActive(state, active);
      if ((state.phase as string) === 'GAME_OVER') continue;
    }

    const ready = player.field.filter((card) => card.currentHp > 0 && !card.actedThisTurn);
    if (ready.length === 0) {
      throw new Error(`El jugador ${active} no tiene cartas listas`);
    }

    if (randomInt(state, 4) === 0) {
      const count = 1 + randomInt(state, Math.min(3, player.field.length));
      const ids = player.field.slice(0, count).map((card) => card.instanceId);
      state = swapCards(state, active, ids).state;
      continue;
    }

    const attacker = ready[randomInt(state, ready.length)]!;
    const rival = state.players[active === 'P1' ? 'P2' : 'P1'];
    const alive = rival.field.filter((card) => card.currentHp > 0);
    expect(alive.length).toBeGreaterThan(0);
    const valid = alive.filter((card) => canBeTargeted(card, alive));
    const pool = valid.length > 0 ? valid : alive;
    const target = pool[randomInt(state, pool.length)]!;
    state = declareAttack(state, attacker.instanceId, target.instanceId).state;
  }

  return state;
}

describe('simulación de partidas', () => {
  it('12 partidas aleatorias terminan sin bloqueos ni excepciones', () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = playRandomGame(seed * 997);
      expect(state.phase).toBe('GAME_OVER');
      expect(state.winner).toBeTruthy();
      expect(state.players.P1.hp).toBeGreaterThanOrEqual(0);
      expect(state.players.P2.hp).toBeGreaterThanOrEqual(0);
      // Al terminar, la carta final del derrotado se queda fuera de la mesa.
      expect(state.players.P1.field.length + state.players.P1.deck.length).toBeGreaterThanOrEqual(19);
      expect(state.players.P2.field.length + state.players.P2.deck.length).toBeGreaterThanOrEqual(19);
    }
  }, 20000);
});

import { describe, expect, it } from 'vitest';
import {
  activateActiveAbility,
  chooseBotAction,
  createGame,
  declareAttack,
  fuseCards,
  getAttackPrompt,
  passTurn,
  prepare,
  respondToPrompt,
  rollInitiative,
  swapCards,
  type BotAction,
  type BotDifficulty,
  type GameState,
  type PlayerId,
} from '../src/index';

function applyBotAction(
  state: GameState,
  playerId: PlayerId,
  action: BotAction,
): GameState {
  switch (action.type) {
    case 'prepare':
      return prepare(state, playerId, action.instanceIds).state;
    case 'rollInitiative':
      return rollInitiative(state).state;
    case 'roll':
      return respondToPrompt(state, true).state;
    case 'respondDefense':
      return respondToPrompt(state, action.accept).state;
    case 'attack':
      return declareAttack(
        state,
        action.attackerId,
        action.targetIds[0]!,
        action.targetIds[1],
      ).state;
    case 'swap':
      return swapCards(state, playerId, action.instanceIds).state;
    case 'fuse':
      return fuseCards(state, playerId, action.instanceIds).state;
    case 'activateAbility':
      return activateActiveAbility(
        state,
        playerId,
        action.instanceId,
        action.target,
      ).state;
    case 'pass':
      return passTurn(state).state;
    default:
      return state;
  }
}

function playBotGame(
  seed: number,
  difficulty: BotDifficulty,
  maxSteps = 1400,
): GameState {
  let state = createGame({ seed });

  for (let step = 0; step < maxSteps; step += 1) {
    if (state.phase === 'GAME_OVER') return state;

    if (state.phase === 'INITIATIVE_TIE') {
      state = rollInitiative(state).state;
      continue;
    }

    if (state.phase === 'PREPARE') {
      const pendingPlayer: PlayerId | null = !state.players.P1.ready
        ? 'P1'
        : !state.players.P2.ready
          ? 'P2'
          : null;
      if (!pendingPlayer) {
        throw new Error('Preparación incompleta sin jugador pendiente.');
      }
      const action = chooseBotAction(state, pendingPlayer, difficulty);
      state = applyBotAction(state, pendingPlayer, action);
      continue;
    }

    if (state.pendingAttack) {
      const prompt = getAttackPrompt(state);
      if (!prompt) throw new Error('Ataque pendiente sin prompt.');
      const action = chooseBotAction(state, prompt.playerId, difficulty);
      state = applyBotAction(state, prompt.playerId, action);
      continue;
    }

    const active = state.activePlayer;
    if (!active) throw new Error('Turno sin jugador activo.');
    const action = chooseBotAction(state, active, difficulty);
    state = applyBotAction(state, active, action);
  }

  throw new Error(`La partida ${seed} no terminó en ${maxSteps} pasos.`);
}

describe('IA del bot', () => {
  it('es determinista para el mismo estado y dificultad', () => {
    const state = createGame({ seed: 42 });
    state.phase = 'PLAY';
    state.activePlayer = 'P2';
    state.initiativeWinner = 'P2';
    for (const player of ['P1', 'P2'] as const) {
      for (const card of state.players[player].field) {
        card.actedThisTurn = false;
        card.exhaustedUntilTurn = 0;
      }
    }

    const first = chooseBotAction(state, 'P2', 'hard');
    const second = chooseBotAction(state, 'P2', 'hard');
    expect(second).toEqual(first);
  });

  it('juega partidas completas sin acciones ilegales (fácil y normal)', () => {
    for (const difficulty of ['easy', 'normal'] as const) {
      for (let seed = 1; seed <= 3; seed += 1) {
        const state = playBotGame(seed * 997, difficulty);
        expect(state.phase).toBe('GAME_OVER');
        expect(state.winner).toBeTruthy();
        expect(state.players.P1.hp).toBeGreaterThanOrEqual(0);
        expect(state.players.P2.hp).toBeGreaterThanOrEqual(0);
      }
    }
  }, 60_000);

  it('juega partidas completas en difícil y experto', () => {
    for (const difficulty of ['hard', 'expert'] as const) {
      const state = playBotGame(1234, difficulty);
      expect(state.phase).toBe('GAME_OVER');
      expect(state.winner).toBeTruthy();
    }
  }, 90_000);
});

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
  TURN_MS,
  SUDDEN_DEATH_TURN_MS,
  isSuddenDeath,
  turnDurationForState,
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

function createThreePlayerGame(seed: number): GameState {
  return createGame({
    seed,
    players: [
      { id: 'P1', name: 'Ana' },
      { id: 'P2', name: 'Bot 1' },
      { id: 'P3', name: 'Bot 2' },
    ],
  });
}

function playThreePlayerBotGame(
  seed: number,
  difficulty: BotDifficulty,
  maxSteps = 2400,
): GameState {
  let state = createThreePlayerGame(seed);

  for (let step = 0; step < maxSteps; step += 1) {
    if (state.phase === 'GAME_OVER') return state;

    if (state.phase === 'INITIATIVE_TIE') {
      state = rollInitiative(state).state;
      continue;
    }

    if (state.phase === 'PREPARE') {
      const pendingPlayer = state.playerOrder.find((id) => !state.players[id]?.ready);
      if (!pendingPlayer) throw new Error('Preparación incompleta sin jugador pendiente.');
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

  throw new Error(`La partida 3p ${seed} no terminó en ${maxSteps} pasos.`);
}

describe('IA del bot en partidas de 3 jugadores', () => {
  it('completa partidas de 3 jugadores sin acciones ilegales', () => {
    for (const difficulty of ['easy', 'normal'] as const) {
      const state = playThreePlayerBotGame(difficulty === 'easy' ? 311 : 733, difficulty);
      expect(state.phase).toBe('GAME_OVER');
      expect(state.winner).toBeTruthy();
      const placements = state.playerOrder
        .map((id) => state.players[id]!.placement)
        .sort((a, b) => (a ?? 99) - (b ?? 99));
      expect(placements).toEqual([1, 2, 3]);
    }
  }, 120_000);

  it('los bots de 3 jugadores pueden atacar a cualquiera de sus rivales', () => {
    const state = createThreePlayerGame(17);
    state.phase = 'PLAY';
    state.activePlayer = 'P2';
    state.initiativeWinner = 'P2';
    state.turnNumber = 1;
    for (const id of state.playerOrder) {
      for (const card of state.players[id]!.field) {
        card.actedThisTurn = false;
        card.exhaustedUntilTurn = 0;
      }
    }
    const action = chooseBotAction(state, 'P2', 'hard');
    expect(action.type).toBeTruthy();
    if (action.type === 'attack') {
      const attackerIds = new Set(state.players.P2.field.map((card) => card.instanceId));
      const enemyIds = new Set([
        ...state.players.P1.field.map((card) => card.instanceId),
        ...state.players.P3.field.map((card) => card.instanceId),
      ]);
      expect(attackerIds.has(action.attackerId)).toBe(true);
      for (const targetId of action.targetIds) {
        expect(enemyIds.has(targetId)).toBe(true);
        expect(attackerIds.has(targetId)).toBe(false);
      }
    }
  });
});

describe('Muerte súbita con 3 jugadores', () => {
  it('se activa cuando todos los vivos están a 5 o menos', () => {
    const state = createThreePlayerGame(5);
    state.phase = 'PLAY';
    state.players.P1.hp = 5;
    state.players.P2.hp = 5;
    state.players.P3.hp = 5;
    expect(isSuddenDeath(state)).toBe(true);
    expect(turnDurationForState(state)).toBe(SUDDEN_DEATH_TURN_MS);

    state.players.P2.hp = 6;
    expect(isSuddenDeath(state)).toBe(false);
    expect(turnDurationForState(state)).toBe(TURN_MS);

    state.players.P2.eliminated = true;
    expect(isSuddenDeath(state)).toBe(true);
  });
});

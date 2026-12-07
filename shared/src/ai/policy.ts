import type { GameState, PlayerId } from '../models/game-state.model';
import { getAttackPrompt } from '../engine/combat-resolver';
import { chooseMulligan } from './mulligan';
import { chooseTurnAction, shouldDefend } from './search';
import { BotError, type BotAction, type BotDifficulty } from './types';

/**
 * Decide la siguiente acción del bot para el estado actual.
 *
 * Es determinista: con el mismo estado y la misma dificultad devuelve siempre
 * la misma acción. No usa Math.random ni APIs externas.
 */
export function chooseBotAction(
  state: GameState,
  playerId: PlayerId,
  difficulty: BotDifficulty,
): BotAction {
  if (state.phase === 'PREPARE') {
    return {
      type: 'prepare',
      instanceIds: chooseMulligan(state, playerId, difficulty),
    };
  }

  if (state.phase === 'INITIATIVE_TIE') {
    return { type: 'rollInitiative' };
  }

  if (state.pendingAttack) {
    const prompt = getAttackPrompt(state);
    if (!prompt) {
      throw new BotError('El ataque pendiente no tiene un prompt válido.');
    }
    if (prompt.playerId !== playerId) {
      throw new BotError('La decisión pendiente no corresponde al bot.');
    }
    if (prompt.kind === 'defense') {
      return {
        type: 'respondDefense',
        accept: shouldDefend(state, playerId),
      };
    }
    return { type: 'roll' };
  }

  if (state.phase !== 'PLAY') {
    return { type: 'pass' };
  }

  if (state.activePlayer !== playerId) {
    throw new BotError('No es el turno del bot.');
  }

  const action = chooseTurnAction(state, playerId, difficulty);
  if (!action) return { type: 'pass' };

  switch (action.type) {
    case 'attack':
      return {
        type: 'attack',
        attackerId: action.attackerId,
        targetIds: action.targetIds,
      };
    case 'swap':
      return { type: 'swap', instanceIds: action.instanceIds };
    case 'fuse':
      return { type: 'fuse', instanceIds: action.instanceIds };
    case 'activateAbility':
      return {
        type: 'activateAbility',
        instanceId: action.instanceId,
        target: action.target,
      };
    default:
      return { type: 'pass' };
  }
}

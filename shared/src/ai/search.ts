import type { CardInstance } from '../models/card.model';
import type { GameState, PlayerId } from '../models/game-state.model';
import { effectsOf, getDefenseAbility } from '../engine/abilities';
import { activateActiveAbility } from '../engine/game-engine';
import {
  declareAttack,
  getAttackPrompt,
  resolveReroll,
  respondDefense,
  rollAttack,
  rollCounter,
} from '../engine/combat-resolver';
import { opponentOf } from '../engine/state-utils';
import {
  evaluateState,
  hiddenActionValue,
  scoreTurnAction,
  terminalValue,
} from './evaluate';
import {
  enumerateTurnActions,
  type TurnAction,
} from './legal-actions';
import type { BotDifficulty } from './types';

interface EvaluationConfig {
  topK: number;
  opponentLookahead: boolean;
  branchDefense: boolean;
  threatWeight: number;
}

const CONFIG: Record<BotDifficulty, EvaluationConfig> = {
  easy: {
    topK: 1,
    opponentLookahead: false,
    branchDefense: false,
    threatWeight: 0,
  },
  normal: {
    topK: 4,
    opponentLookahead: false,
    branchDefense: false,
    threatWeight: 0,
  },
  hard: {
    topK: 4,
    opponentLookahead: true,
    branchDefense: false,
    threatWeight: 1.4,
  },
  expert: {
    topK: 6,
    opponentLookahead: true,
    branchDefense: true,
    threatWeight: 2,
  },
};

const PRIORITY: Record<TurnAction['type'], number> = {
  attack: 0,
  activateAbility: 1,
  fuse: 2,
  swap: 3,
};

function rankedActions(
  state: GameState,
  actorId: PlayerId,
  difficulty: BotDifficulty,
): TurnAction[] {
  return enumerateTurnActions(state, actorId)
    .map((action, index) => ({
      action,
      index,
      score: scoreTurnAction(state, action, actorId, difficulty),
    }))
    .sort(
      (first, second) =>
        second.score - first.score ||
        PRIORITY[first.action.type] - PRIORITY[second.action.type] ||
        first.index - second.index,
    )
    .map((entry) => entry.action);
}

function reductionOf(card: CardInstance): number {
  return effectsOf(card, 'damageReduction').reduce(
    (total, effect) =>
      total + (effect.type === 'damageReduction' ? effect.amount : 0),
    0,
  );
}

/**
 * Decisión determinista de defensa: acepta si evita una muerte, bloquea al
 * menos 2 de daño o si merece la pena forzar la repetición de un dado alto.
 */
export function shouldDefend(state: GameState, defenderId: PlayerId): boolean {
  const pending = state.pendingAttack;
  if (!pending || pending.stage !== 'DEFENSE') return false;

  const defender = state.players[defenderId];
  const target = defender.field.find(
    (card) => card.instanceId === pending.targetInstanceId,
  );
  if (!target) return false;

  const ability = getDefenseAbility(target, pending.roll ?? 0);
  if (!ability) return false;

  const incoming = Math.max(0, pending.damage - reductionOf(target));
  if (target.currentHp <= incoming) return true;

  let blocked = 0;
  let blockAll = false;
  let forceReroll = false;

  for (const effect of ability.effects) {
    switch (effect.type) {
      case 'blockDamage':
        blocked += effect.amount;
        break;
      case 'blockAllDamage':
        blockAll = true;
        break;
      case 'forceRerollIfRoll':
        if (pending.roll !== null && effect.rolls.includes(pending.roll)) {
          forceReroll = true;
        }
        break;
      default:
        break;
    }
  }

  if (blockAll) return true;
  if (forceReroll && (pending.roll ?? 0) >= 4) return true;
  return blocked >= 2;
}

function averageDice(evaluator: (d6: number) => number): number {
  let total = 0;
  for (let d6 = 1; d6 <= 6; d6 += 1) {
    total += evaluator(d6);
  }
  return total / 6;
}

/** Mejor puntuación heurística de las acciones disponibles para un jugador. */
export function bestActionScore(
  state: GameState,
  actorId: PlayerId,
  difficulty: BotDifficulty,
): number {
  const actions = enumerateTurnActions(state, actorId);
  if (actions.length === 0) return 0;
  return actions.reduce(
    (best, action) =>
      Math.max(best, scoreTurnAction(state, action, actorId, difficulty)),
    0,
  );
}

function leafValue(
  state: GameState,
  botId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): number {
  if (state.phase === 'GAME_OVER') return terminalValue(state, botId);

  let value = evaluateState(state, botId);
  const opponentId = opponentOf(botId);

  if (
    config.opponentLookahead &&
    state.phase === 'PLAY' &&
    state.activePlayer === opponentId
  ) {
    value -= bestActionScore(state, opponentId, difficulty) * config.threatWeight;
  }

  return value;
}

function expectedFromPending(
  state: GameState,
  botId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): number {
  const pending = state.pendingAttack;
  if (!pending) return leafValue(state, botId, difficulty, config);

  switch (pending.stage) {
    case 'DEFENSE': {
      const prompt = getAttackPrompt(state);
      if (!prompt || prompt.kind !== 'defense') {
        return leafValue(state, botId, difficulty, config);
      }

      const defenderId = prompt.playerId;
      try {
        if (defenderId === botId) {
          const accept = expectedFromPending(
            respondDefense(state, true).state,
            botId,
            difficulty,
            config,
          );
          const decline = expectedFromPending(
            respondDefense(state, false).state,
            botId,
            difficulty,
            config,
          );
          return Math.max(accept, decline);
        }

        if (config.branchDefense) {
          const accept = expectedFromPending(
            respondDefense(state, true).state,
            botId,
            difficulty,
            config,
          );
          const decline = expectedFromPending(
            respondDefense(state, false).state,
            botId,
            difficulty,
            config,
          );
          return Math.min(accept, decline);
        }

        return expectedFromPending(
          respondDefense(state, shouldDefend(state, defenderId)).state,
          botId,
          difficulty,
          config,
        );
      } catch {
        return leafValue(state, botId, difficulty, config);
      }
    }

    case 'REROLL':
      return averageDice((d6) =>
        expectedFromPending(
          resolveReroll(state, d6).state,
          botId,
          difficulty,
          config,
        ),
      );

    case 'COUNTER':
      return averageDice((d6) =>
        expectedFromPending(
          rollCounter(state, d6).state,
          botId,
          difficulty,
          config,
        ),
      );

    case 'ROLL':
      return averageDice((d6) =>
        expectedFromPending(
          rollAttack(state, d6).state,
          botId,
          difficulty,
          config,
        ),
      );

    default:
      return leafValue(state, botId, difficulty, config);
  }
}

function evaluateAttackAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'attack' }>,
  botId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): number {
  const [firstTarget, secondTarget] = action.targetIds;
  if (!firstTarget) return -1_000_000;

  let total = 0;
  let failures = 0;

  for (let d6 = 1; d6 <= 6; d6 += 1) {
    try {
      const declared = declareAttack(
        state,
        action.attackerId,
        firstTarget,
        secondTarget,
      ).state;
      const rolled = rollAttack(declared, d6).state;
      total += expectedFromPending(rolled, botId, difficulty, config);
    } catch {
      failures += 1;
    }
  }

  if (failures === 6) return -1_000_000;
  return total / 6;
}

function evaluateAbilityAction(
  state: GameState,
  action: Extract<TurnAction, { type: 'activateAbility' }>,
  botId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): number {
  try {
    const next = activateActiveAbility(
      state,
      botId,
      action.instanceId,
      action.target,
    ).state;
    if (next.phase === 'GAME_OVER') return terminalValue(next, botId);

    // La habilidad no consume el turno: se suma una estimación de la mejor
    // acción que aún puede hacer el bot después.
    const followUp = bestActionScore(next, botId, difficulty);
    return leafValue(next, botId, difficulty, config) + followUp * 0.5;
  } catch {
    return -1_000_000;
  }
}

function actionValue(
  state: GameState,
  action: TurnAction,
  botId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): number {
  switch (action.type) {
    case 'attack':
      return evaluateAttackAction(state, action, botId, difficulty, config);
    case 'activateAbility':
      return evaluateAbilityAction(state, action, botId, difficulty, config);
    case 'swap':
    case 'fuse':
      return hiddenActionValue(state, action, botId, botId);
    default:
      return -1_000_000;
  }
}

export function chooseTurnAction(
  state: GameState,
  playerId: PlayerId,
  difficulty: BotDifficulty,
): TurnAction | null {
  const actions = rankedActions(state, playerId, difficulty);
  if (actions.length === 0) return null;
  if (difficulty === 'easy') return actions[0] ?? null;

  const config = CONFIG[difficulty];
  let bestAction: TurnAction | null = null;
  let bestValue = -Infinity;

  for (const action of actions.slice(0, config.topK)) {
    const value = actionValue(state, action, playerId, difficulty, config);
    if (value > bestValue) {
      bestValue = value;
      bestAction = action;
    }
  }

  return bestAction ?? actions[0] ?? null;
}

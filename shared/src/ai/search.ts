import type { CardInstance } from '../models/card.model';
import type { GameState, PlayerId, PlayerState } from '../models/game-state.model';
import {
  createFusedCard,
  isFusionElement,
} from '../data/card-factory';
import {
  effectsOf,
  getDefenseAbility,
  isAlive,
  isFrozen,
} from '../engine/abilities';
import { activateActiveAbility } from '../engine/game-engine';
import {
  declareAttack,
  getAttackPrompt,
  resolveAttackCurse,
  resolveReroll,
  respondDefense,
  rollAttack,
  rollCounter,
} from '../engine/combat-resolver';
import { cloneState } from '../engine/state-utils';
import {
  approxDamage,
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

function opponentsOf(state: GameState, playerId: PlayerId): PlayerState[] {
  return state.playerOrder
    .filter((id) => id !== playerId)
    .map((id) => state.players[id])
    .filter((player): player is PlayerState => Boolean(player) && !player.eliminated);
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function targetReduction(card: CardInstance): number {
  return effectsOf(card, 'damageReduction').reduce(
    (total, effect) =>
      total + (effect.type === 'damageReduction' ? effect.amount : 0),
    0,
  );
}

function incomingAttackFactor(card: CardInstance): number {
  return effectsOf(card, 'incomingAttackMultiplier').reduce(
    (factor, effect) =>
      effect.type === 'incomingAttackMultiplier' ? factor * effect.factor : factor,
    1,
  );
}

function threatDamage(
  attacker: CardInstance,
  target: CardInstance,
  roll: number,
  scale = 1,
): number {
  const raw = Math.round(approxDamage(attacker, target, roll) * scale);
  const effective = Math.max(0, raw - targetReduction(target));
  const factor = incomingAttackFactor(target);
  return factor === 1 ? effective : Math.max(0, Math.round(effective * factor));
}

/**
 * Estima cuántas cartas del bot podrían morir antes de su próximo turno.
 * La vida del jugador baja 1 por cada carta derrotada, así que si esta cifra
 * alcanza su vida actual, la derrota es inminente.
 */
function estimatedKillsByOpponents(state: GameState, botId: PlayerId): number {
  const bot = state.players[botId];
  if (!bot || bot.eliminated || bot.hp <= 0) return 0;
  const targets = bot.field.filter(isAlive);
  if (targets.length === 0) return bot.hp;

  let total = 0;

  for (const opponentId of state.playerOrder) {
    if (opponentId === botId) continue;
    const opponent = state.players[opponentId];
    if (!opponent || opponent.eliminated || opponent.skipNextTurn) continue;

    const actsNow =
      state.phase === 'PLAY' && state.activePlayer === opponentId;
    const nextTurn = actsNow ? state.turnNumber : state.turnNumber + 1;
    const abilityReady = (card: CardInstance): boolean => {
      if (!isAlive(card) || isFrozen(card, nextTurn)) return false;
      if (card.cooldownRemaining > (actsNow ? 0 : 1)) return false;
      return true;
    };

    let abilityKills = 0;
    if (!actsNow || !opponent.activeUsedThisTurn) {
      for (const card of opponent.field) {
        if (!abilityReady(card)) continue;
        const active = card.definition.active;
        if (!active || active.timing !== 'active') continue;
        for (const effect of active.effects) {
          if (
            effect.type === 'directCardDamage' &&
            targets.some((target) => target.currentHp <= effect.amount)
          ) {
            abilityKills = 1;
          }
        }
      }
    }

    let cardKills = abilityKills;
    for (const attacker of opponent.field) {
      if (!isAlive(attacker) || isFrozen(attacker, nextTurn)) continue;
      if (attacker.exhaustedUntilTurn > nextTurn) continue;
      if (actsNow && attacker.actedThisTurn) continue;

      if (attacker.definition.collapseAttack) {
        const kills = [];
        for (let roll = 1; roll <= 6; roll += 1) {
          kills.push(
            targets.filter(
              (target) => threatDamage(attacker, target, roll) >= target.currentHp,
            ).length,
          );
        }
        cardKills += median(kills);
        continue;
      }

      if (attacker.definition.splitAttack) {
        const kills = [];
        for (let roll = 1; roll <= 6; roll += 1) {
          let count = 0;
          for (const target of targets) {
            if (threatDamage(attacker, target, roll, 0.5) >= target.currentHp) count += 1;
          }
          kills.push(Math.min(2, count));
        }
        cardKills += median(kills);
        continue;
      }

      if (attacker.chainReady) {
        const factors = [1, 0.75, 0.5];
        const kills = [];
        for (let roll = 1; roll <= 6; roll += 1) {
          const remaining = [...targets];
          let count = 0;
          for (const factor of factors) {
            const index = remaining.findIndex(
              (target) =>
                threatDamage(attacker, target, roll, factor) >= target.currentHp,
            );
            if (index >= 0) {
              remaining.splice(index, 1);
              count += 1;
            }
          }
          kills.push(count);
        }
        cardKills += median(kills);
        continue;
      }

      for (const target of targets) {
        let killRolls = 0;
        for (let roll = 1; roll <= 6; roll += 1) {
          if (threatDamage(attacker, target, roll) >= target.currentHp) killRolls += 1;
        }
        if (killRolls >= 3) {
          cardKills += 1;
          break;
        }
      }
    }

    total += cardKills;
  }

  return total;
}

const LOSS_DANGER = 100;

function dangerOfState(state: GameState, botId: PlayerId): number {
  if (state.phase === 'GAME_OVER') return state.winner === botId ? 0 : LOSS_DANGER;
  return estimatedKillsByOpponents(state, botId);
}

function expectedDangerFromPending(state: GameState, botId: PlayerId): number {
  if (state.phase === 'GAME_OVER') return state.winner === botId ? 0 : LOSS_DANGER;
  const pending = state.pendingAttack;
  if (!pending) return dangerOfState(state, botId);

  switch (pending.stage) {
    case 'DEFENSE': {
      const prompt = getAttackPrompt(state);
      if (!prompt || prompt.kind !== 'defense') return dangerOfState(state, botId);
      try {
        return expectedDangerFromPending(
          respondDefense(state, shouldDefend(state, prompt.playerId)).state,
          botId,
        );
      } catch {
        return dangerOfState(state, botId);
      }
    }
    case 'REROLL':
      return averageDice((d6) =>
        expectedDangerFromPending(resolveReroll(state, d6).state, botId),
      );
    case 'COUNTER':
      return averageDice((d6) =>
        expectedDangerFromPending(rollCounter(state, d6).state, botId),
      );
    case 'ROLL':
      return averageDice((d6) =>
        expectedDangerFromPending(rollAttack(state, d6).state, botId),
      );
    case 'CURSE':
      try {
        return expectedDangerFromPending(resolveAttackCurse(state).state, botId);
      } catch {
        return dangerOfState(state, botId);
      }
    default:
      return dangerOfState(state, botId);
  }
}

function winChanceFromPending(state: GameState, botId: PlayerId): number {
  if (state.phase === 'GAME_OVER') return state.winner === botId ? 1 : 0;
  const pending = state.pendingAttack;
  if (!pending) return 0;

  switch (pending.stage) {
    case 'DEFENSE': {
      const prompt = getAttackPrompt(state);
      if (!prompt || prompt.kind !== 'defense') return 0;
      try {
        const accept = winChanceFromPending(respondDefense(state, true).state, botId);
        const decline = winChanceFromPending(respondDefense(state, false).state, botId);
        return prompt.playerId === botId ? Math.max(accept, decline) : Math.min(accept, decline);
      } catch {
        return 0;
      }
    }
    case 'REROLL':
      return averageDice((d6) =>
        winChanceFromPending(resolveReroll(state, d6).state, botId),
      );
    case 'COUNTER':
      return averageDice((d6) =>
        winChanceFromPending(rollCounter(state, d6).state, botId),
      );
    case 'ROLL':
      return averageDice((d6) =>
        winChanceFromPending(rollAttack(state, d6).state, botId),
      );
    case 'CURSE':
      try {
        return winChanceFromPending(resolveAttackCurse(state).state, botId);
      } catch {
        return 0;
      }
    default:
      return 0;
  }
}

/** ¿Esta acción gana la partida de forma inmediata y fiable? */
function actionWinsNow(
  state: GameState,
  action: TurnAction,
  botId: PlayerId,
): boolean {
  if (action.type === 'activateAbility') {
    try {
      const next = activateActiveAbility(
        state,
        botId,
        action.instanceId,
        action.target,
      ).state;
      return next.phase === 'GAME_OVER' && next.winner === botId;
    } catch {
      return false;
    }
  }

  if (action.type !== 'attack') return false;
  const [firstTarget, secondTarget] = action.targetIds;
  if (!firstTarget) return false;

  let total = 0;
  let valid = 0;
  for (let d6 = 1; d6 <= 6; d6 += 1) {
    try {
      const declared = declareAttack(
        state,
        action.attackerId,
        firstTarget,
        secondTarget,
      ).state;
      const rolled = rollAttack(declared, d6).state;
      total += winChanceFromPending(rolled, botId);
      valid += 1;
    } catch {
      // Tirada inválida para esta acción.
    }
  }
  return valid > 0 && total / valid >= 0.5;
}

function slotOf(instanceId: string): number {
  const slot = Number(instanceId.split('-')[1]);
  return Number.isFinite(slot) ? slot : 0;
}

function replaceWithAverageCard(card: CardInstance): void {
  card.maxHp = 7;
  card.currentHp = 7;
  card.definition.hp = 7;
  card.definition.passive = null;
  card.definition.active = null;
  card.definition.fusionPassive = null;
  card.definition.tier = 1;
  card.definition.splitAttack = false;
  card.definition.collapseAttack = false;
  card.cooldownRemaining = 0;
  card.atkModifier = 0;
  card.nextRollModifier = 0;
  card.actedThisTurn = false;
  card.exhaustedUntilTurn = 0;
  card.frozenUntilTurn = undefined;
  card.chainReady = false;
}

function fusionApproxDanger(
  state: GameState,
  action: Extract<TurnAction, { type: 'fuse' }>,
  botId: PlayerId,
): number {
  const [firstId, secondId] = action.instanceIds;
  const first = state.players[botId]?.field.find((card) => card.instanceId === firstId);
  const second = state.players[botId]?.field.find((card) => card.instanceId === secondId);
  if (!first || !second || !isFusionElement(first.definition.element)) {
    return dangerOfState(state, botId);
  }

  const next = cloneState(state);
  const player = next.players[botId];
  const firstIndex = player.field.findIndex((card) => card.instanceId === firstId);
  const secondIndex = player.field.findIndex((card) => card.instanceId === secondId);
  if (firstIndex < 0 || secondIndex < 0) return dangerOfState(state, botId);

  const fused = createFusedCard(
    next,
    botId,
    slotOf(firstId),
    first.definition.element,
    first.definition.passive,
  );
  fused.currentHp = fused.maxHp;
  fused.actedThisTurn = false;
  fused.exhaustedUntilTurn = 0;
  fused.frozenUntilTurn = undefined;

  const replacement = structuredClone(second);
  replaceWithAverageCard(replacement);
  replacement.instanceId = `approx-${second.instanceId}`;
  replacement.definition.id = `approx-${second.definition.id}`;

  player.field[firstIndex] = fused;
  player.field[secondIndex] = replacement;
  return dangerOfState(next, botId);
}

function swapApproxDanger(
  state: GameState,
  action: Extract<TurnAction, { type: 'swap' }>,
  botId: PlayerId,
): number {
  const next = cloneState(state);
  const player = next.players[botId];
  for (const instanceId of action.instanceIds) {
    const card = player.field.find((candidate) => candidate.instanceId === instanceId);
    if (card) replaceWithAverageCard(card);
  }
  return dangerOfState(next, botId);
}

function actionDanger(
  state: GameState,
  action: TurnAction,
  botId: PlayerId,
): number {
  switch (action.type) {
    case 'attack': {
      const [firstTarget, secondTarget] = action.targetIds;
      if (!firstTarget) return LOSS_DANGER;
      let total = 0;
      let valid = 0;
      for (let d6 = 1; d6 <= 6; d6 += 1) {
        try {
          const declared = declareAttack(
            state,
            action.attackerId,
            firstTarget,
            secondTarget,
          ).state;
          const rolled = rollAttack(declared, d6).state;
          total += expectedDangerFromPending(rolled, botId);
          valid += 1;
        } catch {
          // Tirada inválida para esta acción.
        }
      }
      return valid > 0 ? total / valid : LOSS_DANGER;
    }
    case 'activateAbility':
      try {
        const next = activateActiveAbility(
          state,
          botId,
          action.instanceId,
          action.target,
        ).state;
        return dangerOfState(next, botId);
      } catch {
        return LOSS_DANGER;
      }
    case 'fuse':
      return fusionApproxDanger(state, action, botId);
    case 'swap':
      return swapApproxDanger(state, action, botId);
    default:
      return LOSS_DANGER;
  }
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
  const activeId = state.activePlayer;

  if (
    config.opponentLookahead &&
    state.phase === 'PLAY' &&
    activeId &&
    activeId !== botId
  ) {
    value -= bestActionScore(state, activeId, difficulty) * config.threatWeight;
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

function chooseBestFusion(
  state: GameState,
  fusions: readonly TurnAction[],
  playerId: PlayerId,
  difficulty: BotDifficulty,
  config: EvaluationConfig,
): TurnAction | null {
  if (fusions.length === 0) return null;

  if (difficulty === 'easy') {
    let best = fusions[0]!;
    let bestScore = scoreTurnAction(state, best, playerId, difficulty);
    for (const action of fusions.slice(1)) {
      const score = scoreTurnAction(state, action, playerId, difficulty);
      if (score > bestScore) {
        best = action;
        bestScore = score;
      }
    }
    return best;
  }

  let best = fusions[0]!;
  let bestValue = actionValue(state, best, playerId, difficulty, config);
  for (const action of fusions.slice(1)) {
    const value = actionValue(state, action, playerId, difficulty, config);
    if (value > bestValue) {
      best = action;
      bestValue = value;
    }
  }
  return best;
}

export function chooseTurnAction(
  state: GameState,
  playerId: PlayerId,
  difficulty: BotDifficulty,
): TurnAction | null {
  const actions = enumerateTurnActions(state, playerId);
  if (actions.length === 0) return null;

  const config = CONFIG[difficulty];
  const fusions = actions.filter((action) => action.type === 'fuse');
  const nonFusions = actions.filter((action) => action.type !== 'fuse');

  if (fusions.length > 0) {
    // 1. Ganar ahora siempre tiene prioridad sobre fusionar.
    let bestWin: TurnAction | null = null;
    let bestWinValue = -Infinity;
    for (const action of nonFusions) {
      if (!actionWinsNow(state, action, playerId)) continue;
      const value = actionValue(state, action, playerId, difficulty, config);
      if (value > bestWinValue) {
        bestWin = action;
        bestWinValue = value;
      }
    }
    if (bestWin) return bestWin;

    // 2. Si toda fusión deja una derrota inminente, buscar una jugada que la evite.
    const botHp = state.players[playerId].hp;
    const fusionDangers = fusions.map((action) =>
      actionDanger(state, action, playerId),
    );
    const safestFusionDanger = Math.min(...fusionDangers);
    if (safestFusionDanger >= botHp) {
      let bestSafe: TurnAction | null = null;
      let bestDanger = botHp;
      let bestSafeValue = -Infinity;
      for (const action of nonFusions) {
        const danger = actionDanger(state, action, playerId);
        if (danger >= botHp) continue;
        const value = actionValue(state, action, playerId, difficulty, config);
        if (
          danger < bestDanger ||
          (danger === bestDanger && value > bestSafeValue)
        ) {
          bestSafe = action;
          bestDanger = danger;
          bestSafeValue = value;
        }
      }
      if (bestSafe) return bestSafe;
    }

    // 3. Prioridad de fusión: elegir la mejor fusión legal.
    return chooseBestFusion(state, fusions, playerId, difficulty, config);
  }

  const ranked = rankedActions(state, playerId, difficulty);
  if (difficulty === 'easy') return ranked[0] ?? null;

  let bestAction: TurnAction | null = null;
  let bestValue = -Infinity;

  for (const action of ranked.slice(0, config.topK)) {
    const value = actionValue(state, action, playerId, difficulty, config);
    if (value > bestValue) {
      bestValue = value;
      bestAction = action;
    }
  }

  return bestAction ?? ranked[0] ?? null;
}

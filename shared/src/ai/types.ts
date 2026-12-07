import type { AbilityTarget, GameState, PlayerId } from '../models/game-state.model';

/** Niveles de dificultad disponibles para el bot local. */
export type BotDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface BotDifficultyInfo {
  value: BotDifficulty;
  label: string;
  description: string;
}

export const BOT_DIFFICULTIES: readonly BotDifficultyInfo[] = [
  {
    value: 'easy',
    label: 'Fácil',
    description: 'Juega con heurísticas simples y sin búsqueda.',
  },
  {
    value: 'normal',
    label: 'Normal',
    description: 'Calcula el resultado de sus ataques con los seis dados.',
  },
  {
    value: 'hard',
    label: 'Difícil',
    description: 'Planifica también la respuesta del rival.',
  },
  {
    value: 'expert',
    label: 'Experto',
    description: 'Búsqueda más profunda con presupuesto de nodos.',
  },
];

export type BotAction =
  | { type: 'prepare'; instanceIds: string[] }
  | { type: 'rollInitiative' }
  | { type: 'roll' }
  | { type: 'respondDefense'; accept: boolean }
  | { type: 'attack'; attackerId: string; targetIds: string[] }
  | { type: 'swap'; instanceIds: string[] }
  | { type: 'fuse'; instanceIds: [string, string] }
  | { type: 'activateAbility'; instanceId: string; target: AbilityTarget }
  | { type: 'pass' };

/**
 * Selección efímera que la UI muestra mientras el bot "elige" su jugada.
 * No forma parte del estado de la partida ni se envía al servidor.
 */
export type BotIntent =
  | { type: 'attack'; attackerId: string; targetIds: string[] }
  | { type: 'swap'; instanceIds: string[] }
  | { type: 'fuse'; instanceIds: [string, string] }
  | { type: 'ability'; instanceId: string; target: AbilityTarget };

export class BotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BotError';
  }
}

export function isBotDifficulty(value: string): value is BotDifficulty {
  return BOT_DIFFICULTIES.some((entry) => entry.value === value);
}

export function difficultyLabel(value: BotDifficulty): string {
  return BOT_DIFFICULTIES.find((entry) => entry.value === value)?.label ?? value;
}

export interface BotDecisionInput {
  state: GameState;
  playerId: PlayerId;
  difficulty: BotDifficulty;
}

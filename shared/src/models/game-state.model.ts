import type { CardInstance } from './card.model';

export type PlayerId = 'P1' | 'P2';

export type GamePhase =
  | 'PREPARE'
  | 'REVEAL'
  | 'INITIATIVE_TIE'
  | 'COMBAT'
  | 'ROUND_END'
  | 'GAME_OVER';

export type AttackStage =
  | 'PRE_ATTACK'
  | 'ROLL'
  | 'ON_ROLL6'
  | 'DEFENSE'
  | 'REROLL'
  | 'COUNTER'
  | 'ON_KILL';

export interface PendingAttack {
  attackerInstanceId: string;
  /** null = ataque directo a la vida del jugador rival. */
  targetInstanceId: string | null;
  stage: AttackStage;
  roll: number | null;
  /** Daño base calculado para el ataque (antes de bloqueos). */
  damage: number;
  /** Daño bloqueado por habilidades defensivas. */
  blocked: number;
  /** El excedente de este ataque no pasa a la vida del jugador. */
  preventOverflow: boolean;
  /** Daño directo adicional (Furia, Eclipse). */
  directDamage: number;
  counterRoll: number | null;
  rerolled: boolean;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  hp: number;
  hand: CardInstance[];
  activeDeck: CardInstance[];
  usedDeck: CardInstance[];
  field: CardInstance[];
  ready: boolean;
  mulliganUsed: boolean;
  attacksThisRound: number;
}

export type LogKind =
  | 'system'
  | 'initiative'
  | 'attack'
  | 'dice'
  | 'damage'
  | 'counter'
  | 'heal'
  | 'ability'
  | 'death'
  | 'round'
  | 'game';

export interface LogEntry {
  id: string;
  round: number;
  kind: LogKind;
  text: string;
  playerId?: PlayerId;
  cardName?: string;
  value?: number;
}

export interface GameState {
  gameId: string;
  round: number;
  phase: GamePhase;
  players: Record<PlayerId, PlayerState>;
  currentAttacker: PlayerId | null;
  initiativeWinner: PlayerId | null;
  valSums: Record<PlayerId, number> | null;
  pendingAttack: PendingAttack | null;
  rngState: number;
  winner: PlayerId | 'draw' | null;
  log: LogEntry[];
  nextLogId: number;
}

export type GameEvent =
  | { type: 'dice'; purpose: 'attack' | 'counter' | 'initiative' | 'reroll'; value: number }
  | {
      type: 'damage';
      target: 'card' | 'player';
      playerId: PlayerId;
      instanceId?: string;
      amount: number;
      blocked: number;
      overflow: number;
    }
  | { type: 'heal'; playerId: PlayerId; instanceId?: string; amount: number }
  | { type: 'death'; playerId: PlayerId; instanceId: string; cardName: string }
  | { type: 'ability'; playerId: PlayerId; instanceId: string; abilityName: string }
  | { type: 'reveal'; playerId: PlayerId; instanceIds: string[] }
  | { type: 'round'; round: number }
  | { type: 'gameover'; winner: PlayerId | 'draw' };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export interface NewGameConfig {
  p1Name?: string;
  p2Name?: string;
  seed?: number;
  gameId?: string;
}

export type AbilityTarget =
  | { kind: 'player' }
  | { kind: 'card'; instanceId: string };

/** Prompt que la UI debe mostrar durante un ataque. */
export type AttackPrompt =
  | {
      kind: 'preAttack' | 'onRoll6' | 'onKill' | 'defense';
      playerId: PlayerId;
      instanceId: string;
      cardName: string;
      abilityName: string;
      abilityText: string;
    }
  | {
      kind: 'rollAttack' | 'rollReroll' | 'rollCounter';
      playerId: PlayerId;
      instanceId: string;
    };

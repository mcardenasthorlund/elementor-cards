import type { CardInstance } from './card.model';

export type PlayerId = 'P1' | 'P2';

export const MAX_PLAYER_HP = 10;
export const STARTING_PLAYER_HP = 10;
export const STARTING_FIELD_SIZE = 3;
export const DECK_SIZE = 20;

export type GamePhase =
  | 'PREPARE'
  | 'REVEAL'
  | 'INITIATIVE_TIE'
  | 'PLAY'
  | 'GAME_OVER';

export type AttackStage = 'ROLL' | 'DEFENSE' | 'REROLL' | 'COUNTER' | 'CURSE';

export interface PendingAttack {
  attackerInstanceId: string;
  targetInstanceId: string;
  stage: AttackStage;
  roll: number | null;
  /** Daño base calculado para el ataque (antes de bloqueos). */
  damage: number;
  /** Daño bloqueado por habilidades defensivas. */
  blocked: number;
  counterRoll: number | null;
  rerolled: boolean;
  /** Segundo objetivo cuando la carta fusionada reparte el daño. */
  secondTargetInstanceId?: string | null;
  /** El ataque reparte el daño entre dos objetivos. */
  split?: boolean;
  /** El ataque encadena a tres objetivos (Tormenta). */
  chain?: boolean;
  /** El ataque es Colapso y sacrifica a Isla. */
  collapse?: boolean;
  /** Daño pendiente del aura de La Muerte al atacante. */
  curseAmount?: number;
  curseSourceInstanceId?: string | null;
  curseSourceName?: string;
  curseSourcePlayerId?: PlayerId;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  hp: number;
  /** Siempre 3 cartas mientras la partida está en curso. */
  field: CardInstance[];
  /** Mazo restante (17 al empezar). */
  deck: CardInstance[];
  ready: boolean;
  mulliganUsed: boolean;
  /** Ya usó una habilidad activa en este turno. */
  activeUsedThisTurn: boolean;
  /** Su próximo turno será saltado (Castigo Divino). */
  skipNextTurn: boolean;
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
  | 'turn'
  | 'swap'
  | 'timeout'
  | 'game';

export interface LogEntry {
  id: string;
  turn: number;
  kind: LogKind;
  text: string;
  playerId?: PlayerId;
  cardName?: string;
  value?: number;
}

export interface GameState {
  gameId: string;
  turnNumber: number;
  phase: GamePhase;
  players: Record<PlayerId, PlayerState>;
  activePlayer: PlayerId | null;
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
      target: 'card';
      playerId: PlayerId;
      instanceId: string;
      amount: number;
      blocked: number;
    }
  | { type: 'life'; playerId: PlayerId; amount: number }
  | { type: 'heal'; playerId: PlayerId; instanceId?: string; amount: number }
  | {
      type: 'curse';
      playerId: PlayerId;
      instanceId: string;
      amount: number;
      sourceName: string;
    }
  | {
      type: 'death';
      playerId: PlayerId;
      instanceId: string;
      cardName: string;
      replacementInstanceId?: string;
    }
  | {
      type: 'swapPenalty';
      playerId: PlayerId;
      outgoingInstanceId: string;
      incoming: CardInstance;
      amount: number;
      hpBefore: number;
      hpAfter: number;
      died: boolean;
      replacementInstanceId?: string;
    }
  | { type: 'replace'; playerId: PlayerId; instanceId: string; cardName: string }
  | {
      type: 'swap';
      playerId: PlayerId;
      outgoingInstanceIds: string[];
      incomingInstanceIds: string[];
    }
  | { type: 'ability'; playerId: PlayerId; instanceId: string; abilityName: string }
  | {
      type: 'freeze';
      playerId: PlayerId;
      instanceId: string;
      untilTurn: number;
      cardName: string;
    }
  | { type: 'reveal'; playerId: PlayerId; instanceIds: string[] }
  | {
      type: 'fusion';
      playerId: PlayerId;
      sourceInstanceIds: [string, string];
      sources: [CardInstance, CardInstance];
      fused: CardInstance;
      drawn: CardInstance | null;
    }
  | { type: 'turn'; turn: number; playerId: PlayerId }
  | { type: 'skipTurn'; playerId: PlayerId }
  | { type: 'timeout'; playerId: PlayerId }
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

export type AbilityTarget = { kind: 'self' } | { kind: 'card'; instanceId: string };

/** Prompt que la UI debe mostrar durante un ataque. */
export type AttackPrompt =
  | {
      kind: 'defense';
      playerId: PlayerId;
      instanceId: string;
      cardName: string;
      abilityName: string;
      abilityText: string;
    }
  | {
      kind: 'rollAttack' | 'rollCounter' | 'rollReroll';
      playerId: PlayerId;
      instanceId: string;
    }
  | {
      kind: 'curse';
      playerId: PlayerId;
      instanceId: string;
      cardName: string;
      amount: number;
    };

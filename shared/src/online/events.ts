import type { BattleFx } from '../engine/battle-fx';
import type { Element } from '../models/card.model';
import type {
  AbilityTarget,
  AttackPrompt,
  GameEvent,
  PlayerId,
} from '../models/game-state.model';
import type { GameView } from './view';
import type { StickerId } from './stickers';

export type RoomStatus = 'WAITING' | 'IN_PROGRESS' | 'FINISHED';

export type RoomMode = 'duel' | 'royale';

export interface RoomPlayerView {
  id: PlayerId;
  name: string;
  connected: boolean;
  ready: boolean;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  mode: RoomMode;
  maxPlayers: number;
  hostId: PlayerId;
  players: RoomPlayerView[];
  rematchVotes: PlayerId[];
  /** El host puede iniciar la partida con los jugadores actuales. */
  canStart: boolean;
  /** El servidor tiene habilitadas las herramientas de superadmin. */
  debugTools: boolean;
}

export interface SocketError {
  code: string;
  message: string;
}

/** Estado público del servidor para informar de mantenimiento o aforo completo. */
export interface ServerStatus {
  maintenance: boolean;
  maxRooms: number;
  activeRooms: number;
  canCreateRoom: boolean;
}

export interface GameUpdate {
  version: number;
  view: GameView;
  events: GameEvent[];
  prompt: AttackPrompt | null;
  fx: BattleFx | null;
  /** Momento (epoch ms) en el que vence el turno. null = reloj pausado. */
  turnDeadline: number | null;
  turnDurationMs: number;
}

export type RoomAck =
  | {
      ok: true;
      code: string;
      playerToken: string;
      playerId: PlayerId;
      room: RoomView;
      game: GameUpdate | null;
    }
  | { ok: false; error: SocketError };

export type DebugOperation =
  | 'setLife'
  | 'killCard'
  | 'forceSpecial'
  | 'swapWithElement'
  | 'twoOfElement'
  | 'lose';

export type GameAction =
  | { type: 'prepare'; instanceIds: string[] }
  | { type: 'swap'; instanceIds: string[] }
  | {
      type: 'attack';
      attackerInstanceId: string;
      targetInstanceId: string;
      secondTargetInstanceId?: string;
      mode?: 'collapse';
    }
  | { type: 'fusion'; instanceIds: [string, string] }
  | { type: 'respond'; accept: boolean }
  | { type: 'roll' }
  | { type: 'activateAbility'; instanceId: string; target: AbilityTarget }
  | {
      type: 'debug';
      operation: DebugOperation;
      playerId?: PlayerId;
      instanceId?: string;
      element?: Element;
    }
  | { type: 'rematch' };

export interface GameActionAck {
  ok: boolean;
  error?: SocketError;
}

/** Intención efímera de selección. No forma parte del estado autoritativo. */
export type PlayerIntent =
  | { type: 'idle' }
  | {
      type: 'attack';
      attackerId: string;
      targetId: string | null;
      secondaryTargetId?: string | null;
    }
  | { type: 'swap'; instanceIds: string[] };

export interface IntentUpdate {
  playerId: PlayerId;
  intent: PlayerIntent;
}

/** Sticker efímero: nunca forma parte del estado autoritativo de la partida. */
export interface StickerReceived {
  stickerId: StickerId;
  from: PlayerId;
  /** Epoch ms del servidor, útil para ordenar o descartar duplicados. */
  at: number;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { name: string; mode?: RoomMode; maxPlayers?: number },
    ack: (response: RoomAck) => void,
  ) => void;
  'room:join': (
    payload: { code: string; name: string },
    ack: (response: RoomAck) => void,
  ) => void;
  'room:start': (ack: (response: GameActionAck) => void) => void;
  'room:reconnect': (
    payload: { code: string; token: string },
    ack: (response: RoomAck) => void,
  ) => void;
  'room:leave': () => void;
  'game:action': (action: GameAction, ack: (response: GameActionAck) => void) => void;
  'game:intent': (intent: PlayerIntent, ack?: (response: GameActionAck) => void) => void;
  'sticker:send': (
    payload: { stickerId: string },
    ack: (response: GameActionAck) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'room:update': (room: RoomView) => void;
  'game:update': (update: GameUpdate) => void;
  'game:intent': (update: IntentUpdate) => void;
  'sticker:received': (sticker: StickerReceived) => void;
  'game:error': (error: SocketError) => void;
  'room:closed': (reason: string) => void;
  'server:status': (status: ServerStatus) => void;
}

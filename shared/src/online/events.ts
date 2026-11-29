import type { BattleFx } from '../engine/battle-fx';
import type {
  AbilityTarget,
  AttackPrompt,
  GameEvent,
  PlayerId,
} from '../models/game-state.model';
import type { GameView } from './view';

export type RoomStatus = 'WAITING' | 'IN_PROGRESS' | 'FINISHED';

export interface RoomPlayerView {
  id: PlayerId;
  name: string;
  connected: boolean;
  ready: boolean;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  hostId: PlayerId;
  players: RoomPlayerView[];
  rematchVotes: PlayerId[];
}

export interface SocketError {
  code: string;
  message: string;
}

export interface GameUpdate {
  version: number;
  view: GameView;
  events: GameEvent[];
  prompt: AttackPrompt | null;
  fx: BattleFx | null;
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

export type GameAction =
  | { type: 'mulligan'; instanceIds: string[] }
  | { type: 'deploy'; instanceIds: string[] }
  | { type: 'attack'; attackerInstanceId: string; targetInstanceId: string | null }
  | { type: 'respond'; accept: boolean }
  | { type: 'roll' }
  | { type: 'activateAbility'; instanceId: string; target: AbilityTarget }
  | { type: 'nextRound' }
  | { type: 'rematch' };

export interface GameActionAck {
  ok: boolean;
  error?: SocketError;
}

export interface ClientToServerEvents {
  'room:create': (payload: { name: string }, ack: (response: RoomAck) => void) => void;
  'room:join': (
    payload: { code: string; name: string },
    ack: (response: RoomAck) => void,
  ) => void;
  'room:reconnect': (
    payload: { code: string; token: string },
    ack: (response: RoomAck) => void,
  ) => void;
  'room:leave': () => void;
  'game:action': (action: GameAction, ack: (response: GameActionAck) => void) => void;
}

export interface ServerToClientEvents {
  'room:update': (room: RoomView) => void;
  'game:update': (update: GameUpdate) => void;
  'game:error': (error: SocketError) => void;
  'room:closed': (reason: string) => void;
}

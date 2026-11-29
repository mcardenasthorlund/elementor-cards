import {
  activateActiveAbility,
  buildBattleFx,
  declareAttack,
  deploy,
  getAttackPrompt,
  mulligan,
  nextRound,
  resolveReroll,
  respondToPrompt,
  rollAttack,
  rollCounter,
  rollInitiative,
  type ActionResult,
  type AttackPrompt,
  type BattleFx,
  type BattleFxKind,
  type GameAction,
  type GameEvent,
  type PlayerId,
} from '../../shared/src/index';
import type { Room, RoomManager } from './room-manager';

const FX_LOCK_MS = 1000;

export class MatchError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'MatchError';
  }
}

export interface MatchResult {
  events: GameEvent[];
  fx: BattleFx | null;
  prompt: AttackPrompt | null;
  rematchVote?: boolean;
  rematchStarted?: boolean;
}

export class MatchController {
  constructor(private readonly rooms: RoomManager) {}

  handle(room: Room, playerId: PlayerId, action: GameAction): MatchResult {
    if (!room.state) {
      throw new MatchError('ROOM_NOT_ACTIVE', 'La partida no está en curso.');
    }
    if (!room.players[playerId]) {
      throw new MatchError('NOT_IN_ROOM', 'No perteneces a esta sala.');
    }

    if (action.type === 'rematch') {
      if (room.status !== 'FINISHED' || room.state.phase !== 'GAME_OVER') {
        throw new MatchError('INVALID_ACTION', 'La partida todavía no ha terminado.');
      }
      room.rematchVotes.add(playerId);
      room.lastActivity = Date.now();
      if (room.rematchVotes.size >= 2) {
        this.rooms.startGame(room);
        room.lastActivity = Date.now();
        return {
          events: [],
          fx: null,
          prompt: null,
          rematchStarted: true,
        };
      }
      return {
        events: [],
        fx: null,
        prompt: null,
        rematchVote: true,
      };
    }

    if (room.status !== 'IN_PROGRESS') {
      throw new MatchError('ROOM_NOT_ACTIVE', 'La partida no está en curso.');
    }
    if (Date.now() < room.actionLockUntil) {
      throw new MatchError('WAIT', 'Espera a que termine la animación del impacto.');
    }

    const preState = room.state;

    let result: ActionResult;
    let kind: BattleFxKind | null = null;
    let forceFx = false;

    switch (action.type) {
      case 'mulligan':
        result = mulligan(preState, playerId, action.instanceIds);
        break;

      case 'deploy': {
        const deployed = deploy(preState, playerId, action.instanceIds);
        if (deployed.state.phase === 'INITIATIVE_TIE') {
          const initiative = rollInitiative(deployed.state);
          result = {
            state: initiative.state,
            events: [...deployed.events, ...initiative.events],
          };
        } else {
          result = deployed;
        }
        break;
      }

      case 'attack':
        result = declareAttack(
          preState,
          action.attackerInstanceId,
          action.targetInstanceId,
        );
        break;

      case 'respond': {
        const prompt = getAttackPrompt(preState);
        if (!prompt || prompt.playerId !== playerId) {
          throw new MatchError('NOT_YOUR_ACTION', 'No es tu decisión.');
        }
        if (
          prompt.kind !== 'preAttack' &&
          prompt.kind !== 'onRoll6' &&
          prompt.kind !== 'onKill' &&
          prompt.kind !== 'defense'
        ) {
          throw new MatchError('INVALID_ACTION', 'Esa acción no se responde con una habilidad.');
        }
        kind = prompt.kind === 'onKill' ? 'direct' : 'attack';
        result = respondToPrompt(preState, action.accept);
        break;
      }

      case 'roll': {
        const prompt = getAttackPrompt(preState);
        if (!prompt || prompt.playerId !== playerId) {
          throw new MatchError('NOT_YOUR_ACTION', 'No es tu tirada.');
        }
        if (prompt.kind === 'rollAttack') {
          kind = 'attack';
          result = rollAttack(preState);
        } else if (prompt.kind === 'rollReroll') {
          kind = 'attack';
          result = resolveReroll(preState);
        } else if (prompt.kind === 'rollCounter') {
          kind = 'counter';
          forceFx = true;
          result = rollCounter(preState);
        } else {
          throw new MatchError('INVALID_ACTION', 'No hay una tirada pendiente.');
        }
        break;
      }

      case 'activateAbility':
        if (!preState.players[playerId].field.some((card) => card.instanceId === action.instanceId)) {
          throw new MatchError('INVALID_ACTION', 'Esa carta no está en tu campo.');
        }
        result = activateActiveAbility(preState, action.instanceId, action.target);
        break;

      case 'nextRound':
        if (preState.phase !== 'ROUND_END') {
          throw new MatchError('INVALID_ACTION', 'La ronda no ha terminado.');
        }
        result = nextRound(preState);
        break;

      default: {
        const exhaustive: never = action;
        throw new MatchError('INVALID_ACTION', `Acción desconocida: ${String(exhaustive)}`);
      }
    }

    room.state = result.state;
    room.version += 1;
    room.lastActivity = Date.now();

    let fx: BattleFx | null = null;
    const hasDamage = result.events.some((event) => event.type === 'damage');
    if (kind && (hasDamage || forceFx)) {
      fx = buildBattleFx(preState, result.events, kind, room.fxSeq + 1);
      if (fx) {
        room.fxSeq += 1;
        room.actionLockUntil = Date.now() + FX_LOCK_MS;
      }
    }

    if (result.state.phase === 'GAME_OVER') {
      room.status = 'FINISHED';
      room.rematchVotes.clear();
    }

    return {
      events: result.events,
      fx,
      prompt: getAttackPrompt(result.state),
    };
  }
}

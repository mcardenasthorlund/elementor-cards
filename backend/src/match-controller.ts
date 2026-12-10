import {
  activateActiveAbility,
  BATTLE_INTRO_MS,
  buildBattleFx,
  debugForceSpecial,
  debugKillCard,
  debugLose,
  debugSetBothLife,
  debugSetTwoOfElement,
  debugSwapWithElement,
  declareAttack,
  FUSION_ANIMATION_MS,
  fuseCards,
  getAttackPrompt,
  passTurn,
  PLAYER_DEFEAT_LOCK_MS,
  prepare,
  resolveAttackCurse,
  resolveReroll,
  respondToPrompt,
  rollAttack,
  rollCounter,
  rollInitiative,
  swapCards,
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
const DEATH_LOCK_MS = 1000;
const PENALTY_LOCK_MS = 800;
const CURSE_LOCK_MS = 1400;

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
  constructor(
    private readonly rooms: RoomManager,
    private readonly battleIntroMs = BATTLE_INTRO_MS,
  ) {}

  /** Cierra el turno por tiempo cuando el servidor lo decide. */
  handleTimeout(room: Room): MatchResult | null {
    const state = room.state;
    if (!state || room.status !== 'IN_PROGRESS' || state.phase !== 'PLAY') return null;
    if (Date.now() < room.actionLockUntil) return null;

    const playerId = state.activePlayer;
    if (!playerId) return null;
    const pending = state.pendingAttack;
    if (pending && !(pending.stage === 'ROLL' && pending.roll === null)) return null;

    const result = passTurn(state);
    room.state = result.state;
    room.version += 1;
    room.lastActivity = Date.now();

    return {
      events: result.events,
      fx: null,
      prompt: getAttackPrompt(result.state),
    };
  }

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
      const requiredVotes = room.state?.playerOrder.length ?? 2;
      if (room.rematchVotes.size >= requiredVotes) {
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
      case 'prepare': {
        const prepared = prepare(preState, playerId, action.instanceIds);
        if (prepared.state.phase === 'INITIATIVE_TIE') {
          const initiative = rollInitiative(prepared.state);
          result = {
            state: initiative.state,
            events: [...prepared.events, ...initiative.events],
          };
        } else {
          result = prepared;
        }
        break;
      }

      case 'swap':
        result = swapCards(preState, playerId, action.instanceIds);
        break;

      case 'attack':
        result = declareAttack(
          preState,
          action.attackerInstanceId,
          action.targetInstanceId,
          action.secondTargetInstanceId,
          action.mode,
        );
        break;

      case 'fusion':
        result = fuseCards(preState, playerId, action.instanceIds);
        break;

      case 'respond': {
        const prompt = getAttackPrompt(preState);
        if (!prompt || prompt.playerId !== playerId) {
          throw new MatchError('NOT_YOUR_ACTION', 'No es tu decisión.');
        }
        if (prompt.kind !== 'defense') {
          throw new MatchError('INVALID_ACTION', 'Esa acción no se responde con una habilidad.');
        }
        kind = 'attack';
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
        } else if (prompt.kind === 'curse') {
          kind = null;
          result = resolveAttackCurse(preState);
        } else {
          throw new MatchError('INVALID_ACTION', 'No hay una tirada pendiente.');
        }
        break;
      }

      case 'activateAbility':
        if (!preState.players[playerId].field.some((card) => card.instanceId === action.instanceId)) {
          throw new MatchError('INVALID_ACTION', 'Esa carta no está en tu campo.');
        }
        result = activateActiveAbility(preState, playerId, action.instanceId, action.target);
        break;

      case 'debug': {
        if (preState.pendingAttack) {
          throw new MatchError('INVALID_ACTION', 'Hay un ataque pendiente.');
        }
        if (preState.phase !== 'PLAY') {
          throw new MatchError('INVALID_ACTION', 'La partida no está en juego.');
        }
        if (action.operation === 'setLife') {
          result = debugSetBothLife(preState);
          break;
        }

        if (!action.playerId || !preState.players[action.playerId]) {
          throw new MatchError('INVALID_ACTION', 'Falta el jugador objetivo.');
        }
        if (action.operation === 'twoOfElement') {
          if (!action.element) {
            throw new MatchError('INVALID_ACTION', 'Falta el elemento de las cartas.');
          }
          result = debugSetTwoOfElement(preState, action.playerId, action.element);
          break;
        }
        if (action.operation === 'lose') {
          result = debugLose(preState, action.playerId);
          break;
        }

        if (!action.instanceId) {
          throw new MatchError('INVALID_ACTION', 'Falta la carta objetivo.');
        }
        const card = preState.players[action.playerId].field.find(
          (candidate) => candidate.instanceId === action.instanceId,
        );
        if (!card) {
          throw new MatchError('INVALID_ACTION', 'Esa carta no está en la mesa del jugador.');
        }
        if (action.operation === 'swapWithElement') {
          if (!action.element) {
            throw new MatchError('INVALID_ACTION', 'Falta el elemento de la carta entrante.');
          }
          result = debugSwapWithElement(
            preState,
            action.playerId,
            action.instanceId,
            action.element,
          );
          break;
        }
        result =
          action.operation === 'killCard'
            ? debugKillCard(preState, action.playerId, action.instanceId)
            : debugForceSpecial(preState, action.playerId, action.instanceId);
        break;
      }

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
      if (fx) room.fxSeq += 1;
    }

    const hasDeath = result.events.some(
      (event) => event.type === 'death' || (event.type === 'swapPenalty' && event.died),
    );
    const hasPenalty = result.events.some(
      (event) => event.type === 'swapPenalty' && !event.died,
    );
    let lockMs = 0;
    if (fx) lockMs += FX_LOCK_MS;
    if (hasDeath) lockMs += DEATH_LOCK_MS;
    else if (hasPenalty) lockMs += PENALTY_LOCK_MS;
    if (result.events.some((event) => event.type === 'fusion')) {
      lockMs = Math.max(lockMs, FUSION_ANIMATION_MS);
    }
    if (result.events.some((event) => event.type === 'curse')) {
      lockMs = Math.max(lockMs, CURSE_LOCK_MS);
    }
    // La cinemática de inicio bloquea acciones y retrasa el arranque del reloj.
    if (preState.phase !== 'PLAY' && result.state.phase === 'PLAY') {
      lockMs = Math.max(lockMs, this.battleIntroMs);
    }
    // La derrota de un jugador también detiene la mesa mientras se reproduce.
    if (result.events.some((event) => event.type === 'elimination')) {
      lockMs = Math.max(lockMs, PLAYER_DEFEAT_LOCK_MS);
    }
    if (lockMs > 0) room.actionLockUntil = Date.now() + lockMs;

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

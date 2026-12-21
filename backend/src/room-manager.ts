import { randomInt, randomUUID } from 'node:crypto';
import type { GameState, PlayerId, RoomMode, RoomStatus, RoomView } from '../../shared/src/index';
import { createGame, normalizeAvatar, TURN_MS, type AvatarConfig } from '../../shared/src/index';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_PREFIX = 'ELM-';
const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000;
const SEAT_ORDER = ['P1', 'P2', 'P3', 'P4'] as const;

export interface RoomPlayer {
  id: PlayerId;
  token: string;
  name: string;
  avatar: AvatarConfig;
  /** Id de la cuenta registrada, si el jugador ha entrado con sesión. */
  userId?: string;
  socketId: string | null;
  connected: boolean;
}

export interface Room {
  code: string;
  createdAt: number;
  lastActivity: number;
  status: RoomStatus;
  mode: RoomMode;
  maxPlayers: number;
  players: Partial<Record<PlayerId, RoomPlayer>>;
  state: GameState | null;
  version: number;
  actionLockUntil: number;
  rematchVotes: Set<PlayerId>;
  /** Marcas de tiempo de los últimos stickers por jugador, para limitar spam. */
  stickerTimes: Partial<Record<PlayerId, number[]>>;
  fxSeq: number;
  turnDeadline: number | null;
  turnDurationMs: number;
}

export interface RoomManagerOptions {
  ttlMs?: number;
  /** Herramientas de superadmin; activas salvo que se desactiven explícitamente. */
  debugTools?: boolean;
}

export class RoomError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'RoomError';
  }
}

function normalizeName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 16);
  return clean || 'Jugador';
}

export function normalizeRoomCode(value: string): string {
  const clean = value.trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return '';
  if (clean.startsWith(CODE_PREFIX)) return clean;
  if (clean.startsWith('ELM')) {
    const rest = clean.slice(3).replace(/^-/, '');
    return `${CODE_PREFIX}${rest}`;
  }
  return `${CODE_PREFIX}${clean}`;
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly ttlMs: number;
  private readonly debugTools: boolean;

  constructor(options: RoomManagerOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.debugTools = options.debugTools ?? true;
  }

  create(
    name: string,
    options: {
      mode?: RoomMode;
      maxPlayers?: number;
      avatar?: AvatarConfig;
      userId?: string;
    } = {},
  ): { room: Room; player: RoomPlayer } {
    const code = this.generateCode();
    const mode = options.mode ?? 'duel';
    const maxPlayers =
      mode === 'royale' ? Math.min(4, Math.max(3, options.maxPlayers ?? 3)) : 2;
    const player: RoomPlayer = {
      id: 'P1',
      token: randomUUID(),
      name: normalizeName(name),
      avatar: normalizeAvatar(options.avatar),
      userId: options.userId,
      socketId: null,
      connected: false,
    };
    const room: Room = {
      code,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      status: 'WAITING',
      mode,
      maxPlayers,
      players: { P1: player },
      state: null,
      version: 0,
      actionLockUntil: 0,
      rematchVotes: new Set(),
      stickerTimes: {},
      fxSeq: 0,
      turnDeadline: null,
      turnDurationMs: TURN_MS,
    };
    this.rooms.set(code, room);
    return { room, player };
  }

  join(
    codeInput: string,
    name: string,
    avatar?: AvatarConfig,
    userId?: string,
  ): { room: Room; player: RoomPlayer } {
    const code = normalizeRoomCode(codeInput);
    const room = this.rooms.get(code);
    if (!room) throw new RoomError('ROOM_NOT_FOUND', 'La sala no existe o ha caducado.');
    if (room.status !== 'WAITING') {
      throw new RoomError('ROOM_FULL', 'La sala ya está completa o en partida.');
    }

    const seat = SEAT_ORDER.find((playerId) => !room.players[playerId]);
    if (!seat || Object.keys(room.players).length >= room.maxPlayers) {
      throw new RoomError('ROOM_FULL', 'La sala ya está completa.');
    }

    const player: RoomPlayer = {
      id: seat,
      token: randomUUID(),
      name: normalizeName(name),
      avatar: normalizeAvatar(avatar),
      userId,
      socketId: null,
      connected: false,
    };
    room.players[seat] = player;
    room.lastActivity = Date.now();

    if (room.mode === 'duel') {
      this.startGame(room);
    }
    return { room, player };
  }

  reconnect(codeInput: string, token: string): { room: Room; player: RoomPlayer } {
    const code = normalizeRoomCode(codeInput);
    const room = this.rooms.get(code);
    if (!room) throw new RoomError('ROOM_NOT_FOUND', 'La sala no existe o ha caducado.');

    for (const playerId of SEAT_ORDER) {
      const player = room.players[playerId];
      if (player && player.token === token) {
        room.lastActivity = Date.now();
        return { room, player };
      }
    }
    throw new RoomError('INVALID_TOKEN', 'La sesión de esta sala no es válida.');
  }

  get(codeInput: string): Room | undefined {
    return this.rooms.get(normalizeRoomCode(codeInput));
  }

  /** Salas que ocupan aforo: en espera o con partida en curso. */
  activeCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      if (room.status !== 'FINISHED') count += 1;
    }
    return count;
  }

  /** Instantánea de todas las salas, incluidas las terminadas, para administración. */
  list(): Room[] {
    return [...this.rooms.values()];
  }

  attach(room: Room, player: RoomPlayer, socketId: string): void {
    player.socketId = socketId;
    player.connected = true;
    room.lastActivity = Date.now();
  }

  disconnect(socketId: string): Room | null {
    for (const room of this.rooms.values()) {
      for (const playerId of SEAT_ORDER) {
        const player = room.players[playerId];
        if (player?.socketId === socketId) {
          player.socketId = null;
          player.connected = false;
          room.lastActivity = Date.now();
          return room;
        }
      }
    }
    return null;
  }

  leave(codeInput: string): Room | null {
    const code = normalizeRoomCode(codeInput);
    const room = this.rooms.get(code);
    if (!room) return null;
    this.rooms.delete(code);
    return room;
  }

  cleanup(now = Date.now()): string[] {
    const removed: string[] = [];
    for (const [code, room] of this.rooms) {
      const anyConnected = Object.values(room.players).some(
        (player) => player?.connected === true,
      );
      if (!anyConnected && now - room.lastActivity > this.ttlMs) {
        this.rooms.delete(code);
        removed.push(code);
      }
    }
    return removed;
  }

  toRoomView(room: Room): RoomView {
    const players = SEAT_ORDER.map((playerId) => {
      const player = room.players[playerId];
      if (!player) return null;
      return {
        id: player.id,
        name: player.name,
        connected: player.connected,
        ready: room.state?.players[playerId]?.ready ?? false,
      };
    }).filter((player): player is NonNullable<typeof player> => player !== null);

    const minPlayers = room.mode === 'royale' ? 3 : 2;
    const canStart =
      room.status === 'WAITING' &&
      players.length >= minPlayers &&
      players.length <= room.maxPlayers &&
      players.every((player) => player.connected);

    return {
      code: room.code,
      status: room.status,
      mode: room.mode,
      maxPlayers: room.maxPlayers,
      hostId: 'P1',
      players,
      rematchVotes: [...room.rematchVotes],
      canStart,
      debugTools: this.debugTools,
    };
  }

  startGame(room: Room): void {
    const seated = SEAT_ORDER.map((playerId) => room.players[playerId]).filter(
      (player): player is RoomPlayer => Boolean(player),
    );
    const minPlayers = room.mode === 'royale' ? 3 : 2;
    if (seated.length < minPlayers) {
      throw new RoomError(
        'ROOM_NOT_READY',
        room.mode === 'royale'
          ? 'La sala necesita al menos tres jugadores.'
          : 'Faltan jugadores.',
      );
    }

    room.state = createGame({
      players: seated.map((player) => ({ id: player.id, name: player.name })),
      seed: randomInt(0, 0xffffffff),
    });
    room.status = 'IN_PROGRESS';
    room.version += 1;
    room.actionLockUntil = 0;
    room.rematchVotes.clear();
    room.stickerTimes = {};
    room.fxSeq = 0;
    room.turnDeadline = null;
    room.turnDurationMs = TURN_MS;
    room.lastActivity = Date.now();
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      let suffix = '';
      for (let index = 0; index < 3; index += 1) {
        suffix += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
      }
      const code = `${CODE_PREFIX}${suffix}`;
      if (!this.rooms.has(code)) return code;
    }
    throw new RoomError('ROOM_CODE_EXHAUSTED', 'No se pudo generar un código de sala.');
  }
}

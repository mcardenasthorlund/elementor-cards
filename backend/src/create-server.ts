import { existsSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { DefaultEventsMap, Socket } from 'socket.io';
import { z } from 'zod';
import {
  getAttackPrompt,
  isStickerId,
  toGameView,
  turnDurationForState,
  type ClientToServerEvents,
  type GameAction,
  type GameUpdate,
  type PlayerId,
  type PlayerIntent,
  type RoomAck,
  type RoomMode,
  type ServerStatus,
  type ServerToClientEvents,
  type SocketError,
  type StickerId,
} from '../../shared/src/index';
import { AdminAuth } from './admin-auth';
import { MatchController, MatchError } from './match-controller';
import {
  AccountError,
  AccountStore,
  type AccountUser,
  type AdminUserSummary,
} from './account-store';
import { SettingsStore, type ServerSettings } from './settings-store';
import { RoomError, RoomManager, type Room, type RoomPlayer } from './room-manager';
import { TurnClock } from './turn-clock';

interface SocketData {
  roomCode?: string;
  playerId?: PlayerId;
  user?: AccountUser;
}

type ElementalSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

export interface ElementalServerOptions {
  publicDir?: string | null;
  startCleanup?: boolean;
  ttlMs?: number;
  /** Activas por defecto; se apagan con DEBUG_TOOLS=false. */
  debugTools?: boolean;
  /** Sobrescribe la duración de la cinemática de inicio (tests). */
  battleIntroMs?: number;
  /** Directorio de datos de cuentas y progreso (tests). */
  dataDir?: string;
  /** Credenciales del panel de administración (tests). */
  adminUsername?: string;
  adminPassword?: string;
  /** Ajustes iniciales si aún no existe settings.json (tests). */
  maxRooms?: number;
  maintenance?: boolean;
}

export interface ElementalServer {
  app: express.Express;
  httpServer: HttpServer;
  io: Server<ClientToServerEvents, ServerToClientEvents, DefaultEventsMap, SocketData>;
  rooms: RoomManager;
  controller: MatchController;
  accounts: AccountStore;
  settings: SettingsStore;
  adminAuth: AdminAuth;
  close: () => Promise<void>;
}

const nameSchema = z.string().trim().min(1).max(24);
const authSchema = z.object({
  username: z.string().max(64),
  password: z.string().max(128),
  avatar: z.unknown().optional(),
});
const progressSchema = z.object({
  completed: z.array(z.string()).max(32).optional(),
  current: z.string().max(32).optional(),
});
const codeSchema = z.string().trim().min(3).max(16);
const createSchema = z.object({
  name: nameSchema,
  mode: z.enum(['duel', 'royale']).optional(),
  maxPlayers: z.number().int().min(2).max(4).optional(),
});
const joinSchema = z.object({ code: codeSchema, name: nameSchema });
const reconnectSchema = z.object({ code: codeSchema, token: z.string().min(8) });
const stickerSchema = z.object({
  stickerId: z.string().refine(isStickerId, 'Sticker no válido.'),
});

/** Un sticker cada 1,2 s y como mucho 6 en una ventana de 12 s. */
const STICKER_MIN_INTERVAL_MS = 1_200;
const STICKER_WINDOW_MS = 12_000;
const STICKER_MAX_PER_WINDOW = 6;
const SESSION_COOKIE = 'elemental_session';
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const ADMIN_COOKIE = 'elemental_admin';
const ADMIN_MAX_AGE_SECONDS = 12 * 60 * 60;
const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(256),
});
const adminCreateUserSchema = z.object({
  username: z.string().max(64),
  password: z.string().max(128),
  avatar: z.unknown().optional(),
});
const adminUpdateUserSchema = z
  .object({
    password: z.string().max(128).optional(),
    disabled: z.boolean().optional(),
  })
  .refine((value) => value.password !== undefined || value.disabled !== undefined, {
    message: 'Indica una contraseña o el estado de la cuenta.',
  });
const adminSettingsSchema = z
  .object({
    maxRooms: z.number().int().min(1).max(1000).optional(),
    maintenance: z.boolean().optional(),
  })
  .refine((value) => value.maxRooms !== undefined || value.maintenance !== undefined, {
    message: 'Indica el límite de salas o el modo mantenimiento.',
  });

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

function readBearerToken(request: express.Request): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim() || undefined;
}

function readAuthToken(request: express.Request): string | undefined {
  return readBearerToken(request) ?? readCookie(request.headers.cookie, SESSION_COOKIE);
}

function setSessionCookie(
  request: express.Request,
  response: express.Response,
  token: string,
  maxAgeSeconds: number,
  cookieName = SESSION_COOKIE,
  sameSite: 'Lax' | 'Strict' = 'Lax',
): void {
  const secure =
    request.secure || request.headers['x-forwarded-proto'] === 'https';
  response.setHeader(
    'Set-Cookie',
    `${cookieName}=${encodeURIComponent(token)}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}`,
  );
}

const abilityTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('self') }),
  z.object({ kind: z.literal('card'), instanceId: z.string().min(1) }),
]);

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('prepare'), instanceIds: z.array(z.string().min(1)).max(3) }),
  z.object({
    type: z.literal('swap'),
    instanceIds: z.array(z.string().min(1)).min(1).max(3),
  }),
  z.object({
    type: z.literal('attack'),
    attackerInstanceId: z.string().min(1),
    targetInstanceId: z.string().min(1),
    secondTargetInstanceId: z.string().min(1).optional(),
    mode: z.enum(['collapse']).optional(),
  }),
  z.object({
    type: z.literal('fusion'),
    instanceIds: z.tuple([z.string().min(1), z.string().min(1)]),
  }),
  z.object({ type: z.literal('respond'), accept: z.boolean() }),
  z.object({ type: z.literal('roll') }),
  z.object({
    type: z.literal('activateAbility'),
    instanceId: z.string().min(1),
    target: abilityTargetSchema,
  }),
  z.object({
    type: z.literal('debug'),
    operation: z.enum([
      'setLife',
      'killCard',
      'forceSpecial',
      'swapWithElement',
      'twoOfElement',
      'lose',
    ]),
    playerId: z.enum(['P1', 'P2', 'P3', 'P4']).optional(),
    instanceId: z.string().min(1).optional(),
    element: z
      .enum([
        'agua',
        'fuego',
        'luz',
        'oscuridad',
        'hielo',
        'viento',
        'tierra',
        'gravedad',
        'rayo',
      ])
      .optional(),
  }),
  z.object({ type: z.literal('rematch') }),
]);

const intentSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('idle') }),
  z.object({
    type: z.literal('attack'),
    attackerId: z.string().min(1),
    targetId: z.string().min(1).nullable(),
    secondaryTargetId: z.string().min(1).nullable().optional(),
  }),
  z.object({
    type: z.literal('swap'),
    instanceIds: z.array(z.string().min(1)).min(1).max(3),
  }),
]);

function socketError(code: string, message: string): SocketError {
  return { code, message };
}

function toSocketError(error: unknown): SocketError {
  if (error instanceof MatchError || error instanceof RoomError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof Error) {
    return { code: 'INVALID_ACTION', message: error.message };
  }
  return { code: 'SERVER_ERROR', message: 'Error inesperado del servidor.' };
}

function gameUpdate(
  room: Room,
  playerId: PlayerId,
  events: GameUpdate['events'] = [],
  fx: GameUpdate['fx'] = null,
): GameUpdate | null {
  if (!room.state) return null;
  return {
    version: room.version,
    view: toGameView(
      room.state,
      playerId,
      Object.fromEntries(
        Object.values(room.players)
          .filter((player): player is RoomPlayer => Boolean(player))
          .map((player) => [player.id, player.avatar]),
      ),
    ),
    events,
    prompt: getAttackPrompt(room.state),
    fx,
    turnDeadline: room.turnDeadline,
    turnDurationMs: room.turnDurationMs,
  };
}

function allowedOrigins(): string[] {
  return (process.env['FRONTEND_ORIGIN'] ?? 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function createElementalServer(options: ElementalServerOptions = {}): ElementalServer {
  const app = express();

  // Sin cache HTTP: cada carga debe pedir la version desplegada al servidor.
  // El service worker tampoco guarda respuestas en Cache Storage.
  app.use((_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.setHeader('Pragma', 'no-cache');
    response.setHeader('Expires', '0');
    next();
  });

  const origins = allowedOrigins();
  app.use(cors({ origin: origins, credentials: true }));
  app.use(express.json({ limit: '32kb' }));

  const accounts = new AccountStore(options.dataDir);
  const settings = new SettingsStore(accounts.dataDir, {
    maxRooms: options.maxRooms,
    maintenance: options.maintenance,
  });
  const adminAuth = new AdminAuth({
    username: options.adminUsername,
    password: options.adminPassword,
  });
  const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

  const sendAccountError = (response: express.Response, error: unknown): void => {
    if (error instanceof AccountError) {
      response.status(error.status).json({ error: error.message, code: error.code });
      return;
    }
    response.status(500).json({ error: 'Error interno de la cuenta.' });
  };

  app.post('/api/auth/register', async (request, response) => {
    const parsed = authSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Datos de cuenta no válidos.' });
      return;
    }
    try {
      const { user, token } = await accounts.register(
        parsed.data.username,
        parsed.data.password,
        parsed.data.avatar,
      );
      setSessionCookie(request, response, token, SESSION_MAX_AGE_SECONDS);
      response.status(201).json({ user, token });
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.post('/api/auth/login', async (request, response) => {
    const parsed = authSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Datos de cuenta no válidos.' });
      return;
    }
    try {
      const { user, token } = await accounts.login(parsed.data.username, parsed.data.password);
      setSessionCookie(request, response, token, SESSION_MAX_AGE_SECONDS);
      response.json({ user, token });
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.post('/api/auth/logout', async (request, response) => {
    const token = readAuthToken(request);
    await accounts.logout(token).catch(() => undefined);
    setSessionCookie(request, response, '', 0);
    response.status(204).end();
  });

  app.get('/api/auth/me', async (request, response) => {
    const token = readAuthToken(request);
    const user = await accounts.userForToken(token);
    if (!user) {
      response.status(401).json({ error: 'No autenticado.' });
      return;
    }
    response.json({ user });
  });

  app.put('/api/auth/avatar', async (request, response) => {
    const token = readAuthToken(request);
    const user = await accounts.userForToken(token);
    if (!user) {
      response.status(401).json({ error: 'No autenticado.' });
      return;
    }
    try {
      const updated = await accounts.updateAvatar(user.id, request.body);
      response.json({ user: updated });
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.get('/api/story/progress', async (request, response) => {
    const token = readAuthToken(request);
    const user = await accounts.userForToken(token);
    if (!user) {
      response.status(401).json({ error: 'No autenticado.' });
      return;
    }
    response.json(await accounts.getProgress(user.id));
  });

  app.put('/api/story/progress', async (request, response) => {
    const token = readAuthToken(request);
    const user = await accounts.userForToken(token);
    if (!user) {
      response.status(401).json({ error: 'No autenticado.' });
      return;
    }
    const parsed = progressSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Progreso no válido.' });
      return;
    }
    response.json(await accounts.saveProgress(user.id, parsed.data));
  });

  app.get('/api/health', (_request, response) => {
    response.json({ ok: true, service: 'elemental-cards', uptime: process.uptime() });
  });

  const publicDir =
    options.publicDir === null
      ? null
      : (options.publicDir ??
        path.resolve(import.meta.dirname, '../../frontend/dist/frontend/browser'));

  if (publicDir && existsSync(publicDir)) {
    app.use(express.static(publicDir, { cacheControl: false, etag: false, lastModified: false }));
    app.use((request, response, next) => {
      if (
        request.method !== 'GET' ||
        request.path.startsWith('/api') ||
        request.path.startsWith('/socket.io')
      ) {
        next();
        return;
      }
      response.sendFile(path.join(publicDir, 'index.html'), { cacheControl: false });
    });
  }

  const httpServer = createHttpServer(app);
  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    DefaultEventsMap,
    SocketData
  >(httpServer, {
    cors: { origin: origins, credentials: true },
  });

  const debugTools = options.debugTools ?? process.env['DEBUG_TOOLS'] !== 'false';
  const rooms = new RoomManager({ ttlMs: options.ttlMs, debugTools });
  const controller = new MatchController(rooms, options.battleIntroMs);

  const publicStatus = (): ServerStatus => {
    const current = settings.get();
    const activeRooms = rooms.activeCount();
    return {
      maintenance: current.maintenance,
      maxRooms: current.maxRooms,
      activeRooms,
      canCreateRoom: !current.maintenance && activeRooms < current.maxRooms,
    };
  };

  let lastServerStatus = '';
  const broadcastServerStatus = (): void => {
    const status = publicStatus();
    const serialized = JSON.stringify(status);
    if (serialized === lastServerStatus) return;
    lastServerStatus = serialized;
    io.emit('server:status', status);
  };

  const adminRoomSummary = (room: Room) => ({
    code: room.code,
    mode: room.mode,
    status: room.status,
    maxPlayers: room.maxPlayers,
    createdAt: room.createdAt,
    lastActivity: room.lastActivity,
    players: (['P1', 'P2', 'P3', 'P4'] as const).flatMap((id) => {
      const player = room.players[id];
      if (!player) return [];
      return [
        {
          id: player.id,
          name: player.name,
          connected: player.connected,
          ready: room.state?.players[id]?.ready ?? false,
          userId: player.userId ?? null,
        },
      ];
    }),
    game: room.state
      ? {
          phase: room.state.phase,
          turnNumber: room.state.turnNumber,
          activePlayer: room.state.activePlayer,
          winner: room.state.winner,
        }
      : null,
  });

  const requireAdmin: express.RequestHandler = (request, response, next) => {
    if (!adminAuth.enabled) {
      response.status(503).json({
        error: 'El panel de administración no está configurado.',
        code: 'ADMIN_DISABLED',
      });
      return;
    }
    const username = adminAuth.verify(readCookie(request.headers.cookie, ADMIN_COOKIE));
    if (!username) {
      response.status(401).json({ error: 'No autenticado.', code: 'ADMIN_UNAUTHORIZED' });
      return;
    }
    next();
  };

  app.get('/api/server/status', (_request, response) => {
    response.json(publicStatus());
  });

  app.post('/api/admin/login', (request, response) => {
    if (!adminAuth.enabled) {
      response.status(503).json({
        error: 'El panel de administración no está configurado.',
        code: 'ADMIN_DISABLED',
      });
      return;
    }
    const parsed = adminLoginSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Credenciales no válidas.' });
      return;
    }
    const attemptKey = request.ip ?? 'unknown';
    const now = Date.now();
    const attempts = adminLoginAttempts.get(attemptKey);
    if (attempts && attempts.resetAt > now && attempts.count >= 5) {
      response.status(429).json({
        error: 'Demasiados intentos. Espera un minuto antes de volver a intentarlo.',
      });
      return;
    }
    const token = adminAuth.login(parsed.data.username, parsed.data.password);
    if (!token) {
      adminLoginAttempts.set(attemptKey, {
        count: attempts && attempts.resetAt > now ? attempts.count + 1 : 1,
        resetAt: attempts && attempts.resetAt > now ? attempts.resetAt : now + 60_000,
      });
      response.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }
    adminLoginAttempts.delete(attemptKey);
    setSessionCookie(request, response, token, ADMIN_MAX_AGE_SECONDS, ADMIN_COOKIE, 'Strict');
    response.json({ ok: true, username: adminAuth.username });
  });

  app.post('/api/admin/logout', (request, response) => {
    adminAuth.logout(readCookie(request.headers.cookie, ADMIN_COOKIE));
    setSessionCookie(request, response, '', 0, ADMIN_COOKIE, 'Strict');
    response.status(204).end();
  });

  app.get('/api/admin/session', (request, response) => {
    if (!adminAuth.enabled) {
      response.status(503).json({
        error: 'El panel de administración no está configurado.',
        code: 'ADMIN_DISABLED',
      });
      return;
    }
    const username = adminAuth.verify(readCookie(request.headers.cookie, ADMIN_COOKIE));
    if (!username) {
      response.status(401).json({ error: 'No autenticado.', code: 'ADMIN_UNAUTHORIZED' });
      return;
    }
    response.json({ authenticated: true, username });
  });

  app.get('/api/admin/status', requireAdmin, async (_request, response) => {
    try {
      const users = await accounts.accountStats();
      const roomList = rooms.list().map(adminRoomSummary);
      response.json({
        server: {
          uptime: process.uptime(),
          now: Date.now(),
          version: process.env['npm_package_version'] ?? '0.4.0-beta',
        },
        settings: settings.get(),
        publicStatus: publicStatus(),
        users,
        rooms: {
          active: rooms.activeCount(),
          total: roomList.length,
          list: roomList,
        },
      });
    } catch {
      response.status(500).json({ error: 'No se pudo cargar el estado del servidor.' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (_request, response) => {
    try {
      const users: AdminUserSummary[] = await accounts.listUsers();
      response.json({ users });
    } catch {
      response.status(500).json({ error: 'No se pudieron cargar los usuarios.' });
    }
  });

  app.post('/api/admin/users', requireAdmin, async (request, response) => {
    const parsed = adminCreateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Datos de cuenta no válidos.' });
      return;
    }
    try {
      const user = await accounts.adminCreate(
        parsed.data.username,
        parsed.data.password,
        parsed.data.avatar,
      );
      response.status(201).json({ user });
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (request, response) => {
    const parsed = adminUpdateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Datos de usuario no válidos.' });
      return;
    }
    try {
      const user = await accounts.adminUpdate(String(request.params['id'] ?? ''), parsed.data);
      response.json({ user });
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.delete('/api/admin/users/:id', requireAdmin, async (request, response) => {
    try {
      await accounts.adminDelete(String(request.params['id'] ?? ''));
      response.status(204).end();
    } catch (error) {
      sendAccountError(response, error);
    }
  });

  app.patch('/api/admin/settings', requireAdmin, async (request, response) => {
    const parsed = adminSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: 'Ajustes no válidos.' });
      return;
    }
    try {
      const updated: ServerSettings = await settings.update(parsed.data);
      broadcastServerStatus();
      response.json({ settings: updated, publicStatus: publicStatus() });
    } catch {
      response.status(500).json({ error: 'No se pudieron guardar los ajustes.' });
    }
  });

  const broadcastRoom = (room: Room): void => {
    io.to(room.code).emit('room:update', rooms.toRoomView(room));
  };

  const broadcastGame = (
    room: Room,
    events: GameUpdate['events'] = [],
    fx: GameUpdate['fx'] = null,
  ): void => {
    const playerIds =
      room.state?.playerOrder ?? (Object.keys(room.players) as PlayerId[]);
    for (const playerId of playerIds) {
      const player = room.players[playerId];
      if (!player?.socketId) continue;
      const update = gameUpdate(room, player.id, events, fx);
      if (update) io.to(player.socketId).emit('game:update', update);
    }
  };

  const clocks = new Map<string, TurnClock>();

  function getClock(room: Room): TurnClock {
    let clock = clocks.get(room.code);
    if (!clock) {
      clock = new TurnClock(room, () => handleTurnTimeout(room));
      clocks.set(room.code, clock);
    }
    return clock;
  }

  function syncClock(room: Room): void {
    const state = room.state;
    getClock(room).sync(state, state ? turnDurationForState(state) : 0);
  }

  function handleTurnTimeout(room: Room): void {
    if (rooms.get(room.code) !== room) {
      clocks.get(room.code)?.stop();
      clocks.delete(room.code);
      return;
    }

    const result = controller.handleTimeout(room);
    if (result) {
      const timeout = result.events.find((event) => event.type === 'timeout');
      if (timeout) {
        io.to(room.code).emit('game:intent', {
          playerId: timeout.playerId,
          intent: { type: 'idle' },
        });
      }
      syncClock(room);
      broadcastRoom(room);
      broadcastGame(room, result.events, result.fx);
      return;
    }

    // Si venció durante una animación, reintentamos al terminar el bloqueo.
    if (Date.now() < room.actionLockUntil) {
      const delay = room.actionLockUntil - Date.now() + 50;
      const retry = setTimeout(() => {
        if (rooms.get(room.code) === room) handleTurnTimeout(room);
      }, delay);
      retry.unref?.();
      return;
    }

    syncClock(room);
  }

  const attach = (
    socket: ElementalSocket,
    room: Room,
    player: RoomPlayer | undefined,
  ): void => {
    if (!player) return;
    if (player.socketId && player.socketId !== socket.id) {
      io.sockets.sockets.get(player.socketId)?.disconnect(true);
    }
    rooms.attach(room, player, socket.id);
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.playerId = player.id;
  };

  io.use((socket, next) => {
    const authToken = socket.handshake.auth?.['token'];
    const handshakeToken = typeof authToken === 'string' ? authToken : undefined;
    const token =
      handshakeToken || readCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
    void accounts
      .userForToken(token)
      .then((user) => {
        if (user) socket.data.user = user;
        next();
      })
      .catch(() => next());
  });

  io.on('connection', (socket) => {
    socket.emit('server:status', publicStatus());

    socket.on('room:create', (payload, ack) => {
      const parsed = createSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Nombre no válido.') });
        return;
      }
      const currentSettings = settings.get();
      if (currentSettings.maintenance) {
        ack?.({
          ok: false,
          error: socketError(
            'MAINTENANCE_MODE',
            'El servidor está en mantenimiento. No se pueden crear partidas online.',
          ),
        });
        return;
      }
      if (rooms.activeCount() >= currentSettings.maxRooms) {
        ack?.({
          ok: false,
          error: socketError(
            'ROOM_LIMIT_REACHED',
            'Todas las salas están ocupadas. Inténtalo de nuevo más tarde.',
          ),
        });
        return;
      }
      try {
        const { room, player } = rooms.create(socket.data.user?.username ?? parsed.data.name, {
          mode: parsed.data.mode as RoomMode | undefined,
          maxPlayers: parsed.data.maxPlayers,
          avatar: socket.data.user?.avatar,
          userId: socket.data.user?.id,
        });
        attach(socket, room, player);
        const response: RoomAck = {
          ok: true,
          code: room.code,
          playerToken: player.token,
          playerId: player.id,
          room: rooms.toRoomView(room),
          game: null,
        };
        ack?.(response);
        broadcastRoom(room);
        broadcastServerStatus();
      } catch (error) {
        ack?.({ ok: false, error: toSocketError(error) });
      }
    });

    socket.on('room:join', (payload, ack) => {
      const parsed = joinSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Código o nombre no válido.') });
        return;
      }
      if (settings.get().maintenance) {
        ack?.({
          ok: false,
          error: socketError(
            'MAINTENANCE_MODE',
            'El servidor está en mantenimiento. No se pueden iniciar partidas online.',
          ),
        });
        return;
      }
      try {
        const { room, player } = rooms.join(
          parsed.data.code,
          socket.data.user?.username ?? parsed.data.name,
          socket.data.user?.avatar,
          socket.data.user?.id,
        );
        attach(socket, room, player);
        syncClock(room);
        const response: RoomAck = {
          ok: true,
          code: room.code,
          playerToken: player.token,
          playerId: player.id,
          room: rooms.toRoomView(room),
          game: gameUpdate(room, player.id),
        };
        ack?.(response);
        broadcastRoom(room);
        broadcastGame(room);
        broadcastServerStatus();
      } catch (error) {
        ack?.({ ok: false, error: toSocketError(error) });
      }
    });

    socket.on('room:start', (ack) => {
      const code = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!code || !playerId) {
        ack?.({
          ok: false,
          error: socketError('NOT_IN_ROOM', 'No estás en una sala.'),
        });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: socketError('ROOM_NOT_FOUND', 'La sala ya no existe.') });
        return;
      }
      if (playerId !== 'P1') {
        ack?.({
          ok: false,
          error: socketError('NOT_HOST', 'Solo el host puede iniciar la partida.'),
        });
        return;
      }
      if (room.status !== 'WAITING') {
        ack?.({
          ok: false,
          error: socketError('ROOM_NOT_ACTIVE', 'La partida ya ha comenzado.'),
        });
        return;
      }
      if (settings.get().maintenance) {
        ack?.({
          ok: false,
          error: socketError(
            'MAINTENANCE_MODE',
            'El servidor está en mantenimiento. No se pueden iniciar partidas online.',
          ),
        });
        return;
      }
      if (!rooms.toRoomView(room).canStart) {
        ack?.({
          ok: false,
          error: socketError(
            'ROOM_NOT_READY',
            room.mode === 'royale'
              ? 'La sala necesita tres jugadores conectados.'
              : 'Faltan jugadores para empezar.',
          ),
        });
        return;
      }
      try {
        rooms.startGame(room);
        clocks.get(room.code)?.stop();
        clocks.delete(room.code);
        syncClock(room);
        ack?.({ ok: true });
        broadcastRoom(room);
        broadcastGame(room);
      } catch (error) {
        ack?.({ ok: false, error: toSocketError(error) });
      }
    });

    socket.on('room:reconnect', (payload, ack) => {
      const parsed = reconnectSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Sesión no válida.') });
        return;
      }
      try {
        const { room, player } = rooms.reconnect(parsed.data.code, parsed.data.token);
        attach(socket, room, player);
        syncClock(room);
        const response: RoomAck = {
          ok: true,
          code: room.code,
          playerToken: player.token,
          playerId: player.id,
          room: rooms.toRoomView(room),
          game: gameUpdate(room, player.id),
        };
        ack?.(response);
        broadcastRoom(room);
        if (room.state) {
          const update = gameUpdate(room, player.id);
          if (update) socket.emit('game:update', update);
        }
      } catch (error) {
        ack?.({ ok: false, error: toSocketError(error) });
      }
    });

    socket.on('room:leave', () => {
      const code = socket.data.roomCode;
      if (!code) return;
      const room = rooms.get(code);
      if (room) {
        io.to(room.code).emit('room:closed', 'La sala se ha cerrado.');
        io.socketsLeave(room.code);
      }
      clocks.get(code)?.stop();
      clocks.delete(code);
      rooms.leave(code);
      socket.data.roomCode = undefined;
      socket.data.playerId = undefined;
      broadcastServerStatus();
    });

    socket.on('game:intent', (payload, ack) => {
      const code = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!code || !playerId) {
        ack?.({ ok: false, error: socketError('NOT_IN_ROOM', 'No estás en una sala.') });
        return;
      }
      const room = rooms.get(code);
      if (!room || room.status !== 'IN_PROGRESS' || !room.state) {
        ack?.({ ok: false, error: socketError('ROOM_NOT_ACTIVE', 'La partida no está en curso.') });
        return;
      }
      const parsed = intentSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Intención no válida.') });
        return;
      }
      const intent = parsed.data as PlayerIntent;
      const state = room.state;
      if (state.phase !== 'PLAY' || state.pendingAttack || state.activePlayer !== playerId) {
        ack?.({ ok: false, error: socketError('NOT_YOUR_TURN', 'No es tu turno.') });
        return;
      }

      const ownField = state.players[playerId]!.field;
      const ownIds = new Set(ownField.map((card) => card.instanceId));
      if (intent.type === 'attack') {
        const attacker = ownField.find(
          (card) =>
            card.instanceId === intent.attackerId &&
            card.currentHp > 0 &&
            !card.actedThisTurn &&
            state.turnNumber >= card.exhaustedUntilTurn,
        );
        if (!attacker) {
          ack?.({ ok: false, error: socketError('INVALID_ACTION', 'El atacante no es válido.') });
          return;
        }
        const targetIds = [intent.targetId, intent.secondaryTargetId].filter(
          (id): id is string => Boolean(id),
        );
        if (targetIds.length > 0) {
          const rivalFields = state.playerOrder
            .filter(
              (id) => id !== playerId && !state.players[id]?.eliminated,
            )
            .flatMap((id) => state.players[id]!.field);
          const valid = targetIds.every((id) =>
            rivalFields.some(
              (card) => card.instanceId === id && card.currentHp > 0,
            ),
          );
          if (!valid) {
            ack?.({ ok: false, error: socketError('INVALID_ACTION', 'El objetivo no es válido.') });
            return;
          }
        }
        if (
          intent.secondaryTargetId &&
          intent.secondaryTargetId === intent.targetId
        ) {
          ack?.({ ok: false, error: socketError('INVALID_ACTION', 'Los objetivos deben ser distintos.') });
          return;
        }
      }
      if (intent.type === 'swap' && !intent.instanceIds.every((id) => ownIds.has(id))) {
        ack?.({ ok: false, error: socketError('INVALID_ACTION', 'Las cartas no son tuyas.') });
        return;
      }

      // Es efímero: solo lo ve el rival, nunca se guarda en GameState.
      socket.to(room.code).emit('game:intent', { playerId, intent });
      ack?.({ ok: true });
    });

    socket.on('sticker:send', (payload, ack) => {
      const code = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!code || !playerId) {
        ack?.({ ok: false, error: socketError('NOT_IN_ROOM', 'No estás en una sala.') });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: socketError('ROOM_NOT_FOUND', 'La sala ya no existe.') });
        return;
      }
      if (
        !room.state ||
        (room.status !== 'IN_PROGRESS' && room.status !== 'FINISHED')
      ) {
        ack?.({
          ok: false,
          error: socketError(
            'ROOM_NOT_ACTIVE',
            'Los stickers solo están disponibles durante la partida.',
          ),
        });
        return;
      }

      const parsed = stickerSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Sticker no válido.') });
        return;
      }

      const now = Date.now();
      const previous = room.stickerTimes[playerId] ?? [];
      const recent = previous.filter((time) => now - time < STICKER_WINDOW_MS);
      const tooSoon =
        recent.length > 0 && now - recent[recent.length - 1]! < STICKER_MIN_INTERVAL_MS;
      if (tooSoon || recent.length >= STICKER_MAX_PER_WINDOW) {
        ack?.({
          ok: false,
          error: socketError(
            'STICKER_RATE_LIMIT',
            'Espera un momento antes de enviar otro sticker.',
          ),
        });
        return;
      }

      recent.push(now);
      room.stickerTimes[playerId] = recent;
      room.lastActivity = now;

      // Efímero y solo para el rival: el emisor lo pinta de forma optimista.
      socket.to(room.code).emit('sticker:received', {
        stickerId: parsed.data.stickerId as StickerId,
        from: playerId,
        at: now,
      });
      ack?.({ ok: true });
    });

    socket.on('game:action', (action, ack) => {
      const code = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!code || !playerId) {
        ack?.({ ok: false, error: socketError('NOT_IN_ROOM', 'No estás en una sala.') });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        ack?.({ ok: false, error: socketError('ROOM_NOT_FOUND', 'La sala ya no existe.') });
        return;
      }
      const parsed = actionSchema.safeParse(action);
      if (!parsed.success) {
        ack?.({ ok: false, error: socketError('INVALID_PAYLOAD', 'Acción no válida.') });
        return;
      }
      if (parsed.data.type === 'debug' && !debugTools) {
        ack?.({
          ok: false,
          error: socketError('DEBUG_DISABLED', 'Las herramientas de superadmin están desactivadas.'),
        });
        return;
      }
      if (parsed.data.type === 'rematch' && settings.get().maintenance) {
        ack?.({
          ok: false,
          error: socketError(
            'MAINTENANCE_MODE',
            'El servidor está en mantenimiento. No se pueden iniciar nuevas partidas.',
          ),
        });
        return;
      }

      try {
        const result = controller.handle(room, playerId, parsed.data as GameAction);
        syncClock(room);
        if (result.rematchStarted) {
          broadcastRoom(room);
          broadcastGame(room);
        } else if (result.rematchVote) {
          broadcastRoom(room);
        } else {
          broadcastRoom(room);
          broadcastGame(room, result.events, result.fx);
        }
        io.to(room.code).emit('game:intent', { playerId, intent: { type: 'idle' } });
        broadcastServerStatus();
        ack?.({ ok: true });
      } catch (error) {
        ack?.({ ok: false, error: toSocketError(error) });
      }
    });

    socket.on('disconnect', () => {
      const room = rooms.disconnect(socket.id);
      if (room) {
        const playerId = socket.data.playerId;
        if (playerId) {
          io.to(room.code).emit('game:intent', { playerId, intent: { type: 'idle' } });
        }
        broadcastRoom(room);
      }
    });
  });

  const cleanupInterval =
    options.startCleanup === false
      ? null
      : setInterval(() => {
          const removed = rooms.cleanup();
          for (const code of removed) {
            clocks.get(code)?.stop();
            clocks.delete(code);
          }
          if (removed.length > 0) broadcastServerStatus();
        }, 60_000);
  cleanupInterval?.unref?.();

  const close = async (): Promise<void> => {
    if (cleanupInterval) clearInterval(cleanupInterval);
    for (const clock of clocks.values()) clock.stop();
    clocks.clear();
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  };

  return {
    app,
    httpServer,
    io,
    rooms,
    controller,
    accounts,
    settings,
    adminAuth,
    close,
  };
}

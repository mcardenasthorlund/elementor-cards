import { computed, inject, Injectable, signal } from '@angular/core';
import { io, type Socket } from 'socket.io-client';
import type {
  AttackPrompt,
  ClientToServerEvents,
  Element,
  GameAction,
  GameActionAck,
  GameEvent,
  GameUpdate,
  IntentUpdate,
  ArenaModifierId,
  PlayerId,
  PlayerIntent,
  RoomAck,
  RoomMode,
  RoomView,
  ServerStatus,
  ServerToClientEvents,
  StickerId,
  StickerReceived,
} from '@shared/index';
import type { BattleFx } from '@shared/engine/battle-fx';
import type { GameView } from '@shared/online/view';
import { TURN_MS } from '@shared/index';
import { PLAYER_DEFEAT_MS, PLAYER_VICTORY_MS } from '@shared/index';
import { diceSettleMs } from '../shared/components/dice-timing';
import { getAuthToken } from './auth-token';
import { playGameEvents } from './audio-events';
import { AudioService } from './audio.service';
import { I18nService } from './i18n/i18n.service';
import type { DiceState } from './local-game.service';
import {
  buildCurseFx,
  CURSE_FX_MS,
  CURSE_FX_REDUCED_MS,
  type CurseFxData,
} from './curse-fx';
import { deathDuration, deathHitDelay } from './death-timing';
import {
  FUSION_ANIMATION_MS,
  fusionFxFromEvent,
  type FusionFxData,
} from './fusion-fx';
import {
  buildDeathFx,
  buildHpFx,
  buildSpawnIds,
  deathHiddenIds,
  type DeathFx,
  type HpFx,
} from './animation';
import { MODIFIER_ANNOUNCEMENT_MS, modifierFromEvents } from './modifier-fx';
import { resultFxFromEvents, type PlayerResultFx } from './result-fx';

type OnlineSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ConnectionState = 'offline' | 'connecting' | 'online' | 'reconnecting';

interface StoredSession {
  code: string;
  token: string;
}

const SESSION_KEY = 'elemental.online.session';
const STICKER_MUTE_KEY = 'elemental.online.stickers.muted';
const STICKER_DISPLAY_MS = 2800;
const STICKER_COOLDOWN_MS = 1300;
const FX_DELAY_MS = 1000;
const HP_MS = 700;
const SPAWN_MS = 500;

/** Sticker listo para pintar; `own` distingue el envío propio del recibido. */
export interface ActiveSticker {
  stickerId: StickerId;
  from: PlayerId;
  own: boolean;
  key: number;
}

@Injectable({ providedIn: 'root' })
export class OnlineGameService {
  private readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly connection = signal<ConnectionState>('offline');
  readonly room = signal<RoomView | null>(null);
  readonly view = signal<GameView | null>(null);
  readonly prompt = signal<AttackPrompt | null>(null);
  readonly events = signal<GameEvent[]>([]);
  readonly dice = signal<DiceState | null>(null);
  readonly fx = signal<BattleFx | null>(null);
  readonly fusionFx = signal<FusionFxData | null>(null);
  readonly curseFx = signal<CurseFxData | null>(null);
  readonly deathFx = signal<DeathFx | null>(null);
  readonly hpFx = signal<HpFx[]>([]);
  readonly hiddenIds = signal<ReadonlySet<string>>(new Set());
  readonly spawnIds = signal<ReadonlySet<string>>(new Set());
  readonly turnDeadline = signal<number | null>(null);
  readonly turnDurationMs = signal<number>(TURN_MS);
  readonly animating = signal(false);
  readonly resultFx = signal<PlayerResultFx | null>(null);
  readonly modifierAnnouncement = signal<ArenaModifierId | null>(null);
  readonly rivalIntent = signal<IntentUpdate | null>(null);
  readonly intents = signal<Partial<Record<PlayerId, PlayerIntent>>>({});
  readonly error = signal<string | null>(null);
  readonly errorCode = signal<string | null>(null);
  readonly serverStatus = signal<ServerStatus | null>(null);
  readonly playerId = signal<PlayerId | null>(null);
  readonly roomCode = signal<string | null>(null);
  readonly stickersMuted = signal<boolean>(readStickerMuted());
  readonly stickerCooldown = signal(false);
  readonly activeSticker = signal<ActiveSticker | null>(null);

  readonly hasSession = computed(() => this.session() !== null);

  private socket: OnlineSocket | null = null;
  private session = signal<StoredSession | null>(null);
  private diceSeq = 0;
  private lastReceivedVersion = 0;
  private queuedUpdate: GameUpdate | null = null;
  private pendingUpdate: GameUpdate | null = null;
  private pendingDiceUpdate: GameUpdate | null = null;
  private pendingDeath: DeathFx | null = null;
  private pendingHp: HpFx[] = [];
  private pendingSpawn: ReadonlySet<string> = new Set();
  private pendingHidden: ReadonlySet<string> = new Set();
  private lastIntentKey = '';
  private autoRollKey = '';
  private deathSeq = 0;
  private hpSeq = 0;
  private curseSeq = 0;
  private fxTimer: ReturnType<typeof setTimeout> | null = null;
  private diceTimer: ReturnType<typeof setTimeout> | null = null;
  private fusionTimer: ReturnType<typeof setTimeout> | null = null;
  private curseTimer: ReturnType<typeof setTimeout> | null = null;
  private deathHitTimer: ReturnType<typeof setTimeout> | null = null;
  private postTimer: ReturnType<typeof setTimeout> | null = null;
  private modifierTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingModifierAnnouncement: ArenaModifierId | null = null;
  private modifierAnnounced: ArenaModifierId | null = null;
  private spawnTimer: ReturnType<typeof setTimeout> | null = null;
  private errorTimer: ReturnType<typeof setTimeout> | null = null;
  private resultTimer: ReturnType<typeof setTimeout> | null = null;
  private resultQueue: PlayerResultFx[] = [];
  private resultSeq = 0;
  private stickerTimer: ReturnType<typeof setTimeout> | null = null;
  private stickerCooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private stickerQueue: StickerReceived[] = [];
  private stickerKey = 0;

  constructor() {
    this.session.set(this.readSession());
  }

  connect(): void {
    const token = getAuthToken() ?? undefined;
    if (this.socket) {
      const current = (this.socket.auth as { token?: string } | undefined)?.token;
      if (current === token) return;
      this.socket.disconnect();
      this.socket = null;
    }
    this.connection.set('connecting');
    const socket: OnlineSocket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 5000,
      auth: { token },
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.connection.set('online');
      void this.refreshServerStatus();
      if (this.room() || this.view()) {
        void this.tryReconnect();
      }
    });
    socket.on('server:status', (status) => {
      this.serverStatus.set(status);
    });
    socket.on('disconnect', () => {
      this.connection.set('reconnecting');
      this.rivalIntent.set(null);
      this.intents.set({});
      this.turnDeadline.set(null);
    });
    socket.on('connect_error', () => {
      this.connection.set('reconnecting');
    });
    socket.on('room:update', (room) => {
      this.room.set(room);
    });
    socket.on('game:update', (update) => {
      this.receiveUpdate(update);
    });
    socket.on('game:intent', (update) => {
      if (update.playerId === this.playerId()) return;
      this.rivalIntent.set(update);
      this.intents.update((current) => ({ ...current, [update.playerId]: update.intent }));
    });
    socket.on('sticker:received', (sticker) => {
      this.receiveSticker(sticker);
    });
    socket.on('game:error', (error) => {
      this.showError(error.message);
    });
    socket.on('room:closed', (reason) => {
      this.clearSession();
      this.clearRoomState();
      this.showError(reason);
    });
  }

  /** Consulta el estado público del servidor (mantenimiento y aforo). */
  async refreshServerStatus(): Promise<void> {
    try {
      const response = await fetch('/api/server/status', { cache: 'no-store' });
      if (!response.ok) return;
      const status = (await response.json()) as ServerStatus;
      this.serverStatus.set(status);
    } catch {
      // Si el servidor no responde se conserva el último estado conocido.
    }
  }

  async restoreSession(): Promise<boolean> {
    const stored = this.readSession();
    if (!stored) return false;
    this.session.set(stored);
    this.connect();
    const connected = await this.waitForConnection(4000);
    if (!connected) return false;
    return this.tryReconnect();
  }

  createRoom(
    name: string,
    options: { mode?: RoomMode; maxPlayers?: number } = {},
  ): Promise<boolean> {
    this.connect();
    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    return this.ack<RoomAck>((callback) =>
      socket.emit('room:create', { name, ...options }, callback),
    )
      .then((response) => {
        if (!response.ok) {
          this.showError(response.error.message, response.error.code);
          if (response.error.code === 'MAINTENANCE_MODE' || response.error.code === 'ROOM_LIMIT_REACHED') {
            void this.refreshServerStatus();
          }
          return false;
        }
        this.applyRoomAck(response);
        return true;
      })
      .catch((error) => {
        this.showError(this.messageOf(error));
        return false;
      });
  }

  startRoom(): Promise<boolean> {
    this.connect();
    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    return this.ack<GameActionAck>((callback) => socket.emit('room:start', callback))
      .then((response) => {
        if (!response.ok) {
          if (response.error) this.showError(response.error.message, response.error.code);
          if (response.error?.code === 'MAINTENANCE_MODE') void this.refreshServerStatus();
          return false;
        }
        return true;
      })
      .catch((error) => {
        this.showError(this.messageOf(error));
        return false;
      });
  }

  joinRoom(code: string, name: string): Promise<boolean> {
    this.connect();
    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    return this.ack<RoomAck>((callback) =>
      socket.emit('room:join', { code, name }, callback),
    )
      .then((response) => {
        if (!response.ok) {
          this.showError(response.error.message, response.error.code);
          if (response.error.code === 'MAINTENANCE_MODE') void this.refreshServerStatus();
          return false;
        }
        this.applyRoomAck(response);
        return true;
      })
      .catch((error) => {
        this.showError(this.messageOf(error));
        return false;
      });
  }

  async tryReconnect(): Promise<boolean> {
    const stored = this.readSession();
    const socket = this.socket;
    if (!stored || !socket?.connected) return false;
    try {
      const response = await this.ack<RoomAck>((callback) =>
        socket.emit('room:reconnect', { code: stored.code, token: stored.token }, callback),
      );
      if (!response.ok) {
        this.clearSession();
        this.clearRoomState();
        this.showError(response.error.message);
        return false;
      }
      this.applyRoomAck(response);
      return true;
    } catch (error) {
      this.showError(this.messageOf(error));
      return false;
    }
  }

  prepare(instanceIds: string[]): void {
    this.action({ type: 'prepare', instanceIds });
  }

  swap(instanceIds: string[]): void {
    this.action({ type: 'swap', instanceIds });
  }

  attack(
    attackerInstanceId: string,
    targetInstanceId: string,
    secondTargetInstanceId?: string,
    mode?: 'collapse',
  ): void {
    this.action({
      type: 'attack',
      attackerInstanceId,
      targetInstanceId,
      ...(secondTargetInstanceId ? { secondTargetInstanceId } : {}),
      ...(mode ? { mode } : {}),
    });
  }

  fuse(instanceIds: [string, string]): void {
    this.action({ type: 'fusion', instanceIds });
  }

  respond(accept: boolean): void {
    this.action({ type: 'respond', accept });
  }

  roll(): void {
    this.action({ type: 'roll' });
  }

  sendIntent(intent: PlayerIntent): void {
    const socket = this.socket;
    if (!socket?.connected) return;
    const key = JSON.stringify(intent);
    if (key === this.lastIntentKey) return;
    this.lastIntentKey = key;
    socket.emit('game:intent', intent);
  }

  sendSticker(stickerId: StickerId): void {
    const socket = this.socket;
    if (!socket?.connected) {
      this.showError(this.i18n.t('error.noConnection'));
      return;
    }
    if (this.stickerCooldown()) return;

    void this.ack<GameActionAck>((callback) =>
      socket.emit('sticker:send', { stickerId }, callback),
    )
      .then((response) => {
        if (!response.ok) {
          if (response.error) this.showError(response.error.message);
          return;
        }
        this.startStickerCooldown();
        const me = this.playerId();
        if (me) this.enqueueSticker({ stickerId, from: me, at: Date.now() });
      })
      .catch((error) => this.showError(this.messageOf(error)));
  }

  toggleStickersMuted(): void {
    const muted = !this.stickersMuted();
    this.stickersMuted.set(muted);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STICKER_MUTE_KEY, muted ? '1' : '0');
    }
    if (muted) this.clearStickers();
  }

  rematch(): void {
    this.action({ type: 'rematch' });
  }

  debugSetLife(): void {
    this.action({ type: 'debug', operation: 'setLife' });
  }

  debugKillCard(playerId: PlayerId, instanceId: string): void {
    this.action({ type: 'debug', operation: 'killCard', playerId, instanceId });
  }

  debugForceSpecial(playerId: PlayerId, instanceId: string): void {
    this.action({ type: 'debug', operation: 'forceSpecial', playerId, instanceId });
  }

  debugSwapWithElement(playerId: PlayerId, instanceId: string, element: Element): void {
    this.action({ type: 'debug', operation: 'swapWithElement', playerId, instanceId, element });
  }

  debugSetTwoOfElement(playerId: PlayerId, element: Element): void {
    this.action({ type: 'debug', operation: 'twoOfElement', playerId, element });
  }

  debugLose(playerId: PlayerId): void {
    this.action({ type: 'debug', operation: 'lose', playerId });
  }

  activateAbility(instanceId: string, target: Extract<GameAction, { type: 'activateAbility' }>['target']): void {
    this.action({ type: 'activateAbility', instanceId, target });
  }

  leave(): void {
    if (this.socket?.connected) this.socket.emit('room:leave');
    this.clearSession();
    this.reset();
  }

  clearError(): void {
    this.error.set(null);
    this.errorCode.set(null);
  }

  private receiveSticker(sticker: StickerReceived): void {
    const own = sticker.from === this.playerId();
    if (!own && this.stickersMuted()) return;
    if (!own) this.audio.playSfx('sticker');
    this.enqueueSticker(sticker);
  }

  private enqueueSticker(sticker: StickerReceived): void {
    this.stickerQueue.push(sticker);
    if (!this.stickerTimer) this.showNextSticker();
  }

  private showNextSticker(): void {
    this.stickerTimer = null;
    const next = this.stickerQueue.shift();
    if (!next) {
      this.activeSticker.set(null);
      return;
    }
    this.stickerKey += 1;
    this.activeSticker.set({
      stickerId: next.stickerId,
      from: next.from,
      own: next.from === this.playerId(),
      key: this.stickerKey,
    });
    this.stickerTimer = setTimeout(() => {
      this.stickerTimer = null;
      this.activeSticker.set(null);
      this.showNextSticker();
    }, STICKER_DISPLAY_MS);
  }

  private startStickerCooldown(): void {
    this.stickerCooldown.set(true);
    if (this.stickerCooldownTimer) clearTimeout(this.stickerCooldownTimer);
    this.stickerCooldownTimer = setTimeout(() => {
      this.stickerCooldownTimer = null;
      this.stickerCooldown.set(false);
    }, STICKER_COOLDOWN_MS);
  }

  private clearStickers(): void {
    this.stickerQueue = [];
    if (this.stickerTimer) clearTimeout(this.stickerTimer);
    this.stickerTimer = null;
    this.activeSticker.set(null);
  }

  private action(action: GameAction): void {
    const socket = this.socket;
    if (!socket?.connected) {
      this.showError(this.i18n.t('error.noConnection'));
      return;
    }
    void this.ack<GameActionAck>((callback) =>
      socket.emit('game:action', action, callback),
    ).then((response) => {
      if (!response.ok && response.error) this.showError(response.error.message);
    });
  }

  private applyRoomAck(response: Extract<RoomAck, { ok: true }>): void {
    this.playerId.set(response.playerId);
    this.roomCode.set(response.code);
    this.room.set(response.room);
    this.saveSession({ code: response.code, token: response.playerToken });
    if (response.game) this.receiveUpdate(response.game);
  }

  private receiveUpdate(update: GameUpdate): void {
    if (update.version <= this.lastReceivedVersion) return;
    this.lastReceivedVersion = update.version;
    this.rivalIntent.set(null);
    this.intents.set({});
    this.lastIntentKey = '';

    if (this.animating()) {
      this.queuedUpdate = update;
      return;
    }

    this.routeUpdate(update);
  }

  /**
   * Publica el dado (si lo hay) y espera a que aterrice antes de aplicar el
   * resultado (daño, prompts o animación de impacto).
   */
  private routeUpdate(update: GameUpdate): void {
    let hasDice = false;
    for (const event of update.events) {
      if (event.type === 'dice') {
        hasDice = true;
        this.pushDice(event.value, event.purpose);
      }
    }

    if (!hasDice) {
      this.applyUpdate(update);
      return;
    }

    if (this.diceTimer) clearTimeout(this.diceTimer);
    this.pendingDiceUpdate = update;
    this.animating.set(true);
    this.diceTimer = setTimeout(() => {
      this.diceTimer = null;
      const pending = this.pendingDiceUpdate;
      this.pendingDiceUpdate = null;
      this.animating.set(false);
      if (pending) this.applyUpdate(pending);
    }, diceSettleMs(this.prefersReducedMotion()));
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private applyUpdate(update: GameUpdate): void {
    this.events.set(update.events);
    const previous = this.view();
    if (
      previous &&
      (previous.gameId !== update.view.gameId ||
        (previous.phase === 'GAME_OVER' && update.view.phase === 'PREPARE'))
    ) {
      this.resetModifierAnnouncement();
    }
    if (update.fx && update.fx.kind === 'attack' && previous) {
      const sourceOwner = this.findViewCardOwner(previous, update.fx.sourceInstanceId);
      if (sourceOwner && sourceOwner !== update.view.viewerId) {
        this.audio.playAttack(update.fx.sourceElement);
      }
    }
    playGameEvents(this.audio, update.events, {
      viewerId: update.view.viewerId,
      attackElement: update.fx?.sourceElement ?? null,
    });
    this.enqueueResultFx(update.events, update.view.players);
    this.enqueueModifierAnnouncement(update.events);

    const previousField = previous
      ? { P1: previous.players.P1.field, P2: previous.players.P2.field }
      : { P1: [], P2: [] };
    const death = buildDeathFx(previousField, update.events, this.deathSeq + 1);
    if (death) this.deathSeq += 1;
    const hpFx = buildHpFx(update.events, this.hpSeq + 1);
    if (hpFx.length > 0) this.hpSeq += hpFx.length;
    const spawn = buildSpawnIds(update.events);
    const hidden = deathHiddenIds(death);

    const fusionEvent = update.events.find(
      (event): event is Extract<GameEvent, { type: 'fusion' }> => event.type === 'fusion',
    );
    if (fusionEvent) {
      this.view.set(update.view);
      this.prompt.set(update.prompt);
      this.turnDeadline.set(update.turnDeadline);
      this.turnDurationMs.set(update.turnDurationMs);
      this.audio.duckMusic(300);
      this.audio.playSfx('fusion');
      this.fusionFx.set(fusionFxFromEvent(fusionEvent));
      this.animating.set(true);
      if (this.fusionTimer) clearTimeout(this.fusionTimer);
      this.fusionTimer = setTimeout(() => {
        this.fusionTimer = null;
        this.fusionFx.set(null);
        this.animating.set(false);
        if (spawn.size > 0) this.flashSpawn(spawn);
        this.audio.restoreMusic(900);
        this.drainQueue();
      }, FUSION_ANIMATION_MS);
      return;
    }

    // El reloj se actualiza ya, aunque la animación se aplique después.
    this.turnDeadline.set(update.turnDeadline);
    this.turnDurationMs.set(update.turnDurationMs);

    const curseFx = buildCurseFx(update.events, this.curseSeq + 1);
    if (curseFx) {
      this.curseSeq += 1;
      this.pendingUpdate = update;
      this.pendingDeath = death;
      this.pendingHp = hpFx;
      this.pendingSpawn = spawn;
      this.pendingHidden = hidden;
      this.curseFx.set(curseFx);
      this.animating.set(true);
      if (this.curseTimer) clearTimeout(this.curseTimer);
      const reduced = this.prefersReducedMotion();
      this.curseTimer = setTimeout(
        () => this.finishCurseAnimation(),
        reduced ? CURSE_FX_REDUCED_MS : CURSE_FX_MS,
      );
      return;
    }

    if (update.fx) {
      this.pendingUpdate = update;
      this.pendingDeath = death;
      this.pendingHp = hpFx;
      this.pendingSpawn = spawn;
      this.pendingHidden = hidden;
      this.fx.set(update.fx);
      this.animating.set(true);
      if (this.fxTimer) clearTimeout(this.fxTimer);
      this.fxTimer = setTimeout(() => {
        this.finishBattleAnimation();
      }, FX_DELAY_MS);
      return;
    }

    this.applyViewWithPostFx(update, death, hpFx, spawn, hidden);
  }

  private findViewCardOwner(
    view: GameView,
    instanceId: string,
  ): PlayerId | null {
    for (const playerId of view.playerOrder) {
      const player = view.players[playerId];
      if (!player) continue;
      if (player.field.some((card) => card.instanceId === instanceId)) return playerId;
    }
    return null;
  }

  private enqueueResultFx(
    events: readonly GameEvent[],
    players: Partial<Record<PlayerId, { name: string }>>,
  ): void {
    const items = resultFxFromEvents(events, players, this.resultSeq);
    if (items.length === 0) return;
    this.resultSeq = items[items.length - 1]!.id;
    this.resultQueue.push(...items);
    this.playNextResultFx();
  }

  private playNextResultFx(): void {
    if (this.resultFx() || this.resultQueue.length === 0) return;
    const next = this.resultQueue.shift()!;
    this.resultFx.set(next);

    const duration = next.kind === 'defeat' ? PLAYER_DEFEAT_MS : PLAYER_VICTORY_MS;
    if (this.resultTimer) clearTimeout(this.resultTimer);
    this.resultTimer = setTimeout(() => {
      this.resultTimer = null;
      this.resultFx.set(null);
      if (this.resultQueue.length > 0) {
        this.playNextResultFx();
        return;
      }
      this.playNextModifierAnnouncement();
    }, duration);
  }

  private resetModifierAnnouncement(): void {
    if (this.modifierTimer) clearTimeout(this.modifierTimer);
    this.modifierTimer = null;
    this.pendingModifierAnnouncement = null;
    this.modifierAnnounced = null;
    this.modifierAnnouncement.set(null);
  }

  private enqueueModifierAnnouncement(events: readonly GameEvent[]): void {
    const modifier = modifierFromEvents(events);
    if (!modifier || this.modifierAnnounced === modifier) return;
    this.modifierAnnounced = modifier;
    this.pendingModifierAnnouncement = modifier;
    this.playNextModifierAnnouncement();
  }

  /** Muestra el anuncio a todos los clientes después de la cinemática de derrota. */
  private playNextModifierAnnouncement(): void {
    const modifier = this.pendingModifierAnnouncement;
    if (!modifier || this.modifierAnnouncement() || this.resultFx()) return;
    this.pendingModifierAnnouncement = null;
    this.modifierAnnouncement.set(modifier);
    this.audio.playSfx('sudden-death');
    if (this.modifierTimer) clearTimeout(this.modifierTimer);
    this.modifierTimer = setTimeout(() => {
      this.modifierTimer = null;
      this.modifierAnnouncement.set(null);
    }, MODIFIER_ANNOUNCEMENT_MS);
  }

  private finishBattleAnimation(): void {
    this.fxTimer = null;
    this.fx.set(null);

    const update = this.pendingUpdate;
    const death = this.pendingDeath;
    const hpFx = this.pendingHp;
    const spawn = this.pendingSpawn;
    const hidden = this.pendingHidden;

    this.pendingUpdate = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();

    if (!update) {
      this.animating.set(false);
      this.drainQueue();
      return;
    }

    this.applyViewWithPostFx(update, death, hpFx, spawn, hidden);
  }

  private finishCurseAnimation(): void {
    this.curseTimer = null;
    this.curseFx.set(null);

    const update = this.pendingUpdate;
    const death = this.pendingDeath;
    const hpFx = this.pendingHp;
    const spawn = this.pendingSpawn;
    const hidden = this.pendingHidden;

    this.pendingUpdate = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();

    if (!update) {
      this.animating.set(false);
      this.drainQueue();
      return;
    }

    this.animating.set(false);
    this.applyViewWithPostFx(update, death, hpFx, spawn, hidden);
  }

  private applyViewWithPostFx(
    update: GameUpdate,
    death: DeathFx | null,
    hpFx: HpFx[],
    spawn: ReadonlySet<string>,
    hidden: ReadonlySet<string>,
  ): void {    if (death) {
      // La vista no se aplica hasta que el rayo golpea la barra de vida.
      this.startDeathPhase(death, hpFx, spawn, update);
      return;
    }

    if (hidden.size > 0) this.hiddenIds.set(hidden);
    this.view.set(update.view);
    this.prompt.set(update.prompt);
    this.maybeAutoRoll();

    if (hpFx.length > 0) {
      this.startHpPhase(hpFx, spawn);
      return;
    }

    this.animating.set(false);
    if (spawn.size > 0) this.flashSpawn(spawn);
    this.drainQueue();
  }

  private startDeathPhase(
    death: DeathFx,
    hpFx: HpFx[],
    spawn: ReadonlySet<string>,
    update: GameUpdate,
  ): void {
    const hidden = deathHiddenIds(death);
    const visibleSpawn = new Set([...spawn].filter((id) => !hidden.has(id)));
    const postSpawn = new Set([...spawn].filter((id) => hidden.has(id)));

    // Oculta la carta que muere/sale y su reemplazo mientras dura el efecto.
    if (hidden.size > 0) this.hiddenIds.set(hidden);
    this.deathFx.set(death);
    if (hpFx.length > 0) this.hpFx.set(hpFx);
    this.animating.set(true);

    const reduced = this.prefersReducedMotion();
    const duration = deathDuration(reduced);
    const hitDelay = deathHitDelay(reduced);

    if (this.deathHitTimer) clearTimeout(this.deathHitTimer);
    this.deathHitTimer = setTimeout(() => {
      this.deathHitTimer = null;
      // Impacto del rayo: baja la vida y actualiza la mesa.
      this.view.set(update.view);
      this.prompt.set(update.prompt);
      this.maybeAutoRoll();
      if (visibleSpawn.size > 0) this.flashSpawn(visibleSpawn);
    }, hitDelay);

    if (this.postTimer) clearTimeout(this.postTimer);
    this.postTimer = setTimeout(() => {
      this.finishPostFx(postSpawn);
    }, duration);
  }

  private startHpPhase(hpFx: HpFx[], spawn: ReadonlySet<string>): void {
    if (spawn.size > 0) this.flashSpawn(spawn);
    this.hpFx.set(hpFx);
    this.animating.set(true);
    if (this.postTimer) clearTimeout(this.postTimer);
    this.postTimer = setTimeout(() => {
      this.finishPostFx(new Set());
    }, HP_MS);
  }

  private finishPostFx(spawn: ReadonlySet<string>): void {
    this.postTimer = null;
    if (this.deathHitTimer) {
      clearTimeout(this.deathHitTimer);
      this.deathHitTimer = null;
    }
    this.deathFx.set(null);
    this.hpFx.set([]);
    this.hiddenIds.set(new Set());
    this.animating.set(false);
    if (spawn.size > 0) this.flashSpawn(spawn);
    this.drainQueue();
  }

  /** Lanza solo los dados que no requieren decisión (ataque, contraataque o repetición). */
  private maybeAutoRoll(): void {
    const view = this.view();
    const prompt = this.prompt();
    if (!view || !prompt) return;
    if (prompt.playerId !== view.viewerId) return;
    if (
      prompt.kind !== 'rollAttack' &&
      prompt.kind !== 'rollCounter' &&
      prompt.kind !== 'rollReroll' &&
      prompt.kind !== 'curse'
    ) {
      return;
    }

    const key = `${view.turnNumber}:${prompt.kind}:${prompt.playerId}:${prompt.instanceId}`;
    if (key === this.autoRollKey) return;
    this.autoRollKey = key;
    this.roll();
  }

  private flashSpawn(ids: ReadonlySet<string>): void {
    this.spawnIds.set(ids);
    if (this.spawnTimer) clearTimeout(this.spawnTimer);
    this.spawnTimer = setTimeout(() => {
      this.spawnIds.set(new Set());
      this.spawnTimer = null;
    }, SPAWN_MS);
  }

  private drainQueue(): void {
    const queued = this.queuedUpdate;
    this.queuedUpdate = null;
    if (queued) this.routeUpdate(queued);
  }

  private pushDice(value: number, purpose: DiceState['purpose']): void {
    this.diceSeq += 1;
    this.dice.set({
      value,
      purpose,
      seq: this.diceSeq,
      id: `dice-${this.diceSeq}`,
    });
  }

  private reset(): void {
    if (this.fxTimer) clearTimeout(this.fxTimer);
    if (this.diceTimer) clearTimeout(this.diceTimer);
    if (this.fusionTimer) clearTimeout(this.fusionTimer);
    if (this.curseTimer) clearTimeout(this.curseTimer);
    if (this.deathHitTimer) clearTimeout(this.deathHitTimer);
    if (this.errorTimer) clearTimeout(this.errorTimer);
    if (this.postTimer) clearTimeout(this.postTimer);
    if (this.spawnTimer) clearTimeout(this.spawnTimer);
    if (this.stickerTimer) clearTimeout(this.stickerTimer);
    if (this.stickerCooldownTimer) clearTimeout(this.stickerCooldownTimer);
    if (this.resultTimer) clearTimeout(this.resultTimer);
    if (this.modifierTimer) clearTimeout(this.modifierTimer);
    this.fxTimer = null;
    this.diceTimer = null;
    this.fusionTimer = null;
    this.curseTimer = null;
    this.deathHitTimer = null;
    this.errorTimer = null;
    this.postTimer = null;
    this.spawnTimer = null;
    this.stickerTimer = null;
    this.stickerCooldownTimer = null;
    this.resultTimer = null;
    this.modifierTimer = null;
    this.pendingModifierAnnouncement = null;
    this.modifierAnnounced = null;
    this.room.set(null);
    this.view.set(null);
    this.prompt.set(null);
    this.events.set([]);
    this.resultFx.set(null);
    this.modifierAnnouncement.set(null);
    this.resultQueue = [];
    this.resultSeq = 0;
    this.dice.set(null);
    this.fx.set(null);
    this.fusionFx.set(null);
    this.curseFx.set(null);
    this.deathFx.set(null);
    this.hpFx.set([]);
    this.hiddenIds.set(new Set());
    this.spawnIds.set(new Set());
    this.turnDeadline.set(null);
    this.turnDurationMs.set(TURN_MS);
    this.animating.set(false);
    this.rivalIntent.set(null);
    this.intents.set({});
    this.lastIntentKey = '';
    this.autoRollKey = '';
    this.playerId.set(null);
    this.roomCode.set(null);
    this.lastReceivedVersion = 0;
    this.queuedUpdate = null;
    this.pendingUpdate = null;
    this.pendingDiceUpdate = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();
    this.curseSeq = 0;
    this.deathSeq = 0;
    this.hpSeq = 0;
    this.stickerQueue = [];
    this.stickerCooldown.set(false);
    this.activeSticker.set(null);
  }

  private clearRoomState(): void {
    if (this.fxTimer) clearTimeout(this.fxTimer);
    if (this.diceTimer) clearTimeout(this.diceTimer);
    if (this.fusionTimer) clearTimeout(this.fusionTimer);
    if (this.curseTimer) clearTimeout(this.curseTimer);
    if (this.deathHitTimer) clearTimeout(this.deathHitTimer);
    if (this.postTimer) clearTimeout(this.postTimer);
    if (this.spawnTimer) clearTimeout(this.spawnTimer);
    if (this.stickerTimer) clearTimeout(this.stickerTimer);
    if (this.stickerCooldownTimer) clearTimeout(this.stickerCooldownTimer);
    if (this.resultTimer) clearTimeout(this.resultTimer);
    if (this.modifierTimer) clearTimeout(this.modifierTimer);
    this.fxTimer = null;
    this.diceTimer = null;
    this.fusionTimer = null;
    this.curseTimer = null;
    this.deathHitTimer = null;
    this.postTimer = null;
    this.spawnTimer = null;
    this.stickerTimer = null;
    this.stickerCooldownTimer = null;
    this.resultTimer = null;
    this.modifierTimer = null;
    this.pendingModifierAnnouncement = null;
    this.modifierAnnounced = null;
    this.room.set(null);
    this.view.set(null);
    this.prompt.set(null);
    this.events.set([]);
    this.resultFx.set(null);
    this.modifierAnnouncement.set(null);
    this.resultQueue = [];
    this.resultSeq = 0;
    this.fx.set(null);
    this.fusionFx.set(null);
    this.curseFx.set(null);
    this.deathFx.set(null);
    this.hpFx.set([]);
    this.hiddenIds.set(new Set());
    this.spawnIds.set(new Set());
    this.turnDeadline.set(null);
    this.turnDurationMs.set(TURN_MS);
    this.animating.set(false);
    this.rivalIntent.set(null);
    this.intents.set({});
    this.lastIntentKey = '';
    this.autoRollKey = '';
    this.playerId.set(null);
    this.roomCode.set(null);
    this.queuedUpdate = null;
    this.pendingUpdate = null;
    this.pendingDiceUpdate = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();
    this.curseSeq = 0;
    this.deathSeq = 0;
    this.hpSeq = 0;
    this.stickerQueue = [];
    this.stickerCooldown.set(false);
    this.activeSticker.set(null);
  }

  private showError(message: string, code?: string): void {
    this.errorCode.set(code ?? null);
    const key =
      code === 'MAINTENANCE_MODE'
        ? 'online.blockedMaintenance'
        : code === 'ROOM_LIMIT_REACHED'
          ? 'online.blockedRoomsFull'
          : null;
    this.error.set(key ? this.i18n.t(key) : message);
    if (this.errorTimer) clearTimeout(this.errorTimer);
    this.errorTimer = setTimeout(() => {
      this.error.set(null);
      this.errorCode.set(null);
    }, 3500);
  }

  private messageOf(error: unknown): string {
    return error instanceof Error ? error.message : this.i18n.t('error.connectFailed');
  }

  private readSession(): StoredSession | null {
    if (typeof sessionStorage === 'undefined') return null;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (typeof parsed.code !== 'string' || typeof parsed.token !== 'string') return null;
      return { code: parsed.code, token: parsed.token };
    } catch {
      return null;
    }
  }

  private saveSession(session: StoredSession): void {
    this.session.set(session);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }

  private clearSession(): void {
    this.session.set(null);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_KEY);
  }

  private ack<T>(register: (callback: (response: T) => void) => void): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
      () => reject(new Error(this.i18n.t('error.serverNoResponse'))),
      6000,
    );
      register((response) => {
        clearTimeout(timer);
        resolve(response);
      });
    });
  }

  private waitForConnection(timeoutMs: number): Promise<boolean> {

    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    if (socket.connected) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const finish = (value: boolean): void => {
        if (timer) clearTimeout(timer);
        socket.off('connect', onConnect);
        socket.off('connect_error', onError);
        resolve(value);
      };
      const onConnect = (): void => finish(true);
      const onError = (): void => finish(false);
      socket.once('connect', onConnect);
      socket.once('connect_error', onError);
      timer = setTimeout(() => finish(false), timeoutMs);
      if (socket.connected) finish(true);
    });
  }
}

function readStickerMuted(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(STICKER_MUTE_KEY) === '1';
}

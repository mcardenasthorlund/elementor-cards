import { computed, Injectable, signal } from '@angular/core';
import { io, type Socket } from 'socket.io-client';
import type {
  AttackPrompt,
  ClientToServerEvents,
  GameAction,
  GameActionAck,
  GameEvent,
  GameUpdate,
  IntentUpdate,
  PlayerId,
  PlayerIntent,
  RoomAck,
  RoomView,
  ServerToClientEvents,
} from '@shared/index';
import type { BattleFx } from '@shared/engine/battle-fx';
import type { GameView } from '@shared/online/view';
import type { DiceState } from './local-game.service';

type OnlineSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ConnectionState = 'offline' | 'connecting' | 'online' | 'reconnecting';

interface StoredSession {
  code: string;
  token: string;
}

const SESSION_KEY = 'elemental.online.session';
const FX_DELAY_MS = 1000;

@Injectable({ providedIn: 'root' })
export class OnlineGameService {
  readonly connection = signal<ConnectionState>('offline');
  readonly room = signal<RoomView | null>(null);
  readonly view = signal<GameView | null>(null);
  readonly prompt = signal<AttackPrompt | null>(null);
  readonly events = signal<GameEvent[]>([]);
  readonly dice = signal<DiceState | null>(null);
  readonly fx = signal<BattleFx | null>(null);
  readonly animating = signal(false);
  readonly rivalIntent = signal<IntentUpdate | null>(null);
  readonly error = signal<string | null>(null);
  readonly playerId = signal<PlayerId | null>(null);
  readonly roomCode = signal<string | null>(null);

  readonly hasSession = computed(() => this.session() !== null);

  private socket: OnlineSocket | null = null;
  private session = signal<StoredSession | null>(null);
  private diceSeq = 0;
  private lastReceivedVersion = 0;
  private queuedUpdate: GameUpdate | null = null;
  private pendingUpdate: GameUpdate | null = null;
  private lastIntentKey = '';
  private fxTimer: ReturnType<typeof setTimeout> | null = null;
  private errorTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.session.set(this.readSession());
  }

  connect(): void {
    if (this.socket) return;
    this.connection.set('connecting');
    const socket: OnlineSocket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 5000,
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.connection.set('online');
      if (this.room() || this.view()) {
        void this.tryReconnect();
      }
    });
    socket.on('disconnect', () => {
      this.connection.set('reconnecting');
      this.rivalIntent.set(null);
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

  async restoreSession(): Promise<boolean> {
    const stored = this.readSession();
    if (!stored) return false;
    this.session.set(stored);
    this.connect();
    const connected = await this.waitForConnection(4000);
    if (!connected) return false;
    return this.tryReconnect();
  }

  createRoom(name: string): Promise<boolean> {
    this.connect();
    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    return this.ack<RoomAck>((callback) => socket.emit('room:create', { name }, callback))
      .then((response) => {
        if (!response.ok) {
          this.showError(response.error.message);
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

  joinRoom(code: string, name: string): Promise<boolean> {
    this.connect();
    const socket = this.socket;
    if (!socket) return Promise.resolve(false);
    return this.ack<RoomAck>((callback) =>
      socket.emit('room:join', { code, name }, callback),
    )
      .then((response) => {
        if (!response.ok) {
          this.showError(response.error.message);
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

  attack(attackerInstanceId: string, targetInstanceId: string): void {
    this.action({ type: 'attack', attackerInstanceId, targetInstanceId });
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

  rematch(): void {
    this.action({ type: 'rematch' });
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
  }

  private action(action: GameAction): void {
    const socket = this.socket;
    if (!socket?.connected) {
      this.showError('Sin conexión con el servidor.');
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
    this.lastIntentKey = '';

    for (const event of update.events) {
      if (event.type === 'dice') this.pushDice(event.value, event.purpose);
    }

    if (this.animating()) {
      this.queuedUpdate = update;
      return;
    }

    this.applyUpdate(update);
  }

  private applyUpdate(update: GameUpdate): void {
    this.events.set(update.events);
    if (update.fx) {
      this.pendingUpdate = update;
      this.fx.set(update.fx);
      this.animating.set(true);
      if (this.fxTimer) clearTimeout(this.fxTimer);
      this.fxTimer = setTimeout(() => {
        this.finishAnimation();
      }, FX_DELAY_MS);
      return;
    }

    this.view.set(update.view);
    this.prompt.set(update.prompt);
  }

  private finishAnimation(): void {
    const pending = this.pendingUpdate;
    this.pendingUpdate = null;
    this.fxTimer = null;
    this.fx.set(null);
    this.animating.set(false);
    if (pending) {
      this.view.set(pending.view);
      this.prompt.set(pending.prompt);
    }
    const queued = this.queuedUpdate;
    this.queuedUpdate = null;
    if (queued) this.applyUpdate(queued);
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
    if (this.errorTimer) clearTimeout(this.errorTimer);
    this.fxTimer = null;
    this.errorTimer = null;
    this.room.set(null);
    this.view.set(null);
    this.prompt.set(null);
    this.events.set([]);
    this.dice.set(null);
    this.fx.set(null);
    this.animating.set(false);
    this.rivalIntent.set(null);
    this.lastIntentKey = '';
    this.playerId.set(null);
    this.roomCode.set(null);
    this.lastReceivedVersion = 0;
    this.queuedUpdate = null;
    this.pendingUpdate = null;
  }

  private clearRoomState(): void {
    if (this.fxTimer) clearTimeout(this.fxTimer);
    this.fxTimer = null;
    this.room.set(null);
    this.view.set(null);
    this.prompt.set(null);
    this.events.set([]);
    this.fx.set(null);
    this.animating.set(false);
    this.rivalIntent.set(null);
    this.lastIntentKey = '';
    this.playerId.set(null);
    this.roomCode.set(null);
    this.queuedUpdate = null;
    this.pendingUpdate = null;
  }

  private showError(message: string): void {
    this.error.set(message);
    if (this.errorTimer) clearTimeout(this.errorTimer);
    this.errorTimer = setTimeout(() => this.error.set(null), 3500);
  }

  private messageOf(error: unknown): string {
    return error instanceof Error ? error.message : 'No se pudo conectar con el servidor.';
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
      const timer = setTimeout(() => reject(new Error('El servidor no respondió.')), 6000);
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

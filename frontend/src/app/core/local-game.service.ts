import { computed, effect, inject, Injectable, signal } from '@angular/core';
import type { CardInstance, Element } from '@shared/models/card.model';
import type {
  AbilityTarget,
  ActionResult,
  GameEvent,
  GameState,
  PlayerId,
} from '@shared/models/game-state.model';
import {
  activateActiveAbility,
  BATTLE_INTRO_MS,
  chooseBotAction,
  createGame,
  debugForceSpecial,
  debugKillCard,
  debugLose,
  debugSetBothLife,
  debugSetTwoOfElement,
  debugSwapWithElement,
  declareAttack,
  fuseCards,
  getAttackPrompt,
  passTurn,
  prepare,
  resolveAttackCurse,
  resolveReroll,
  respondToPrompt,
  rollAttack,
  rollCounter,
  rollInitiative,
  swapCards,
  PLAYER_DEFEAT_MS,
  PLAYER_VICTORY_MS,
  TURN_MS,
  turnDurationForState,
  type ArenaModifierId,
  type BotAction,
  type BotDifficulty,
  type BotIntent,
} from '@shared/index';
import type { DicePurpose } from '../shared/components/dice-roller.component';
import { diceSettleMs } from '../shared/components/dice-timing';
import { playGameEvents } from './audio-events';
import { AudioService } from './audio.service';
import { buildBattleFx, type BattleFx, type BattleFxKind } from './battle-fx';
import { I18nService } from './i18n/i18n.service';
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

export interface DiceState {
  value: number;
  purpose: DicePurpose;
  seq: number;
  id: string;
}

const FX_COMMIT_MS = 1000;
const FX_CLEAR_MS = 1060;
const FX_REDUCED_COMMIT_MS = 320;
const FX_REDUCED_CLEAR_MS = 420;
const HP_MS = 700;
const HP_REDUCED_MS = 250;
const SPAWN_MS = 500;
const BOT_DELAY_MS = 650;
const BOT_INTENT_MS = 1200;

export type LocalGameMode = 'dev' | 'bot';

@Injectable({ providedIn: 'root' })
export class LocalGameService {
  private readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly state = signal<GameState | null>(null);
  readonly mode = signal<LocalGameMode>('dev');
  readonly difficulty = signal<BotDifficulty>('normal');
  readonly botThinking = signal(false);
  readonly botIntent = signal<BotIntent | null>(null);
  readonly botActor = signal<PlayerId | null>(null);
  readonly dice = signal<DiceState | null>(null);
  readonly error = signal<string | null>(null);
  readonly lastEvents = signal<GameEvent[]>([]);
  readonly fx = signal<BattleFx | null>(null);
  readonly fusionFx = signal<FusionFxData | null>(null);
  readonly curseFx = signal<CurseFxData | null>(null);
  readonly deathFx = signal<DeathFx | null>(null);
  readonly hpFx = signal<HpFx[]>([]);
  readonly hiddenIds = signal<ReadonlySet<string>>(new Set());
  readonly spawnIds = signal<ReadonlySet<string>>(new Set());
  readonly animating = signal(false);
  readonly resultFx = signal<PlayerResultFx | null>(null);
  readonly modifierAnnouncement = signal<ArenaModifierId | null>(null);
  readonly turnDeadline = signal<number | null>(null);
  readonly turnDurationMs = signal<number>(TURN_MS);

  constructor() {
    // Los nombres por defecto del modo local se adaptan al idioma elegido.
    effect(() => {
      const state = this.state();
      if (!state) return;
      const botMode = this.mode() === 'bot';
      const botName = this.i18n.t('common.bot');
      const defaults: Record<PlayerId, string> = {
        P1: this.i18n.t('common.player1'),
        P2: botMode ? botName : this.i18n.t('common.player2'),
        P3: botMode ? `${botName} 2` : this.i18n.t('common.player3'),
        P4: this.i18n.t('common.player4'),
      };
      const known: Record<PlayerId, string[]> = {
        P1: ['Jugador 1', 'Player 1'],
        P2: ['Jugador 2', 'Player 2', 'Bot Sistema', 'System Bot'],
        P3: ['Jugador 3', 'Player 3', 'Bot Sistema 2', 'System Bot 2'],
        P4: ['Jugador 4', 'Player 4'],
      };
      let changed = false;
      const players = { ...state.players };
      for (const id of state.playerOrder) {
        const player = players[id];
        if (!player) continue;
        const target = defaults[id];
        if (known[id].includes(player.name) && player.name !== target) {
          players[id] = { ...player, name: target };
          changed = true;
        }
      }
      if (changed) this.state.set({ ...state, players });
    });
  }

  readonly prompt = computed(() => {
    const state = this.state();
    return state ? getAttackPrompt(state) : null;
  });

  readonly isMyTurn = computed(() => {
    const state = this.state();
    if (!state || state.phase !== 'PLAY') return false;
    return this.mode() === 'dev' || state.activePlayer === 'P1';
  });
  readonly activePlayer = computed(() => this.state()?.activePlayer ?? null);

  private diceSeq = 0;
  private fxSeq = 0;
  private curseSeq = 0;
  private deathSeq = 0;
  private hpSeq = 0;
  private errorTimer: ReturnType<typeof setTimeout> | null = null;
  private diceTimer: ReturnType<typeof setTimeout> | null = null;
  private fusionTimer: ReturnType<typeof setTimeout> | null = null;
  private curseTimer: ReturnType<typeof setTimeout> | null = null;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private clearFxTimer: ReturnType<typeof setTimeout> | null = null;
  private deathHitTimer: ReturnType<typeof setTimeout> | null = null;
  private postTimer: ReturnType<typeof setTimeout> | null = null;
  private spawnTimer: ReturnType<typeof setTimeout> | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private introTimer: ReturnType<typeof setTimeout> | null = null;
  private resultTimer: ReturnType<typeof setTimeout> | null = null;
  private modifierTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingModifierAnnouncement: ArenaModifierId | null = null;
  private modifierAnnounced: ArenaModifierId | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private turnClockKey = '';
  private lastAutoRollKey = '';
  private turnRemainingMs = 0;
  private turnClockRunning = false;
  private turnHoldUntil = 0;
  private resultQueue: PlayerResultFx[] = [];
  private resultSeq = 0;
  private pendingState: GameState | null = null;
  private pendingDeathState: GameState | null = null;
  private pendingFx: BattleFx | null = null;
  private pendingDeath: DeathFx | null = null;
  private pendingHp: HpFx[] = [];
  private pendingSpawn: ReadonlySet<string> = new Set();
  private pendingHidden: ReadonlySet<string> = new Set();
  private pendingBotAction: BotAction | null = null;

  startGame(p1Name: string, p2Name: string): void {
    this.startGameWithMode(
      [
        { id: 'P1', name: p1Name },
        { id: 'P2', name: p2Name },
      ],
      'dev',
      this.difficulty(),
    );
  }

  startDevGame(p1Name?: string, playerCount: 2 | 3 = 2): void {
    const seats: { id?: PlayerId; name: string }[] = [
      { id: 'P1', name: p1Name ?? this.i18n.t('common.player1') },
      { id: 'P2', name: this.i18n.t('common.player2') },
    ];
    if (playerCount === 3) seats.push({ id: 'P3', name: this.i18n.t('common.player3') });
    this.startGameWithMode(seats, 'dev', this.difficulty());
  }

  startBotGame(difficulty: BotDifficulty, p1Name?: string, playerCount: 2 | 3 = 2): void {
    const botName = this.i18n.t('common.bot');
    const seats: { id?: PlayerId; name: string }[] = [
      { id: 'P1', name: p1Name ?? this.i18n.t('common.player1') },
      { id: 'P2', name: botName },
    ];
    if (playerCount === 3) seats.push({ id: 'P3', name: `${botName} 2` });
    this.startGameWithMode(seats, 'bot', difficulty);
  }

  restartGame(): void {
    const state = this.state();
    const p1Name = state?.players.P1.name;
    const count = state && state.playerOrder.length >= 3 ? 3 : 2;
    if (this.mode() === 'bot') {
      this.startBotGame(this.difficulty(), p1Name, count);
    } else {
      this.startDevGame(p1Name, count);
    }
  }

  private startGameWithMode(
    seats: readonly { id?: PlayerId; name: string }[],
    mode: LocalGameMode,
    difficulty: BotDifficulty,
  ): void {
    this.cancelAnimation();
    this.mode.set(mode);
    this.difficulty.set(difficulty);
    this.diceSeq = 0;
    this.fxSeq = 0;
    this.curseSeq = 0;
    this.deathSeq = 0;
    this.hpSeq = 0;
    this.dice.set(null);
    this.error.set(null);
    this.lastEvents.set([]);
    this.botActor.set(null);
    this.state.set(createGame({ players: seats }));
    this.syncTurnClock();
    this.maybeScheduleBot();
  }

  reset(): void {
    this.cancelAnimation();
    this.stopTurnClock();
    this.botThinking.set(false);
    this.botActor.set(null);
    this.state.set(null);
    this.dice.set(null);
    this.error.set(null);
    this.lastEvents.set([]);
  }

  prepare(playerId: PlayerId, instanceIds: string[]): void {
    this.run(() => prepare(this.requireState(), playerId, instanceIds));
  }

  swap(instanceIds: string[]): void {
    const state = this.requireState();
    const active = state.activePlayer;
    if (!active) return;
    this.run(() => swapCards(state, active, instanceIds));
  }

  fuse(instanceIds: [string, string]): void {
    const state = this.requireState();
    const active = state.activePlayer;
    if (!active) return;
    this.run(() => fuseCards(state, active, instanceIds));
  }

  rollInitiative(): void {
    this.run(() => rollInitiative(this.requireState()));
  }

  attack(
    attackerInstanceId: string,
    targetInstanceId: string,
    secondTargetInstanceId?: string,
    mode?: 'collapse',
  ): void {
    const before = this.state();
    const attackerElement = before
      ? this.findFieldElement(before, attackerInstanceId)
      : null;
    this.run(() =>
      declareAttack(
        this.requireState(),
        attackerInstanceId,
        targetInstanceId,
        secondTargetInstanceId,
        mode,
      ),
    );
    if (this.error()) return;
    if (this.state() === before) return;
    if (attackerElement) this.audio.playAttack(attackerElement);
    // Confirmar el ataque lanza el dado automáticamente.
    this.rollCurrent();
  }

  respond(accept: boolean): void {
    const state = this.requireState();
    this.run(() => respondToPrompt(state, accept), 'attack');
  }

  rollCurrent(): void {
    const state = this.requireState();
    const stage = state.pendingAttack?.stage;
    if (stage === 'ROLL') this.run(() => rollAttack(state), 'attack');
    else if (stage === 'REROLL') this.run(() => resolveReroll(state), 'attack');
    else if (stage === 'COUNTER') this.run(() => rollCounter(state), 'counter', true);
    else if (stage === 'CURSE') this.run(() => resolveAttackCurse(state), 'attack');
    else this.run(() => respondToPrompt(state, true), 'attack');
  }

  pass(): void {
    this.run(() => passTurn(this.requireState()));
  }

  activateAbility(instanceId: string, target: AbilityTarget): void {
    const state = this.requireState();
    const active = state.activePlayer;
    if (!active) return;
    this.run(() => activateActiveAbility(state, active, instanceId, target));
  }

  clearError(): void {
    this.error.set(null);
  }

  debugSetLife(): void {
    this.run(() => debugSetBothLife(this.requireState()));
  }

  debugKillCard(playerId: PlayerId, instanceId: string): void {
    this.run(() => debugKillCard(this.requireState(), playerId, instanceId));
  }

  debugForceSpecial(playerId: PlayerId, instanceId: string): void {
    this.run(() => debugForceSpecial(this.requireState(), playerId, instanceId));
  }

  debugSwapWithElement(playerId: PlayerId, instanceId: string, element: Element): void {
    this.run(() => debugSwapWithElement(this.requireState(), playerId, instanceId, element));
  }

  debugSetTwoOfElement(playerId: PlayerId, element: Element): void {
    this.run(() => debugSetTwoOfElement(this.requireState(), playerId, element));
  }

  debugLose(playerId: PlayerId): void {
    this.run(() => debugLose(this.requireState(), playerId));
  }

  // --- Modo Bot ---------------------------------------------------------

  private scheduleBotTimer(delay: number): void {
    if (this.botTimer) return;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      this.runBotStep();
    }, delay);
  }

  private maybeScheduleBot(): void {
    if (this.mode() !== 'bot') {
      this.botThinking.set(false);
      this.botActor.set(null);
      return;
    }
    if (this.pendingBotAction) return;
    if (this.botTimer) return;
    if (this.animating() || this.resultFx() || this.modifierAnnouncement()) return;
    const hold = this.turnHoldUntil - Date.now();
    if (hold > 0) {
      this.scheduleBotTimer(hold + 30);
      return;
    }
    const decision = this.nextBotDecision();
    if (!decision) {
      this.botThinking.set(false);
      this.botActor.set(null);
      return;
    }

    this.botActor.set(decision.botId);
    this.botThinking.set(true);
    this.scheduleBotTimer(BOT_DELAY_MS);
  }

  private nextBotDecision(): { botId: PlayerId } | null {
    const state = this.state();
    if (!state || state.phase === 'GAME_OVER') return null;
    const botIds = state.playerOrder.filter((id) => id !== 'P1');
    if (botIds.length === 0) return null;

    if (state.phase === 'PREPARE') {
      if (!state.players.P1.ready) return null;
      const pending = botIds.find((id) => !state.players[id]?.ready);
      return pending ? { botId: pending } : null;
    }
    if (state.phase === 'INITIATIVE_TIE') return { botId: botIds[0]! };

    if (state.pendingAttack) {
      const prompt = this.prompt();
      if (prompt?.kind === 'defense' && prompt.playerId !== 'P1') {
        return { botId: prompt.playerId };
      }
      return null;
    }

    if (state.phase === 'PLAY' && state.activePlayer && state.activePlayer !== 'P1') {
      return { botId: state.activePlayer };
    }
    return null;
  }

  private intentFor(action: BotAction): BotIntent | null {
    switch (action.type) {
      case 'attack':
        return {
          type: 'attack',
          attackerId: action.attackerId,
          targetIds: action.targetIds,
        };
      case 'swap':
        return { type: 'swap', instanceIds: action.instanceIds };
      case 'fuse':
        return { type: 'fuse', instanceIds: action.instanceIds };
      case 'activateAbility':
        return {
          type: 'ability',
          instanceId: action.instanceId,
          target: action.target,
        };
      default:
        return null;
    }
  }

  private executeBotAction(action: BotAction, botId: PlayerId): void {
    switch (action.type) {
      case 'prepare':
        this.prepare(botId, action.instanceIds);
        break;
      case 'rollInitiative':
        this.rollInitiative();
        break;
      case 'roll':
        this.rollCurrent();
        break;
      case 'respondDefense':
        this.respond(action.accept);
        break;
      case 'attack':
        this.attack(action.attackerId, action.targetIds[0]!, action.targetIds[1]);
        break;
      case 'swap':
        this.swap(action.instanceIds);
        break;
      case 'fuse':
        this.fuse(action.instanceIds);
        break;
      case 'activateAbility':
        this.activateAbility(action.instanceId, action.target);
        break;
      case 'pass':
        this.pass();
        break;
      default:
        break;
    }
  }

  private runBotStep(): void {
    const state = this.state();
    if (!state || this.mode() !== 'bot') return;

    if (this.animating()) {
      this.scheduleBotTimer(150);
      return;
    }

    if (this.pendingBotAction) {
      const action = this.pendingBotAction;
      const actor = this.botActor() ?? 'P2';
      this.pendingBotAction = null;
      this.botIntent.set(null);
      this.botThinking.set(false);
      this.executeBotAction(action, actor);
      if (this.error()) {
        this.botThinking.set(false);
        return;
      }
      this.maybeScheduleBot();
      return;
    }

    const decision = this.nextBotDecision();
    if (!decision) {
      this.maybeScheduleBot();
      return;
    }
    const botId = decision.botId;
    this.botActor.set(botId);

    let action: BotAction;
    try {
      action = chooseBotAction(state, botId, this.difficulty());
    } catch {
      this.botThinking.set(false);
      return;
    }

    const intent = this.intentFor(action);
    if (intent) {
      this.botIntent.set(intent);
      this.pendingBotAction = action;
      this.botThinking.set(false);
      this.scheduleBotTimer(BOT_INTENT_MS);
      return;
    }

    this.executeBotAction(action, botId);
    if (this.error()) {
      this.botThinking.set(false);
      return;
    }

    this.maybeScheduleBot();
  }

  private requireState(): GameState {
    const state = this.state();
    if (!state) throw new Error(this.i18n.t('error.noGame'));
    return state;
  }

  private run(
    action: () => ActionResult,
    kind: BattleFxKind = 'attack',
    forceFx = false,
  ): void {
    if (this.animating() || this.resultFx()) return;

    const preState = this.requireState();
    try {
      const result = action();
      this.lastEvents.set(result.events);
      let hasDice = false;
      for (const event of result.events) {
        if (event.type === 'dice') {
          hasDice = true;
          this.pushDice(event.value, event.purpose);
        }
      }
      this.error.set(null);

      const previousField: Partial<Record<PlayerId, CardInstance[]>> = {};
      for (const id of preState.playerOrder) {
        previousField[id] = preState.players[id]?.field ?? [];
      }
      const death = buildDeathFx(previousField, result.events, this.deathSeq + 1);
      if (death) this.deathSeq += 1;
      const hpFx = buildHpFx(result.events, this.hpSeq + 1);
      if (hpFx.length > 0) this.hpSeq += hpFx.length;
      const spawn = buildSpawnIds(result.events);
      const hidden = deathHiddenIds(death);

      const fusionEvent = result.events.find(
        (event): event is Extract<GameEvent, { type: 'fusion' }> => event.type === 'fusion',
      );
      if (fusionEvent) {
        this.state.set(result.state);
        this.audio.duckMusic(300);
        this.audio.playSfx('fusion');
        this.fusionFx.set(fusionFxFromEvent(fusionEvent));
        this.animating.set(true);
        this.pauseTurnClock();
        if (this.fusionTimer) clearTimeout(this.fusionTimer);
        this.fusionTimer = setTimeout(() => {
          this.fusionTimer = null;
          this.fusionFx.set(null);
          this.animating.set(false);
          if (spawn.size > 0) this.flashSpawn(spawn);
          this.audio.restoreMusic(900);
          this.syncTurnClock();
          this.maybeScheduleBot();
        }, FUSION_ANIMATION_MS);
        return;
      }

      const curseFx = buildCurseFx(result.events, this.curseSeq + 1);
      if (curseFx) {
        this.curseSeq += 1;
        this.animating.set(true);
        this.pauseTurnClock();
        this.pendingState = result.state;
        this.pendingFx = null;
        this.pendingDeath = death;
        this.pendingHp = hpFx;
        this.pendingSpawn = spawn;
        this.pendingHidden = hidden;
        this.audio.playSfx('curse');
        this.curseFx.set(curseFx);

        const reduced = this.prefersReducedMotion();
        const duration = reduced ? CURSE_FX_REDUCED_MS : CURSE_FX_MS;
        if (this.curseTimer) clearTimeout(this.curseTimer);
        this.curseTimer = setTimeout(() => {
          this.curseTimer = null;
          this.curseFx.set(null);
          this.animating.set(false);
          this.commitBattleResult();
        }, duration);
        return;
      }

      const hasDamage = result.events.some((event) => event.type === 'damage');
      let battleFx: BattleFx | null = null;
      if ((hasDamage || forceFx) && preState.pendingAttack) {
        battleFx = buildBattleFx(preState, result.events, kind, this.fxSeq + 1);
        if (battleFx) this.fxSeq += 1;
      }

      // Si el resultado trae un dado, la mesa no se resuelve hasta que la
      // puntuación sea visible. Se bloquea el input y se pausa el reloj.
      if (hasDice) {
        this.animating.set(true);
        this.pauseTurnClock();
        this.pendingState = result.state;
        this.pendingFx = battleFx;
        this.pendingDeath = death;
        this.pendingHp = hpFx;
        this.pendingSpawn = spawn;
        this.pendingHidden = hidden;

        if (this.diceTimer) clearTimeout(this.diceTimer);
        this.diceTimer = setTimeout(() => {
          this.diceTimer = null;
          this.resolveAfterDice();
        }, diceSettleMs(this.prefersReducedMotion()));
        return;
      }

      this.applyResolution(result.state, battleFx, death, hpFx, spawn, hidden);
    } catch (error) {
      const message = error instanceof Error ? error.message : this.i18n.t('error.invalidAction');
      this.error.set(message);
      if (this.errorTimer) clearTimeout(this.errorTimer);
      this.errorTimer = setTimeout(() => this.error.set(null), 3200);
    }
  }

  private resolveAfterDice(): void {
    const nextState = this.pendingState;
    const battleFx = this.pendingFx;
    const death = this.pendingDeath;
    const hpFx = this.pendingHp;
    const spawn = this.pendingSpawn;
    const hidden = this.pendingHidden;

    this.pendingState = null;
    this.pendingFx = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();

    if (!nextState) {
      this.animating.set(false);
      this.syncTurnClock();
      this.maybeAutoRoll();
      this.maybeScheduleBot();
      return;
    }

    // El dado ya aterrizó: se desbloquea para que el FX, si lo hay, vuelva a
    // tomar el control de la animación.
    this.animating.set(false);
    this.applyResolution(nextState, battleFx, death, hpFx, spawn, hidden);
  }

  private applyResolution(
    nextState: GameState,
    battleFx: BattleFx | null,
    death: DeathFx | null,
    hpFx: HpFx[],
    spawn: ReadonlySet<string>,
    hidden: ReadonlySet<string>,
  ): void {
    playGameEvents(this.audio, this.lastEvents(), {
      viewerId: this.mode() === 'bot' ? 'P1' : null,
      attackElement: battleFx?.sourceElement ?? null,
    });
    this.enqueueResultFx(this.lastEvents(), nextState);
    this.enqueueModifierAnnouncement(this.lastEvents());

    if (battleFx) {
      this.fx.set(battleFx);
      this.animating.set(true);
      this.pauseTurnClock();
      this.pendingState = nextState;
      this.pendingFx = null;
      this.pendingDeath = death;
      this.pendingHp = hpFx;
      this.pendingSpawn = spawn;
      this.pendingHidden = hidden;

      const reduced = this.prefersReducedMotion();
      const commitMs = reduced ? FX_REDUCED_COMMIT_MS : FX_COMMIT_MS;
      const clearMs = reduced ? FX_REDUCED_CLEAR_MS : FX_CLEAR_MS;

      this.commitTimer = setTimeout(() => {
        this.commitBattleResult();
        this.commitTimer = null;
      }, commitMs);
      this.clearFxTimer = setTimeout(() => {
        this.fx.set(null);
        this.clearFxTimer = null;
      }, clearMs);
      return;
    }

    if (death) {
      // La mesa no se actualiza hasta que el rayo golpea la barra de vida.
      this.startDeathPhase(death, hpFx, spawn, nextState);
      return;
    }

    if (hidden.size > 0) this.hiddenIds.set(hidden);
    this.armBattleIntroIfNeeded(nextState);
    this.state.set(nextState);

    if (hpFx.length > 0) {
      this.startHpPhase(hpFx, spawn);
    } else {
      if (spawn.size > 0) this.flashSpawn(spawn);
      this.syncTurnClock();
      this.maybeAutoRoll();
      this.maybeScheduleBot();
    }
  }

  private commitBattleResult(): void {
    const state = this.pendingState;
    const death = this.pendingDeath;
    const hpFx = this.pendingHp;
    const spawn = this.pendingSpawn;
    const hidden = this.pendingHidden;

    this.pendingState = null;
    this.pendingFx = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();

    if (death) {
      this.startDeathPhase(death, hpFx, spawn, state);
      return;
    }

    if (hidden.size > 0) this.hiddenIds.set(hidden);
    if (state) this.state.set(state);

    if (hpFx.length > 0) {
      this.startHpPhase(hpFx, spawn);
    } else {
      this.animating.set(false);
      if (spawn.size > 0) this.flashSpawn(spawn);
      this.syncTurnClock();
      this.maybeAutoRoll();
      this.maybeScheduleBot();
    }
  }

  private startDeathPhase(
    death: DeathFx,
    hpFx: HpFx[],
    spawn: ReadonlySet<string>,
    nextState: GameState | null,
  ): void {
    this.pauseTurnClock();
    const hidden = deathHiddenIds(death);
    const visibleSpawn = new Set([...spawn].filter((id) => !hidden.has(id)));
    const postSpawn = new Set([...spawn].filter((id) => hidden.has(id)));

    // Oculta la carta que muere/sale y su reemplazo mientras dura el efecto.
    if (hidden.size > 0) this.hiddenIds.set(hidden);
    this.pendingDeathState = nextState;
    this.deathFx.set(death);
    if (hpFx.length > 0) this.hpFx.set(hpFx);
    this.animating.set(true);

    const reduced = this.prefersReducedMotion();
    const duration = deathDuration(reduced);
    const hitDelay = deathHitDelay(reduced);

    this.deathHitTimer = setTimeout(() => {
      this.deathHitTimer = null;
      // Impacto del rayo: baja la vida y actualiza la mesa.
      const pending = this.pendingDeathState;
      this.pendingDeathState = null;
      if (pending) this.state.set(pending);
      if (visibleSpawn.size > 0) this.flashSpawn(visibleSpawn);
    }, hitDelay);

    this.postTimer = setTimeout(() => {
      this.finishPostFx(postSpawn);
      this.postTimer = null;
    }, duration);
  }

  private startHpPhase(hpFx: HpFx[], spawn: ReadonlySet<string>): void {
    this.pauseTurnClock();
    if (spawn.size > 0) this.flashSpawn(spawn);
    this.hpFx.set(hpFx);
    this.animating.set(true);
    const reduced = this.prefersReducedMotion();
    const duration = reduced ? HP_REDUCED_MS : HP_MS;

    this.postTimer = setTimeout(() => {
      this.finishPostFx(new Set());
      this.postTimer = null;
    }, duration);
  }

  private finishPostFx(spawn: ReadonlySet<string>): void {
    this.deathFx.set(null);
    this.hpFx.set([]);
    this.hiddenIds.set(new Set());
    this.animating.set(false);
    this.pendingDeathState = null;
    if (spawn.size > 0) this.flashSpawn(spawn);
    this.syncTurnClock();
    this.maybeAutoRoll();
    this.maybeScheduleBot();
  }

  /** Lanza solo los dados que no requieren decisión (contraataque o repetición). */
  private maybeAutoRoll(): void {
    if (this.animating() || this.resultFx() || this.modifierAnnouncement()) return;
    const state = this.state();
    const pending = state?.pendingAttack;
    if (!state || !pending) return;
    if (
      pending.stage !== 'COUNTER' &&
      pending.stage !== 'REROLL' &&
      pending.stage !== 'CURSE'
    ) {
      return;
    }

    const key = `${state.turnNumber}:${pending.stage}:${pending.attackerInstanceId}:${pending.targetInstanceId}`;
    if (key === this.lastAutoRollKey) return;
    this.lastAutoRollKey = key;
    this.rollCurrent();
  }

  private flashSpawn(ids: ReadonlySet<string>): void {
    this.spawnIds.set(ids);
    if (this.spawnTimer) clearTimeout(this.spawnTimer);
    this.spawnTimer = setTimeout(() => {
      this.spawnIds.set(new Set());
      this.spawnTimer = null;
    }, SPAWN_MS);
  }

  private syncTurnClock(): void {
    const state = this.state();
    if (!state || state.phase !== 'PLAY') {
      this.stopTurnClock();
      return;
    }

    if (this.resultFx() || this.modifierAnnouncement() || this.pendingModifierAnnouncement) {
      this.pauseTurnClock();
      return;
    }

    const duration = turnDurationForState(state);
    this.turnDurationMs.set(duration);
    if (this.turnRemainingMs > duration) {
      this.turnRemainingMs = duration;
      this.updateTurnDeadline();
    }

    if (this.mode() === 'bot' && state.activePlayer !== 'P1') {
      // Los bots deciden en milisegundos; no deben perder por tiempo.
      this.pauseTurnClock();
      return;
    }

    if (this.animating()) {
      this.pauseTurnClock();
      return;
    }

    const key = `${state.activePlayer}:${state.turnNumber}`;
    const pending = state.pendingAttack;
    const attackDeclared =
      Boolean(pending) && pending?.stage === 'ROLL' && pending.roll === null;

    if (pending && !attackDeclared) {
      // El dado ya se tiró: no corre hasta el turno del rival.
      this.pauseTurnClock();
      return;
    }

    if (key !== this.turnClockKey) {
      this.startTurnClock(duration);
      return;
    }

    this.ensureTurnClock();
  }

  private startTurnClock(durationMs: number): void {
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.turnClockKey = `${this.state()?.activePlayer}:${this.state()?.turnNumber}`;
    this.turnRemainingMs = durationMs;
    this.turnClockRunning = true;
    const delay = Math.max(0, this.turnHoldUntil - Date.now());
    this.turnDeadline.set(Date.now() + delay + durationMs);
    this.turnTimer = setTimeout(() => this.handleTurnTimeout(), delay + durationMs);
  }

  /** Mantiene el reloj a plena duración mientras se reproduce la intro. */
  private armBattleIntroIfNeeded(nextState: GameState): void {
    const previous = this.state();
    if (!previous || previous.phase === 'PLAY' || nextState.phase !== 'PLAY') return;

    this.turnHoldUntil = Date.now() + BATTLE_INTRO_MS;
    if (this.introTimer) clearTimeout(this.introTimer);
    this.introTimer = setTimeout(() => {
      this.introTimer = null;
      this.turnHoldUntil = 0;
      this.syncTurnClock();
      this.maybeScheduleBot();
    }, BATTLE_INTRO_MS);
  }

  private findFieldElement(state: GameState, instanceId: string): Element | null {
    for (const playerId of state.playerOrder) {
      const card = state.players[playerId]?.field.find(
        (candidate) => candidate.instanceId === instanceId,
      );
      if (card) return card.definition.element;
    }
    return null;
  }

  private enqueueResultFx(events: readonly GameEvent[], state: GameState): void {
    const items = resultFxFromEvents(events, state.players, this.resultSeq);
    if (items.length === 0) return;
    this.resultSeq = items[items.length - 1]!.id;
    this.resultQueue.push(...items);
    this.playNextResultFx();
  }

  private playNextResultFx(): void {
    if (this.resultFx() || this.resultQueue.length === 0) return;
    const next = this.resultQueue.shift()!;
    this.resultFx.set(next);
    this.pauseTurnClock();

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
      this.syncTurnClock();
      this.maybeAutoRoll();
      this.maybeScheduleBot();
    }, duration);
  }

  private enqueueModifierAnnouncement(events: readonly GameEvent[]): void {
    const modifier = modifierFromEvents(events);
    if (!modifier || this.modifierAnnounced === modifier) return;
    this.modifierAnnounced = modifier;
    this.pendingModifierAnnouncement = modifier;
    this.playNextModifierAnnouncement();
  }

  /** Muestra el anuncio después de la cinemática de derrota y pausa la acción local. */
  private playNextModifierAnnouncement(): void {
    const modifier = this.pendingModifierAnnouncement;
    if (!modifier || this.modifierAnnouncement() || this.resultFx()) return;
    this.pendingModifierAnnouncement = null;
    this.modifierAnnouncement.set(modifier);
    this.audio.playSfx('sudden-death');
    this.pauseTurnClock();
    if (this.modifierTimer) clearTimeout(this.modifierTimer);
    this.modifierTimer = setTimeout(() => {
      this.modifierTimer = null;
      this.modifierAnnouncement.set(null);
      this.syncTurnClock();
      this.maybeAutoRoll();
      this.maybeScheduleBot();
    }, MODIFIER_ANNOUNCEMENT_MS);
  }

  private pauseTurnClock(): void {
    if (this.turnClockRunning && this.turnDeadline() !== null) {
      this.turnRemainingMs = Math.max(0, (this.turnDeadline() ?? Date.now()) - Date.now());
    }
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    this.turnClockRunning = false;
    this.turnDeadline.set(null);
  }

  private ensureTurnClock(): void {
    if (this.turnClockRunning) return;
    if (this.turnRemainingMs <= 0) {
      this.handleTurnTimeout();
      return;
    }
    this.turnClockRunning = true;
    this.turnDeadline.set(Date.now() + this.turnRemainingMs);
    this.turnTimer = setTimeout(() => this.handleTurnTimeout(), this.turnRemainingMs);
  }

  private updateTurnDeadline(): void {
    if (!this.turnClockRunning) return;
    if (this.turnTimer) clearTimeout(this.turnTimer);
    this.turnDeadline.set(Date.now() + this.turnRemainingMs);
    this.turnTimer = setTimeout(() => this.handleTurnTimeout(), this.turnRemainingMs);
  }

  private handleTurnTimeout(): void {
    this.turnTimer = null;
    this.turnClockRunning = false;
    this.turnDeadline.set(null);
    const state = this.state();
    if (!state || state.phase !== 'PLAY') return;
    if (this.mode() === 'bot' && state.activePlayer !== 'P1') return;
    const pending = state.pendingAttack;
    if (pending && !(pending.stage === 'ROLL' && pending.roll === null)) return;
    this.run(() => passTurn(this.requireState()));
  }

  private stopTurnClock(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    this.turnClockRunning = false;
    this.turnRemainingMs = 0;
    this.turnClockKey = '';
    this.turnDeadline.set(null);
  }

  private cancelAnimation(): void {
    for (const timer of [
      this.diceTimer,
      this.commitTimer,
      this.clearFxTimer,
      this.deathHitTimer,
      this.postTimer,
      this.spawnTimer,
      this.errorTimer,
      this.fusionTimer,
      this.curseTimer,
      this.botTimer,
      this.introTimer,
      this.resultTimer,
      this.modifierTimer,
    ]) {
      if (timer) clearTimeout(timer);
    }
    this.diceTimer = null;
    this.commitTimer = null;
    this.clearFxTimer = null;
    this.deathHitTimer = null;
    this.postTimer = null;
    this.spawnTimer = null;
    this.errorTimer = null;
    this.fusionTimer = null;
    this.curseTimer = null;
    this.botTimer = null;
    this.introTimer = null;
    this.resultTimer = null;
    this.modifierTimer = null;
    this.turnHoldUntil = 0;
    this.resultQueue = [];
    this.resultSeq = 0;
    this.resultFx.set(null);
    this.pendingModifierAnnouncement = null;
    this.modifierAnnounced = null;
    this.modifierAnnouncement.set(null);
    this.botThinking.set(false);
    this.botIntent.set(null);
    this.botActor.set(null);
    this.pendingBotAction = null;
    this.fusionFx.set(null);
    this.curseFx.set(null);
    this.pendingState = null;
    this.pendingDeathState = null;
    this.pendingFx = null;
    this.pendingDeath = null;
    this.pendingHp = [];
    this.pendingSpawn = new Set();
    this.pendingHidden = new Set();
    this.lastAutoRollKey = '';
    this.fx.set(null);
    this.deathFx.set(null);
    this.hpFx.set([]);
    this.hiddenIds.set(new Set());
    this.spawnIds.set(new Set());
    this.animating.set(false);
    this.stopTurnClock();
  }

  private pushDice(value: number, purpose: DicePurpose): void {
    this.diceSeq += 1;
    this.dice.set({
      value,
      purpose,
      seq: this.diceSeq,
      id: `dice-${this.diceSeq}`,
    });
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}

import { computed, Injectable, signal } from '@angular/core';
import type {
  AbilityTarget,
  ActionResult,
  GameEvent,
  GameState,
  PlayerId,
} from '@shared/models/game-state.model';
import {
  activateActiveAbility,
  createGame,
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
} from '@shared/index';
import type { DicePurpose } from '../shared/components/dice-roller.component';
import { buildBattleFx, type BattleFx, type BattleFxKind } from './battle-fx';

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

@Injectable({ providedIn: 'root' })
export class LocalGameService {
  readonly state = signal<GameState | null>(null);
  readonly dice = signal<DiceState | null>(null);
  readonly error = signal<string | null>(null);
  readonly lastEvents = signal<GameEvent[]>([]);
  readonly fx = signal<BattleFx | null>(null);
  readonly animating = signal(false);

  readonly prompt = computed(() => {
    const state = this.state();
    return state ? getAttackPrompt(state) : null;
  });

  readonly isMyTurn = computed(() => this.state()?.phase === 'COMBAT');

  private diceSeq = 0;
  private fxSeq = 0;
  private errorTimer: ReturnType<typeof setTimeout> | null = null;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private clearFxTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingState: GameState | null = null;

  startGame(p1Name: string, p2Name: string): void {
    this.cancelAnimation();
    this.diceSeq = 0;
    this.fxSeq = 0;
    this.dice.set(null);
    this.error.set(null);
    this.lastEvents.set([]);
    this.state.set(createGame({ p1Name, p2Name }));
  }

  reset(): void {
    this.cancelAnimation();
    this.state.set(null);
    this.dice.set(null);
    this.error.set(null);
    this.lastEvents.set([]);
  }

  mulligan(playerId: PlayerId, instanceIds: string[]): void {
    this.run(() => mulligan(this.requireState(), playerId, instanceIds));
  }

  skipMulligan(playerId: PlayerId): void {
    this.run(() => mulligan(this.requireState(), playerId, []));
  }

  deploy(playerId: PlayerId, instanceIds: string[]): void {
    this.run(() => deploy(this.requireState(), playerId, instanceIds));
  }

  rollInitiative(): void {
    this.run(() => rollInitiative(this.requireState()));
  }

  attack(attackerInstanceId: string, targetInstanceId: string | null): void {
    this.run(() => declareAttack(this.requireState(), attackerInstanceId, targetInstanceId));
  }

  respond(accept: boolean): void {
    const state = this.requireState();
    const kind: BattleFxKind = state.pendingAttack?.stage === 'ON_KILL' ? 'direct' : 'attack';
    this.run(() => respondToPrompt(state, accept), kind);
  }

  rollCurrent(): void {
    const state = this.requireState();
    const stage = state.pendingAttack?.stage;
    if (stage === 'ROLL') this.run(() => rollAttack(state), 'attack');
    else if (stage === 'REROLL') this.run(() => resolveReroll(state), 'attack');
    else if (stage === 'COUNTER') this.run(() => rollCounter(state), 'counter', true);
    else this.run(() => respondToPrompt(state, true), 'attack');
  }

  nextRound(): void {
    this.run(() => nextRound(this.requireState()));
  }

  activateAbility(instanceId: string, target: AbilityTarget): void {
    this.run(() => activateActiveAbility(this.requireState(), instanceId, target));
  }

  clearError(): void {
    this.error.set(null);
  }

  private requireState(): GameState {
    const state = this.state();
    if (!state) throw new Error('No hay ninguna partida en curso.');
    return state;
  }

  private run(
    action: () => ActionResult,
    kind: BattleFxKind = 'attack',
    forceFx = false,
  ): void {
    if (this.animating()) return;

    const preState = this.requireState();
    try {
      const result = action();
      this.lastEvents.set(result.events);
      for (const event of result.events) {
        if (event.type === 'dice') {
          this.pushDice(event.value, event.purpose);
        }
      }
      this.error.set(null);

      const hasDamage = result.events.some((event) => event.type === 'damage');
      if ((hasDamage || forceFx) && preState.pendingAttack) {
        const effect = buildBattleFx(preState, result.events, kind, this.fxSeq + 1);
        if (effect) {
          this.fxSeq += 1;
          this.startAnimation(result.state, effect);
          return;
        }
      }

      this.state.set(result.state);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Acción no válida.';
      this.error.set(message);
      if (this.errorTimer) clearTimeout(this.errorTimer);
      this.errorTimer = setTimeout(() => this.error.set(null), 3200);
    }
  }

  private startAnimation(state: GameState, effect: BattleFx): void {
    this.fx.set(effect);
    this.animating.set(true);
    this.pendingState = state;

    const reduced = this.prefersReducedMotion();
    const commitMs = reduced ? FX_REDUCED_COMMIT_MS : FX_COMMIT_MS;
    const clearMs = reduced ? FX_REDUCED_CLEAR_MS : FX_CLEAR_MS;

    this.commitTimer = setTimeout(() => {
      if (this.pendingState) this.state.set(this.pendingState);
      this.pendingState = null;
      this.animating.set(false);
      this.commitTimer = null;
    }, commitMs);

    this.clearFxTimer = setTimeout(() => {
      this.fx.set(null);
      this.clearFxTimer = null;
    }, clearMs);
  }

  private cancelAnimation(): void {
    if (this.commitTimer) clearTimeout(this.commitTimer);
    if (this.clearFxTimer) clearTimeout(this.clearFxTimer);
    if (this.errorTimer) clearTimeout(this.errorTimer);
    this.commitTimer = null;
    this.clearFxTimer = null;
    this.errorTimer = null;
    this.pendingState = null;
    this.fx.set(null);
    this.animating.set(false);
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

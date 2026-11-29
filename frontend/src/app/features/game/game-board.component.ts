import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, GameState, PlayerId } from '@shared/models/game-state.model';
import { getCardDefinition } from '@shared/data/cards.catalog';
import { hasEffect } from '@shared/engine/abilities';
import { LocalGameService } from '../../core/local-game.service';
import { BattleFxComponent } from '../../shared/components/battle-fx.component';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { CombatLogComponent } from '../../shared/components/combat-log.component';
import { DiceRollerComponent } from '../../shared/components/dice-roller.component';
import { PrivacyScreenComponent } from '../../shared/components/privacy-screen.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { PreparationComponent } from './preparation.component';
import { PlayerPanelComponent } from './player-panel.component';

interface AbilityPicker {
  ownerId: PlayerId;
  instanceId: string;
}

@Component({
  selector: 'app-game-board',
  standalone: true,
  imports: [
    BattleFxComponent,
    CardInspectComponent,
    CombatLogComponent,
    DiceRollerComponent,
    PrivacyScreenComponent,
    RulesModalComponent,
    PreparationComponent,
    PlayerPanelComponent,
  ],
  templateUrl: './game-board.component.html',
})
export class GameBoardComponent {
  private readonly game = inject(LocalGameService);
  private readonly router = inject(Router);

  readonly state = this.game.state;
  readonly dice = this.game.dice;
  readonly prompt = this.game.prompt;
  readonly error = this.game.error;
  readonly animating = this.game.animating;
  readonly battleFx = this.game.fx;

  readonly privacyFor = signal<PlayerId | null>(null);
  readonly preparing = signal<PlayerId>('P1');
  readonly selectedAttackerId = signal<string | null>(null);
  readonly inspectCard = signal<CardInstance | null>(null);
  readonly logOpen = signal(false);
  readonly rulesOpen = signal(false);
  readonly picker = signal<AbilityPicker | null>(null);

  readonly round = computed(() => this.state()?.round ?? 1);
  readonly phase = computed(() => this.state()?.phase ?? 'PREPARE');
  readonly currentAttacker = computed(() => this.state()?.currentAttacker ?? null);
  readonly diceValue = computed(() => this.dice()?.value ?? null);
  readonly dicePurpose = computed<'attack' | 'counter' | 'initiative' | 'reroll'>(
    () => this.dice()?.purpose ?? 'attack',
  );
  readonly diceSeq = computed(() => this.dice()?.seq ?? 0);

  readonly selectedAttacker = computed<CardInstance | null>(() => {
    const state = this.state();
    const selectedId = this.selectedAttackerId();
    if (!state || !selectedId || state.phase !== 'COMBAT' || state.pendingAttack) return null;
    const owner = this.findOwner(state, selectedId);
    if (!owner || owner.playerId !== state.currentAttacker) return null;
    if (owner.card.currentHp <= 0 || owner.card.attackedThisRound) return null;
    return owner.card;
  });

  readonly selectedId = computed(() => this.selectedAttacker()?.instanceId ?? null);

  readonly targetableIds = computed<ReadonlySet<string>>(() => {
    const state = this.state();
    const attacker = this.selectedAttacker();
    if (!state || !attacker || state.phase !== 'COMBAT' || state.pendingAttack) {
      return new Set<string>();
    }
    const defenderId = this.opponent(state.currentAttacker);
    const defender = state.players[defenderId];
    const alive = defender.field.filter((card) => card.currentHp > 0);
    const result = new Set<string>();
    const firstAttack = state.players[this.attackerId(state)].attacksThisRound === 0;
    for (const card of alive) {
      const onlyTarget = alive.length === 1;
      if (!onlyTarget && firstAttack && hasEffect(card, 'untargetableFirst')) continue;
      result.add(card.instanceId);
    }
    return result;
  });

  readonly canDirectAttack = computed(() => {
    const state = this.state();
    const attacker = this.selectedAttacker();
    if (!state || !attacker || state.phase !== 'COMBAT' || state.pendingAttack) return false;
    const defender = state.players[this.opponent(state.currentAttacker)];
    return defender.field.every((card) => card.currentHp <= 0);
  });

  readonly pickerData = computed(() => {
    const pick = this.picker();
    const state = this.state();
    if (!pick || !state) return null;
    const owner = state.players[pick.ownerId];
    const card = owner.field.find((candidate) => candidate.instanceId === pick.instanceId);
    if (!card) return null;
    const definition = getCardDefinition(card.cardId);
    const allies = owner.field.filter(
      (candidate) =>
        candidate.currentHp > 0 &&
        candidate.instanceId !== card.instanceId &&
        candidate.currentHp < candidate.maxHp,
    );
    return {
      ownerId: pick.ownerId,
      ownerName: owner.name,
      card,
      definition,
      allies,
      ownerHp: owner.hp,
    };
  });

  constructor() {
    const state = this.game.state();
    if (!state) {
      void this.router.navigate(['/']);
      return;
    }
    if (state.phase === 'PREPARE') {
      const first = state.players.P1.ready ? 'P2' : 'P1';
      this.preparing.set(first);
      this.privacyFor.set(first);
    }
  }

  protected playerName(id: PlayerId): string {
    return this.state()?.players[id].name ?? (id === 'P1' ? 'Jugador 1' : 'Jugador 2');
  }

  protected cardName(card: CardInstance): string {
    return getCardDefinition(card.cardId).name;
  }

  protected promptCardName(prompt: AttackPrompt): string {
    return 'cardName' in prompt ? prompt.cardName : '';
  }

  protected promptAbilityName(prompt: AttackPrompt): string {
    return 'abilityName' in prompt ? prompt.abilityName : '';
  }

  protected promptAbilityText(prompt: AttackPrompt): string {
    return 'abilityText' in prompt ? prompt.abilityText : '';
  }

  protected opponent(id: PlayerId | null): PlayerId {
    return id === 'P2' ? 'P1' : 'P2';
  }

  protected phaseLabel(): string {
    switch (this.phase()) {
      case 'PREPARE':
        return 'Preparación';
      case 'REVEAL':
        return 'Revelación';
      case 'INITIATIVE_TIE':
        return 'Desempate';
      case 'COMBAT':
        return 'Combate';
      case 'ROUND_END':
        return 'Fin de ronda';
      case 'GAME_OVER':
        return 'Fin de partida';
      default:
        return '';
    }
  }

  protected winnerName(): string {
    const state = this.state();
    if (!state || !state.winner) return '';
    return state.winner === 'draw' ? 'Empate' : state.players[state.winner].name;
  }

  protected onPrivacyContinue(): void {
    this.privacyFor.set(null);
  }

  protected onMulligan(instanceIds: string[]): void {
    this.game.mulligan(this.preparing(), instanceIds);
  }

  protected onSkipMulligan(): void {
    this.game.skipMulligan(this.preparing());
  }

  protected onDeploy(instanceIds: string[]): void {
    const playerId = this.preparing();
    this.game.deploy(playerId, instanceIds);
    if (this.game.error()) return;
    const state = this.game.state();
    if (!state) return;
    if (state.phase === 'PREPARE') {
      const next: PlayerId = playerId === 'P1' ? 'P2' : 'P1';
      this.preparing.set(next);
      this.privacyFor.set(next);
    } else {
      this.privacyFor.set(null);
      this.selectedAttackerId.set(null);
    }
  }

  protected rollInitiative(): void {
    if (this.animating()) return;
    this.game.rollInitiative();
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating()) return;
    const state = this.state();
    if (!state || state.phase !== 'COMBAT' || state.pendingAttack) return;
    if (ownerId === state.currentAttacker) {
      if (card.currentHp <= 0 || card.attackedThisRound) return;
      this.selectedAttackerId.set(this.selectedAttackerId() === card.instanceId ? null : card.instanceId);
      return;
    }
    if (!this.targetableIds().has(card.instanceId)) return;
    const attacker = this.selectedAttacker();
    if (!attacker) return;
    this.game.attack(attacker.instanceId, card.instanceId);
    this.selectedAttackerId.set(null);
  }

  protected attackDirectly(): void {
    if (this.animating()) return;
    const attacker = this.selectedAttacker();
    if (!attacker) return;
    this.game.attack(attacker.instanceId, null);
    this.selectedAttackerId.set(null);
  }

  protected rollCurrent(): void {
    if (this.animating()) return;
    this.game.rollCurrent();
  }

  protected respond(accept: boolean): void {
    if (this.animating()) return;
    this.game.respond(accept);
  }

  protected openPicker(ownerId: PlayerId, card: CardInstance): void {
    this.picker.set({ ownerId, instanceId: card.instanceId });
  }

  protected closePicker(): void {
    this.picker.set(null);
  }

  protected activateFromPicker(target: AbilityTarget): void {
    if (this.animating()) return;
    const data = this.pickerData();
    if (!data) return;
    this.game.activateAbility(data.card.instanceId, target);
    if (!this.game.error()) this.picker.set(null);
  }

  protected nextRound(): void {
    if (this.animating()) return;
    this.game.nextRound();
    if (this.game.error()) return;
    this.selectedAttackerId.set(null);
    this.preparing.set('P1');
    this.privacyFor.set('P1');
  }

  protected revancha(): void {
    const state = this.state();
    if (!state) return;
    this.logOpen.set(false);
    this.rulesOpen.set(false);
    this.picker.set(null);
    this.game.startGame(state.players.P1.name, state.players.P2.name);
    this.selectedAttackerId.set(null);
    this.preparing.set('P1');
    this.privacyFor.set('P1');
  }

  protected exitGame(): void {
    this.logOpen.set(false);
    this.rulesOpen.set(false);
    this.picker.set(null);
    this.game.reset();
    void this.router.navigate(['/']);
  }

  private attackerId(state: GameState): PlayerId {
    return state.currentAttacker ?? 'P1';
  }

  private findOwner(
    state: GameState,
    instanceId: string,
  ): { playerId: PlayerId; card: CardInstance } | null {
    for (const playerId of ['P1', 'P2'] as const) {
      const card = state.players[playerId].field.find(
        (candidate) => candidate.instanceId === instanceId,
      );
      if (card) return { playerId, card };
    }
    return null;
  }
}

import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, PlayerId } from '@shared/models/game-state.model';
import type { PlayerView } from '@shared/online/view';
import { getCardDefinition } from '@shared/data/cards.catalog';
import { hasEffect } from '@shared/engine/abilities';
import { OnlineGameService } from '../../core/online-game.service';
import { BattleFxComponent } from '../../shared/components/battle-fx.component';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { CombatLogComponent } from '../../shared/components/combat-log.component';
import { DiceRollerComponent } from '../../shared/components/dice-roller.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { PreparationComponent } from '../game/preparation.component';
import { PlayerPanelComponent } from '../game/player-panel.component';

interface AbilityPicker {
  instanceId: string;
}

@Component({
  selector: 'app-online-game-board',
  standalone: true,
  imports: [
    BattleFxComponent,
    CardInspectComponent,
    CombatLogComponent,
    DiceRollerComponent,
    RulesModalComponent,
    PreparationComponent,
    PlayerPanelComponent,
  ],
  templateUrl: './online-game-board.component.html',
})
export class OnlineGameBoardComponent {
  protected readonly game = inject(OnlineGameService);
  private readonly router = inject(Router);

  readonly view = this.game.view;
  readonly room = this.game.room;
  readonly prompt = this.game.prompt;
  readonly dice = this.game.dice;
  readonly fx = this.game.fx;
  readonly animating = this.game.animating;
  readonly error = this.game.error;

  readonly restoring = signal(false);
  readonly selectedAttackerId = signal<string | null>(null);
  readonly inspectCard = signal<CardInstance | null>(null);
  readonly logOpen = signal(false);
  readonly rulesOpen = signal(false);
  readonly picker = signal<AbilityPicker | null>(null);
  readonly copied = signal(false);

  readonly me = computed<PlayerView | null>(() => {
    const view = this.view();
    return view ? view.players[view.viewerId] : null;
  });

  readonly rival = computed<PlayerView | null>(() => {
    const view = this.view();
    if (!view) return null;
    return view.players[view.viewerId === 'P1' ? 'P2' : 'P1'];
  });

  readonly phase = computed(() => this.view()?.phase ?? 'PREPARE');
  readonly round = computed(() => this.view()?.round ?? 1);
  readonly currentAttacker = computed(() => this.view()?.currentAttacker ?? null);
  readonly viewerId = computed(() => this.view()?.viewerId ?? null);
  readonly pending = computed(() => Boolean(this.view()?.pendingAttack));

  readonly rivalConnected = computed(() => {
    const rival = this.rival();
    const room = this.room();
    if (!rival || !room) return true;
    return room.players.find((player) => player.id === rival.id)?.connected ?? true;
  });

  readonly isMyTurn = computed(() => {
    const view = this.view();
    return Boolean(
      view &&
        view.phase === 'COMBAT' &&
        !view.pendingAttack &&
        view.currentAttacker === view.viewerId,
    );
  });

  readonly selectedAttacker = computed<CardInstance | null>(() => {
    const view = this.view();
    const me = this.me();
    const selectedId = this.selectedAttackerId();
    if (!view || !me || !selectedId || view.phase !== 'COMBAT' || view.pendingAttack) return null;
    if (view.currentAttacker !== view.viewerId) return null;
    const card = me.field.find((candidate) => candidate.instanceId === selectedId);
    if (!card || card.currentHp <= 0 || card.attackedThisRound) return null;
    return card;
  });

  readonly selectedId = computed(() => this.selectedAttacker()?.instanceId ?? null);

  readonly targetableIds = computed<ReadonlySet<string>>(() => {
    const view = this.view();
    const me = this.me();
    const rival = this.rival();
    const attacker = this.selectedAttacker();
    if (!view || !me || !rival || !attacker || view.phase !== 'COMBAT' || view.pendingAttack) {
      return new Set<string>();
    }
    const alive = rival.field.filter((card) => card.currentHp > 0);
    const result = new Set<string>();
    const firstAttack = me.attacksThisRound === 0;
    for (const card of alive) {
      const onlyTarget = alive.length === 1;
      if (!onlyTarget && firstAttack && hasEffect(card, 'untargetableFirst')) continue;
      result.add(card.instanceId);
    }
    return result;
  });

  readonly canDirectAttack = computed(() => {
    const view = this.view();
    const rival = this.rival();
    const attacker = this.selectedAttacker();
    if (!view || !rival || !attacker || view.phase !== 'COMBAT' || view.pendingAttack) {
      return false;
    }
    return rival.field.every((card) => card.currentHp <= 0);
  });

  readonly promptForMe = computed(() => {
    const prompt = this.prompt();
    const view = this.view();
    return Boolean(prompt && view && prompt.playerId === view.viewerId);
  });

  readonly waitingForRival = computed(() => {
    const view = this.view();
    const me = this.me();
    return Boolean(view && view.phase === 'PREPARE' && me?.ready);
  });

  readonly pickerData = computed(() => {
    const pick = this.picker();
    const me = this.me();
    if (!pick || !me) return null;
    const card = me.field.find((candidate) => candidate.instanceId === pick.instanceId);
    if (!card) return null;
    const definition = getCardDefinition(card.cardId);
    const allies = me.field.filter(
      (candidate) =>
        candidate.currentHp > 0 &&
        candidate.instanceId !== card.instanceId &&
        candidate.currentHp < candidate.maxHp,
    );
    return {
      card,
      definition,
      allies,
      ownerName: me.name,
      ownerHp: me.hp,
    };
  });

  readonly rematchVotes = computed(() => this.room()?.rematchVotes ?? []);
  readonly hasVotedRematch = computed(() => {
    const view = this.view();
    return Boolean(view && this.rematchVotes().includes(view.viewerId));
  });

  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.game.connect();
    if (!this.game.view()) {
      this.restoring.set(true);
      void this.game.restoreSession().finally(() => {
        this.restoring.set(false);
        if (!this.game.view()) void this.router.navigate(['/online']);
      });
    }

    effect(() => {
      const room = this.game.room();
      const view = this.game.view();
      if (this.restoring()) return;
      if (!room && !view) {
        void this.router.navigate(['/online']);
        return;
      }
      if (room?.status === 'WAITING') {
        void this.router.navigate(['/online']);
      }
    });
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

  protected playerName(id: PlayerId): string {
    return this.view()?.players[id].name ?? (id === 'P1' ? 'Jugador 1' : 'Jugador 2');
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

  protected winnerName(): string {
    const view = this.view();
    if (!view?.winner) return '';
    return view.winner === 'draw' ? 'Empate' : view.players[view.winner].name;
  }

  protected connectionLabel(): string {
    switch (this.game.connection()) {
      case 'online':
        return 'Conectado';
      case 'connecting':
        return 'Conectando…';
      case 'reconnecting':
        return 'Reconectando…';
      default:
        return 'Desconectado';
    }
  }

  protected onMulligan(instanceIds: string[]): void {
    if (this.animating()) return;
    this.game.mulligan(instanceIds);
  }

  protected onSkipMulligan(): void {
    if (this.animating()) return;
    this.game.mulligan([]);
  }

  protected onDeploy(instanceIds: string[]): void {
    if (this.animating()) return;
    this.game.deploy(instanceIds);
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating()) return;
    const view = this.view();
    if (!view || view.phase !== 'COMBAT' || view.pendingAttack) return;
    if (ownerId === view.currentAttacker) {
      if (ownerId !== view.viewerId) return;
      if (card.currentHp <= 0 || card.attackedThisRound) return;
      this.selectedAttackerId.set(
        this.selectedAttackerId() === card.instanceId ? null : card.instanceId,
      );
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

  protected roll(): void {
    if (this.animating()) return;
    this.game.roll();
  }

  protected respond(accept: boolean): void {
    if (this.animating()) return;
    this.game.respond(accept);
  }

  protected openPicker(card: CardInstance): void {
    if (this.animating()) return;
    this.picker.set({ instanceId: card.instanceId });
  }

  protected closePicker(): void {
    this.picker.set(null);
  }

  protected activateFromPicker(target: AbilityTarget): void {
    const data = this.pickerData();
    if (!data || this.animating()) return;
    this.game.activateAbility(data.card.instanceId, target);
    this.picker.set(null);
  }

  protected nextRound(): void {
    if (this.animating()) return;
    this.game.nextRound();
  }

  protected rematch(): void {
    if (this.hasVotedRematch()) return;
    this.game.rematch();
  }

  protected copyCode(): void {
    const code = this.room()?.code;
    if (!code) return;
    const clipboard = navigator.clipboard;
    if (clipboard) void clipboard.writeText(code).catch(() => undefined);
    this.copied.set(true);
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => this.copied.set(false), 1600);
  }

  protected leave(): void {
    this.game.leave();
    void this.router.navigate(['/online']);
  }

  protected goHome(): void {
    this.game.leave();
    void this.router.navigate(['/']);
  }
}

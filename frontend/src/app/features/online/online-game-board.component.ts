import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance, Element } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, PlayerId } from '@shared/models/game-state.model';
import { isSuddenDeathHp } from '@shared/engine/turn-timer';
import { ELEMENT_LABELS, isFrozen, isFusionBase, type StickerId } from '@shared/index';
import type { PlayerView } from '@shared/online/view';
import { OnlineGameService } from '../../core/online-game.service';
import { AttackConfirmComponent } from '../../shared/components/attack-confirm.component';
import { BattleFxComponent } from '../../shared/components/battle-fx.component';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { CombatLogComponent } from '../../shared/components/combat-log.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { CurseFxComponent } from '../../shared/components/curse-fx.component';
import { DeathFxComponent } from '../../shared/components/death-fx.component';
import { DebugMenuComponent, type DebugPlayer } from '../../shared/components/debug-menu.component';
import { DiceRollerComponent } from '../../shared/components/dice-roller.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { SelectionArrowComponent } from '../../shared/components/selection-arrow.component';
import { SoundWaveComponent } from '../../shared/components/sound-wave.component';
import { StickerBubbleComponent } from '../../shared/components/sticker-bubble.component';
import { StickerPickerComponent } from '../../shared/components/sticker-picker.component';
import { TripleClickDirective } from '../../shared/components/triple-click.directive';
import { FusionConfirmComponent } from '../../shared/components/fusion-confirm.component';
import { FusionFxComponent } from '../../shared/components/fusion-fx.component';
import { TurnTimerComponent } from '../../shared/components/turn-timer.component';
import { PreparationComponent } from '../game/preparation.component';
import { PlayerPanelComponent } from '../game/player-panel.component';

interface AbilityPicker {
  instanceId: string;
}

interface PickerTarget {
  label: string;
  target: AbilityTarget;
}

@Component({
  selector: 'app-online-game-board',
  standalone: true,
  imports: [
    AttackConfirmComponent,
    BattleFxComponent,
    CardInspectComponent,
    CombatLogComponent,
    ConfirmDialogComponent,
    CurseFxComponent,
    DeathFxComponent,
    DebugMenuComponent,
    DiceRollerComponent,
    FusionConfirmComponent,
    FusionFxComponent,
    RulesModalComponent,
    SelectionArrowComponent,
    SoundWaveComponent,
    StickerBubbleComponent,
    StickerPickerComponent,
    TripleClickDirective,
    TurnTimerComponent,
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
  readonly fusionFx = this.game.fusionFx;
  readonly curseFx = this.game.curseFx;
  readonly deathFx = this.game.deathFx;
  readonly hpFx = this.game.hpFx;
  readonly hiddenIds = this.game.hiddenIds;
  readonly spawnIds = this.game.spawnIds;
  readonly turnDeadline = this.game.turnDeadline;
  readonly turnDurationMs = this.game.turnDurationMs;
  readonly animating = this.game.animating;
  readonly stickersMuted = this.game.stickersMuted;
  readonly stickerCooldown = this.game.stickerCooldown;
  readonly activeSticker = this.game.activeSticker;

  readonly suddenDeath = computed(() => {
    const view = this.view();
    return Boolean(
      view &&
        view.phase === 'PLAY' &&
        isSuddenDeathHp(view.players.P1.hp, view.players.P2.hp),
    );
  });
  readonly error = this.game.error;

  readonly restoring = signal(false);
  readonly selectedAttackerId = signal<string | null>(null);
  readonly selectedTargetId = signal<string | null>(null);
  readonly selectedSecondaryTargetId = signal<string | null>(null);
  readonly splitMode = signal(false);
  readonly collapseMode = signal(false);
  readonly hoverTargetId = signal<string | null>(null);
  readonly selectedSwap = signal<ReadonlySet<string>>(new Set<string>());
  readonly swapMode = signal(false);
  readonly inspectCard = signal<CardInstance | null>(null);
  readonly logOpen = signal(false);
  readonly rulesOpen = signal(false);
  readonly stickersOpen = signal(false);
  readonly exitConfirm = signal(false);
  readonly debugOpen = signal(false);
  readonly picker = signal<AbilityPicker | null>(null);
  readonly attackConfirm = signal<{
    attacker: CardInstance;
    targets: CardInstance[];
  } | null>(null);
  readonly fusionConfirm = signal<{
    first: CardInstance;
    second: CardInstance;
  } | null>(null);

  readonly debugPlayers = computed<DebugPlayer[]>(() => {
    const view = this.view();
    if (!view) return [];
    return (['P1', 'P2'] as const).map((playerId) => ({
      id: playerId,
      name: view.players[playerId].name,
      hp: view.players[playerId].hp,
      field: view.players[playerId].field,
    }));
  });

  readonly debugEnabled = computed(() => this.room()?.debugTools === true);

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
  readonly turnNumber = computed(() => this.view()?.turnNumber ?? 1);
  readonly activePlayer = computed(() => this.view()?.activePlayer ?? null);
  readonly viewerId = computed(() => this.view()?.viewerId ?? null);
  readonly pending = computed(() => Boolean(this.view()?.pendingAttack));

  /** Texto corto que ocupa el centro de la barra cuando no hay dado. */
  readonly barCenter = computed(() => {
    if (this.animating()) {
      return this.fx() ? 'Resolviendo acción…' : 'Lanzando dado…';
    }
    const view = this.view();
    if (!view) return '';
    if (view.phase === 'INITIATIVE_TIE') return 'Desempate';
    const prompt = this.prompt();
    if (prompt) {
      if (!this.promptForMe()) return `Esperando a ${this.playerName(prompt.playerId)}…`;
      switch (prompt.kind) {
        case 'rollAttack':
          return 'Ataque declarado';
        case 'rollCounter':
          return 'Contraataque';
        case 'rollReroll':
          return 'Torbellino';
        case 'curse':
          return 'Aura de muerte';
        default:
          return 'Defensa';
      }
    }
    if (this.swapMode()) return `Cambio de cartas · ${this.selectedSwap().size}/3`;
    if (this.selectedAttacker()?.chainReady) {
      return 'Encadenación lista · ataca a 3';
    }
    if (this.collapseMode()) {
      return 'Colapso · sacrifica a Isla';
    }
    if (this.splitMode()) {
      const count = (this.selectedTarget() ? 1 : 0) + (this.selectedSecondaryTarget() ? 1 : 0);
      return `Ataque dividido · ${count}/2`;
    }
    if (this.isMyTurn()) {
      const attacker = this.selectedAttacker();
      if (attacker) {
        const target = this.selectedTarget();
        return target
          ? `${attacker.definition.name} → ${target.definition.name}`
          : `Atacante: ${attacker.definition.name}`;
      }
      return 'Tu turno';
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'swap') return 'El rival cambia cartas';
    if (intent?.type === 'attack') {
      return intent.target ? 'El rival apunta a tu carta' : 'El rival elige atacante';
    }
    if (view.activePlayer) return `Turno de ${this.playerName(view.activePlayer)}`;
    return 'Resolviendo…';
  });

  /** Línea corta de ayuda debajo de la barra. */
  readonly barDetail = computed(() => {
    const view = this.view();
    if (!view) return '';
    if (this.animating()) return 'La mesa se actualizará al terminar la animación.';
    if (view.phase === 'INITIATIVE_TIE') return 'El servidor está lanzando el dado de iniciativa.';
    const prompt = this.prompt();
    if (prompt) {
      if (!this.promptForMe()) return 'El resultado llegará automáticamente.';
      switch (prompt.kind) {
        case 'rollAttack':
          return 'El dado de ataque se lanza automáticamente.';
        case 'rollCounter':
          return 'El contraataque se lanza automáticamente.';
        case 'rollReroll':
          return 'El dado se repetirá automáticamente.';
        case 'curse':
          return 'La Muerte aplica su daño tras el contraataque.';
        default:
          return `${this.promptAbilityName(prompt)} · ${this.promptAbilityText(prompt)}`;
      }
    }
    if (this.swapMode()) {
      return 'Selecciona 1-3 cartas; conservan su daño y la entrante recibe la penalización.';
    }
    if (this.collapseMode()) {
      return 'Colapso golpea al 100 % a todas las cartas rivales; Isla se sacrifica después.';
    }
    if (this.splitMode()) {
      return this.selectedSecondaryTarget()
        ? 'Confirma el ataque dividido: el daño se repartirá entre las dos cartas.'
        : 'Elige dos cartas rivales: el daño del dado se repartirá entre ambas.';
    }
    if (this.isMyTurn()) {
      if (this.selectedAttacker()) {
        if (this.sameTypeFusionAvailable()) {
          const element = this.selectedAttacker()?.definition.element;
          return `Toca otra carta de ${element ? ELEMENT_LABELS[element] : 'Fuego'} para fusionarlas.`;
        }
        return this.selectedTarget()
          ? 'La flecha marca a quién vas a atacar.'
          : 'Toca una carta rival para elegir el objetivo.';
      }
      return 'Selecciona una carta para atacar o cambia cartas de tu mesa.';
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'swap') {
      const count = intent.cards.length;
      return `Va a cambiar ${count} carta${count === 1 ? '' : 's'}.`;
    }
    if (intent?.type === 'attack') {
      return intent.target
        ? `Objetivo: ${intent.target.definition.name}. Esperá su confirmación.`
        : `${intent.attacker.definition.name} está seleccionada.`;
    }
    if (view.activePlayer) return `Esperando a ${this.playerName(view.activePlayer)}.`;
    return '';
  });

  readonly stickerFromName = computed(() => {
    const view = this.view();
    if (!view) return 'Rival';
    return view.players[view.viewerId === 'P1' ? 'P2' : 'P1'].name;
  });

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
        view.phase === 'PLAY' &&
        !view.pendingAttack &&
        view.activePlayer === view.viewerId,
    );
  });

  readonly selectedAttacker = computed<CardInstance | null>(() => {
    const view = this.view();
    const me = this.me();
    const selectedId = this.selectedAttackerId();
    if (!view || !me || !selectedId || view.phase !== 'PLAY' || view.pendingAttack) return null;
    if (view.activePlayer !== view.viewerId) return null;
    const card = me.field.find((candidate) => candidate.instanceId === selectedId);
    if (!card || card.currentHp <= 0 || card.actedThisTurn) return null;
    if (isFrozen(card, view.turnNumber)) return null;
    return card;
  });

  readonly selectedId = computed(() => this.selectedAttacker()?.instanceId ?? null);

  readonly selectedTarget = computed<CardInstance | null>(() => {
    const view = this.view();
    const me = this.me();
    const targetId = this.selectedTargetId();
    const attacker = this.selectedAttacker();
    if (!view || !me || !targetId || !attacker || view.phase !== 'PLAY' || view.pendingAttack) {
      return null;
    }
    const target = this.rival()?.field.find((card) => card.instanceId === targetId);
    if (!target || target.currentHp <= 0 || !this.targetableIds().has(targetId)) return null;
    return target;
  });

  readonly selectedSecondaryTarget = computed<CardInstance | null>(() => {
    const view = this.view();
    const targetId = this.selectedSecondaryTargetId();
    const attacker = this.selectedAttacker();
    if (!view || !targetId || !attacker || view.phase !== 'PLAY' || view.pendingAttack) {
      return null;
    }
    const target = this.rival()?.field.find((card) => card.instanceId === targetId);
    if (
      !target ||
      target.currentHp <= 0 ||
      target.instanceId === this.selectedTarget()?.instanceId ||
      !this.targetableIds().has(targetId)
    ) {
      return null;
    }
    return target;
  });

  readonly isSplitAttacker = computed(
    () =>
      Boolean(this.selectedAttacker()?.definition.splitAttack) &&
      !this.selectedAttacker()?.chainReady,
  );
  readonly isCollapseAttacker = computed(() =>
    Boolean(this.selectedAttacker()?.definition.collapseAttack),
  );

  readonly sameTypeFusionAvailable = computed(() => {
    const attacker = this.selectedAttacker();
    const me = this.me();
    if (!attacker || !me) return false;
    return me.field.some(
      (card) => card.instanceId !== attacker.instanceId && this.canFuse(attacker, card),
    );
  });

  private canFuse(first: CardInstance, second: CardInstance): boolean {
    return (
      first.instanceId !== second.instanceId &&
      first.currentHp > 0 &&
      second.currentHp > 0 &&
      isFusionBase(first) &&
      isFusionBase(second) &&
      first.definition.element === second.definition.element
    );
  }

  readonly displayTargetId = computed(
    () => this.selectedTarget()?.instanceId ?? this.hoverTargetId() ?? null,
  );

  readonly rivalIntentView = computed(() => {
    const update = this.game.rivalIntent();
    const view = this.view();
    if (!update || !view || update.playerId === view.viewerId) return null;
    if (view.activePlayer !== update.playerId) return null;

    const rival = view.players[update.playerId];
    const me = view.players[view.viewerId];
    const intent = update.intent;
    if (intent.type === 'attack') {
      const attacker = rival.field.find(
        (card) => card.instanceId === intent.attackerId && card.currentHp > 0,
      );
      if (!attacker) return null;
      const target = intent.targetId
        ? (me.field.find(
            (card) => card.instanceId === intent.targetId && card.currentHp > 0,
          ) ?? null)
        : null;
      return { type: 'attack' as const, attacker, target };
    }
    if (intent.type === 'swap') {
      const cards = rival.field.filter((card) =>
        intent.instanceIds.includes(card.instanceId),
      );
      return { type: 'swap' as const, cards };
    }
    return null;
  });

  readonly rivalAttackerId = computed(() => {
    const intent = this.rivalIntentView();
    return intent?.type === 'attack' ? intent.attacker.instanceId : null;
  });

  readonly rivalTargetId = computed(() => {
    const intent = this.rivalIntentView();
    return intent?.type === 'attack' ? (intent.target?.instanceId ?? null) : null;
  });

  readonly rivalSwapIds = computed<ReadonlySet<string>>(() => {
    const intent = this.rivalIntentView();
    if (intent?.type !== 'swap') return new Set<string>();
    return new Set(intent.cards.map((card) => card.instanceId));
  });

  readonly arrowState = computed(() => {
    if (this.isMyTurn()) {
      return {
        attackerId: this.selectedId(),
        targetId: this.displayTargetId(),
        tone: 'self' as const,
      };
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'attack') {
      return {
        attackerId: intent.attacker.instanceId,
        targetId: intent.target?.instanceId ?? null,
        tone: 'rival' as const,
      };
    }
    return { attackerId: null, targetId: null, tone: 'rival' as const };
  });

  readonly targetableIds = computed<ReadonlySet<string>>(() => {
    const view = this.view();
    const rival = this.rival();
    const attacker = this.selectedAttacker();
    if (!view || !rival || !attacker || view.phase !== 'PLAY' || view.pendingAttack) {
      return new Set<string>();
    }
    const result = new Set<string>();
    for (const card of rival.field) {
      if (card.currentHp <= 0) continue;
      result.add(card.instanceId);
    }
    return result;
  });

  readonly promptForMe = computed(() => {
    const prompt = this.prompt();
    const view = this.view();
    return Boolean(prompt && view && prompt.playerId === view.viewerId);
  });

  readonly pickerData = computed(() => {
    const pick = this.picker();
    const me = this.me();
    const view = this.view();
    if (!pick || !me || !view) return null;
    const card = me.field.find((candidate) => candidate.instanceId === pick.instanceId);
    if (!card) return null;
    const ability = card.definition.active;
    if (!ability || ability.timing !== 'active') return null;

    const rival = view.players[view.viewerId === 'P1' ? 'P2' : 'P1'];
    const targets: PickerTarget[] = [];

    for (const effect of ability.effects) {
      switch (effect.type) {
        case 'heal': {
          if (effect.target === 'self') {
            if (card.currentHp < card.maxHp) {
              targets.push({
                label: `Curar ${card.definition.name} · ${card.currentHp}/${card.maxHp}`,
                target: { kind: 'self' },
              });
            }
          } else {
            for (const ally of me.field) {
              if (ally.currentHp <= 0 || ally.currentHp >= ally.maxHp) continue;
              targets.push({
                label: `Curar ${ally.definition.name} · ${ally.currentHp}/${ally.maxHp}`,
                target: { kind: 'card', instanceId: ally.instanceId },
              });
            }
          }
          break;
        }
        case 'modifyAtk': {
          if (effect.target === 'self') {
            targets.push({
              label: `+${effect.amount} ATQ a ${card.definition.name}`,
              target: { kind: 'self' },
            });
          } else {
            for (const victim of rival.field) {
              if (victim.currentHp <= 0) continue;
              targets.push({
                label: `${effect.amount > 0 ? '+' : ''}${effect.amount} ATQ a ${victim.definition.name}`,
                target: { kind: 'card', instanceId: victim.instanceId },
              });
            }
          }
          break;
        }
        case 'directCardDamage': {
          for (const victim of rival.field) {
            if (victim.currentHp <= 0) continue;
            targets.push({
              label: `${effect.amount} de daño a ${victim.definition.name} · ${victim.currentHp}/${victim.maxHp}`,
              target: { kind: 'card', instanceId: victim.instanceId },
            });
          }
          break;
        }
        case 'freezeCard': {
          for (const victim of rival.field) {
            if (victim.currentHp <= 0) continue;
            targets.push({
              label: `Congelar a ${victim.definition.name}`,
              target: { kind: 'card', instanceId: victim.instanceId },
            });
          }
          break;
        }
        case 'chainAttack': {
          targets.push({
            label: 'Preparar Encadenación eléctrica',
            target: { kind: 'self' },
          });
          break;
        }
        case 'teamHeal': {
          targets.push({
            label: `Curar ${effect.amount} a todo el equipo`,
            target: { kind: 'self' },
          });
          break;
        }
        case 'skipOpponentTurn': {
          targets.push({
            label: 'Quitar el próximo turno al rival',
            target: { kind: 'self' },
          });
          break;
        }
        default:
          break;
      }
    }

    return { card, ability, targets, ownerName: me.name };
  });

  readonly rematchVotes = computed(() => this.room()?.rematchVotes ?? []);
  readonly hasVotedRematch = computed(() => {
    const view = this.view();
    return Boolean(view && this.rematchVotes().includes(view.viewerId));
  });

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

    effect(() => {
      const view = this.view();
      if (!view) return;
      this.selectedAttackerId.set(null);
      this.selectedTargetId.set(null);
      this.selectedSecondaryTargetId.set(null);
      this.splitMode.set(false);
      this.hoverTargetId.set(null);
      this.swapMode.set(false);
      this.selectedSwap.set(new Set<string>());
      this.picker.set(null);
      this.fusionConfirm.set(null);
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
      case 'PLAY':
        return 'Turno';
      case 'GAME_OVER':
        return 'Fin de partida';
      default:
        return '';
    }
  }

  protected playerName(id: PlayerId): string {
    return this.view()?.players[id].name ?? (id === 'P1' ? 'Jugador 1' : 'Jugador 2');
  }

  protected pickSticker(stickerId: StickerId): void {
    this.stickersOpen.set(false);
    this.game.sendSticker(stickerId);
  }

  protected toggleStickerMute(): void {
    this.game.toggleStickersMuted();
  }

  protected closeStickerPicker(): void {
    this.stickersOpen.set(false);
  }

  protected cardName(card: CardInstance): string {
    return card.definition.name;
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

  protected onPrepare(instanceIds: string[]): void {
    if (this.animating()) return;
    this.game.prepare(instanceIds);
  }

  protected toggleSwapMode(): void {
    if (this.animating() || !this.isMyTurn()) return;
    this.swapMode.update((value) => !value);
    this.clearAttackSelection();
    this.selectedSwap.set(new Set<string>());
    this.sendMyIntent();
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating()) return;
    const view = this.view();
    if (!view || view.phase !== 'PLAY' || view.pendingAttack) return;

    if (this.swapMode()) {
      if (ownerId !== view.viewerId || card.currentHp <= 0) return;
      const next = new Set(this.selectedSwap());
      if (next.has(card.instanceId)) next.delete(card.instanceId);
      else {
        if (next.size >= 3) return;
        next.add(card.instanceId);
      }
      this.selectedSwap.set(next);
      this.sendMyIntent();
      return;
    }

    if (ownerId === view.viewerId) {
      if (!this.isMyTurn()) return;
      if (card.currentHp <= 0 || isFrozen(card, view.turnNumber)) return;
      const selected = this.selectedAttacker();
      if (
        selected &&
        selected.instanceId !== card.instanceId &&
        this.canFuse(selected, card) &&
        !card.actedThisTurn
      ) {
        this.fusionConfirm.set({ first: selected, second: card });
        return;
      }
      if (card.actedThisTurn) return;
      const same = this.selectedAttackerId() === card.instanceId;
      this.selectedAttackerId.set(same ? null : card.instanceId);
      this.selectedTargetId.set(null);
      this.selectedSecondaryTargetId.set(null);
      this.splitMode.set(false);
      this.hoverTargetId.set(null);
      this.attackConfirm.set(null);
      this.sendMyIntent();
      return;
    }

    if (!this.targetableIds().has(card.instanceId)) return;
    const attacker = this.selectedAttacker();
    if (!attacker) return;

    if (attacker.definition.splitAttack && this.splitMode()) {
      if (this.selectedTargetId() === card.instanceId) {
        this.selectedTargetId.set(null);
        return;
      }
      if (this.selectedSecondaryTargetId() === card.instanceId) {
        this.selectedSecondaryTargetId.set(null);
        return;
      }
      if (!this.selectedTargetId()) {
        this.selectedTargetId.set(card.instanceId);
        return;
      }
      if (!this.selectedSecondaryTargetId()) {
        this.selectedSecondaryTargetId.set(card.instanceId);
      }
      return;
    }

    this.selectedTargetId.set(card.instanceId);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.sendMyIntent();
    // Al elegir el objetivo se abre directamente la confirmación.
    this.attackConfirm.set({ attacker, targets: [card] });
  }

  protected toggleSplitMode(): void {
    if (!this.selectedAttacker()?.definition.splitAttack) return;
    this.splitMode.update((value) => !value);
    this.collapseMode.set(false);
    this.selectedTargetId.set(null);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.attackConfirm.set(null);
    this.sendMyIntent();
  }

  protected toggleCollapseMode(): void {
    if (!this.selectedAttacker()?.definition.collapseAttack) return;
    this.collapseMode.update((value) => !value);
    this.splitMode.set(false);
    this.selectedTargetId.set(null);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.attackConfirm.set(null);
    this.sendMyIntent();
  }

  protected onHoverCard(ownerId: PlayerId, card: CardInstance | null): void {
    if (!this.isMyTurn() || this.animating()) {
      this.hoverTargetId.set(null);
      return;
    }
    const view = this.view();
    if (!view) return;
    if (!card || ownerId === view.viewerId) {
      this.hoverTargetId.set(null);
      this.sendMyIntent();
      return;
    }
    this.hoverTargetId.set(
      this.targetableIds().has(card.instanceId) ? card.instanceId : null,
    );
    this.sendMyIntent();
  }

  protected confirmAttack(): void {
    if (this.animating()) return;
    const attacker = this.selectedAttacker();
    const target = this.selectedTarget();
    if (!attacker || !target) return;
    if (this.splitMode() && !this.selectedSecondaryTarget()) return;
    const targets = this.splitMode()
      ? [target, this.selectedSecondaryTarget()!]
      : [target];
    this.attackConfirm.set({ attacker, targets });
  }

  protected onConfirmAttack(): void {
    const pair = this.attackConfirm();
    this.attackConfirm.set(null);
    if (!pair) return;
    this.game.sendIntent({ type: 'idle' });
    this.game.attack(
      pair.attacker.instanceId,
      pair.targets[0]!.instanceId,
      pair.targets[1]?.instanceId,
      this.collapseMode() ? 'collapse' : undefined,
    );
    this.clearAttackSelection();
  }

  protected confirmFusion(): void {
    const pair = this.fusionConfirm();
    this.fusionConfirm.set(null);
    if (!pair) return;
    this.game.fuse([pair.first.instanceId, pair.second.instanceId]);
    this.clearAttackSelection();
  }

  protected cancelFusion(): void {
    this.fusionConfirm.set(null);
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
  }

  protected closeAttackConfirm(): void {
    this.attackConfirm.set(null);
    // Mantiene el atacante seleccionado para poder elegir otro objetivo.
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
    this.sendMyIntent();
  }

  protected cancelAttack(): void {
    this.attackConfirm.set(null);
    this.clearAttackSelection();
    this.game.sendIntent({ type: 'idle' });
  }

  protected confirmSwap(): void {
    const ids = [...this.selectedSwap()];
    if (ids.length === 0) return;
    this.game.sendIntent({ type: 'idle' });
    this.game.swap(ids);
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
  }

  protected cancelSwap(): void {
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
    this.game.sendIntent({ type: 'idle' });
  }

  private clearAttackSelection(): void {
    this.attackConfirm.set(null);
    this.selectedAttackerId.set(null);
    this.selectedTargetId.set(null);
    this.selectedSecondaryTargetId.set(null);
    this.splitMode.set(false);
    this.collapseMode.set(false);
    this.hoverTargetId.set(null);
  }

  protected openDebug(): void {
    if (!this.debugEnabled() || !this.canDebug()) return;
    this.debugOpen.set(true);
  }

  protected debugSetLife(): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugSetLife();
  }

  protected debugKillCard(event: { playerId: PlayerId; instanceId: string }): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugKillCard(event.playerId, event.instanceId);
  }

  protected debugForceSpecial(event: { playerId: PlayerId; instanceId: string }): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugForceSpecial(event.playerId, event.instanceId);
  }

  protected debugSwapWithElement(event: {
    playerId: PlayerId;
    instanceId: string;
    element: Element;
  }): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugSwapWithElement(event.playerId, event.instanceId, event.element);
  }

  protected debugSetTwoOfElement(event: { playerId: PlayerId; element: Element }): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugSetTwoOfElement(event.playerId, event.element);
  }

  protected debugLose(playerId: PlayerId): void {
    if (!this.canDebug()) return;
    this.debugOpen.set(false);
    this.game.debugLose(playerId);
  }

  private canDebug(): boolean {
    const view = this.view();
    return Boolean(
      view && view.phase === 'PLAY' && !view.pendingAttack && !this.animating(),
    );
  }

  private sendMyIntent(): void {
    if (!this.isMyTurn()) return;
    if (this.swapMode()) {
      const ids = [...this.selectedSwap()];
      this.game.sendIntent(ids.length > 0 ? { type: 'swap', instanceIds: ids } : { type: 'idle' });
      return;
    }
    const attacker = this.selectedAttacker();
    if (!attacker) {
      this.game.sendIntent({ type: 'idle' });
      return;
    }
    const target = this.selectedTarget()?.instanceId ?? this.hoverTargetId() ?? null;
    this.game.sendIntent({
      type: 'attack',
      attackerId: attacker.instanceId,
      targetId: target && this.targetableIds().has(target) ? target : null,
    });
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
    const view = this.view();
    const me = this.me();
    if (!view || !me || view.phase !== 'PLAY' || view.pendingAttack) return;
    if (view.activePlayer !== view.viewerId) return;
    if (me.activeUsedThisTurn) return;
    if (!card.definition.active || card.definition.active.timing !== 'active') return;
    if (card.cooldownRemaining > 0 || card.currentHp <= 0) return;
    if (isFrozen(card, view.turnNumber)) return;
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

  protected rematch(): void {
    if (this.hasVotedRematch()) return;
    this.game.rematch();
  }

  protected leave(): void {
    this.game.leave();
    void this.router.navigate(['/online']);
  }

  protected confirmLeave(): void {
    this.exitConfirm.set(false);
    this.leave();
  }

  protected goHome(): void {
    this.game.leave();
    void this.router.navigate(['/']);
  }
}

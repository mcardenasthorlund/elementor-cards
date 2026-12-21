import { Component, computed, effect, HostListener, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance, Element } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, PlayerId } from '@shared/models/game-state.model';
import { isSuddenDeathPlayers } from '@shared/engine/turn-timer';
import {
  isFrozen,
  isFusionBase,
  type ArenaModifierId,
  type AvatarConfig,
  type StickerId,
} from '@shared/index';
import type { PlayerView } from '@shared/online/view';
import { AudioService } from '../../core/audio.service';
import { abilityName, abilityText, cardName, translatedText } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { OnlineGameService } from '../../core/online-game.service';
import { ArenaModifierBadgeComponent } from '../../shared/components/arena-modifier-badge.component';
import { ArenaModifierFxComponent } from '../../shared/components/arena-modifier-fx.component';
import { AttackConfirmComponent } from '../../shared/components/attack-confirm.component';
import { AudioToggleComponent } from '../../shared/components/audio-toggle.component';
import { BattleFxComponent } from '../../shared/components/battle-fx.component';
import { BattleStartFxComponent } from '../../shared/components/battle-start-fx.component';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { CurseFxComponent } from '../../shared/components/curse-fx.component';
import { DeathFxComponent } from '../../shared/components/death-fx.component';
import { DebugMenuComponent, type DebugPlayer } from '../../shared/components/debug-menu.component';
import { DiceRollerComponent } from '../../shared/components/dice-roller.component';
import { DuelPrepareFxComponent } from '../../shared/components/duel-prepare-fx.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { SelectionArrowComponent } from '../../shared/components/selection-arrow.component';
import { SoundWaveComponent } from '../../shared/components/sound-wave.component';
import { StickerBubbleComponent } from '../../shared/components/sticker-bubble.component';
import { StickerPickerComponent } from '../../shared/components/sticker-picker.component';
import { TripleClickDirective } from '../../shared/components/triple-click.directive';
import { FusionConfirmComponent } from '../../shared/components/fusion-confirm.component';
import { FusionFxComponent } from '../../shared/components/fusion-fx.component';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { MatchResultFxComponent } from '../../shared/components/match-result-fx.component';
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
    ArenaModifierBadgeComponent,
    ArenaModifierFxComponent,
    AttackConfirmComponent,
    AudioToggleComponent,
    BattleFxComponent,
    BattleStartFxComponent,
    CardInspectComponent,
    ConfirmDialogComponent,
    CurseFxComponent,
    DeathFxComponent,
    DebugMenuComponent,
    DiceRollerComponent,
    DuelPrepareFxComponent,
    FusionConfirmComponent,
    FusionFxComponent,
    LanguageToggleComponent,
    MatchResultFxComponent,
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
  protected readonly i18n = inject(I18nService);
  protected readonly audio = inject(AudioService);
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
  readonly resultFx = this.game.resultFx;
  readonly modifierAnnouncement = this.game.modifierAnnouncement;
  readonly modifier = computed<ArenaModifierId | null>(() => this.view()?.modifier ?? null);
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
        isSuddenDeathPlayers(view.players, view.playerOrder),
    );
  });
  readonly error = this.game.error;

  readonly restoring = signal(false);
  readonly battleIntro = signal(false);
  readonly duelPrepareIntro = signal(false);
  readonly selectedAttackerId = signal<string | null>(null);
  readonly selectedTargetId = signal<string | null>(null);
  readonly selectedSecondaryTargetId = signal<string | null>(null);
  readonly splitMode = signal(false);
  readonly collapseMode = signal(false);
  readonly hoverTargetId = signal<string | null>(null);
  readonly selectedSwap = signal<ReadonlySet<string>>(new Set<string>());
  readonly swapMode = signal(false);
  readonly inspectCard = signal<CardInstance | null>(null);
  readonly isLandscape = signal(false);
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
    return view ? view.players[view.viewerId] ?? null : null;
  });

  /** Todos los asientos rivales, incluidos los eliminados (para mostrar su calavera). */
  readonly opponentSlots = computed<PlayerView[]>(() => {
    const view = this.view();
    if (!view) return [];
    return view.playerOrder
      .filter((playerId) => playerId !== view.viewerId)
      .map((playerId) => view.players[playerId])
      .filter((player): player is PlayerView => Boolean(player));
  });

  /** Rivales vivos: se usan para la lógica de ataques, preparación y turnos. */
  readonly opponents = computed<PlayerView[]>(() =>
    this.opponentSlots().filter((opponent) => !opponent.eliminated),
  );

  readonly eliminatedOpponentIndex = computed(() => {
    if (!this.isRoyale()) return -1;
    const slots = this.opponentSlots();
    if (slots.length !== 2) return -1;
    return slots.findIndex((opponent) => opponent.eliminated);
  });

  readonly players = computed<PlayerView[]>(() => {
    const view = this.view();
    if (!view) return [];
    return view.playerOrder
      .map((playerId) => view.players[playerId])
      .filter((player): player is PlayerView => Boolean(player));
  });

  readonly firstOpponentName = computed(() => this.opponents()[0]?.name ?? '');

  readonly disconnectedNames = computed(() => {
    const room = this.room();
    if (!room) return '';
    return this.opponents()
      .filter(
        (opponent) =>
          room.players.find((player) => player.id === opponent.id)?.connected === false,
      )
      .map((opponent) => opponent.name)
      .join(', ');
  });

  readonly lobbyRoute = computed(() => (this.room()?.mode === 'royale' ? '/royale' : '/online'));

  readonly isRoyale = computed(() => this.room()?.mode === 'royale');

  readonly viewerEliminated = computed(
    () => Boolean(this.me()?.eliminated && this.view()?.phase !== 'GAME_OVER'),
  );

  readonly duelPreparePlayers = computed<{
    left: { name: string; avatar: AvatarConfig };
    right: { name: string; avatar: AvatarConfig };
  } | null>(() => {
    const view = this.view();
    if (!view) return null;
    const viewer = view.players[view.viewerId];
    const rivalId = view.playerOrder.find((id) => id !== view.viewerId);
    const rival = rivalId ? view.players[rivalId] : null;
    if (!viewer || !rival) return null;
    return {
      left: { name: viewer.name, avatar: viewer.avatar },
      right: { name: rival.name, avatar: rival.avatar },
    };
  });

  protected finishDuelPrepare(): void {
    this.duelPrepareIntro.set(false);
  }

  readonly ranking = computed(() =>
    [...this.players()].sort(
      (a, b) => (a.placement ?? Number.MAX_SAFE_INTEGER) - (b.placement ?? Number.MAX_SAFE_INTEGER),
    ),
  );

  readonly phase = computed(() => this.view()?.phase ?? 'PREPARE');
  readonly turnNumber = computed(() => this.view()?.turnNumber ?? 1);
  readonly activePlayer = computed(() => this.view()?.activePlayer ?? null);
  readonly viewerId = computed(() => this.view()?.viewerId ?? null);
  readonly pending = computed(() => Boolean(this.view()?.pendingAttack));

  /** Texto corto que ocupa el centro de la barra cuando no hay dado. */
  readonly barCenter = computed(() => {
    if (this.animating()) {
      return this.fx() ? this.i18n.t('game.resolvingAction') : this.i18n.t('game.rollingDie');
    }
    const view = this.view();
    if (!view) return '';
    if (view.phase === 'INITIATIVE_TIE') return this.i18n.t('phase.tie');
    const prompt = this.prompt();
    if (prompt) {
      if (!this.promptForMe()) {
        return this.i18n.t('online.waitingFor', { name: this.playerName(prompt.playerId) });
      }
      switch (prompt.kind) {
        case 'rollAttack':
          return this.i18n.t('game.attackDeclared');
        case 'rollCounter':
          return this.i18n.t('game.counterattack');
        case 'rollReroll':
          return this.i18n.t('game.whirlwind');
        case 'curse':
          return this.i18n.t('game.deathAura');
        default:
          return this.i18n.t('game.defense');
      }
    }
    if (this.swapMode()) {
      return this.i18n.t('game.swapMode', { count: this.selectedSwap().size });
    }
    if (this.selectedAttacker()?.chainReady) {
      return this.i18n.t('game.chainReady');
    }
    if (this.collapseMode()) {
      return this.i18n.t('game.collapseReady');
    }
    if (this.splitMode()) {
      const count = (this.selectedTarget() ? 1 : 0) + (this.selectedSecondaryTarget() ? 1 : 0);
      return this.i18n.t('game.splitMode', { count });
    }
    if (this.isMyTurn()) {
      const attacker = this.selectedAttacker();
      if (attacker) {
        const target = this.selectedTarget();
        return target
          ? `${cardName(this.i18n, attacker.definition)} → ${cardName(this.i18n, target.definition)}`
          : this.i18n.t('game.attacker', { name: cardName(this.i18n, attacker.definition) });
      }
      return this.i18n.t('online.yourTurn');
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'swap') return this.i18n.t('online.rivalChanges');
    if (intent?.type === 'attack') {
      return intent.target ? this.i18n.t('online.rivalAims') : this.i18n.t('online.rivalPicksAttacker');
    }
    if (view.activePlayer) {
      return this.i18n.t('game.turnOf', { name: this.playerName(view.activePlayer) });
    }
    return this.i18n.t('game.resolving');
  });

  /** Línea corta de ayuda debajo de la barra. */
  readonly barDetail = computed(() => {
    const view = this.view();
    if (!view) return '';
    if (this.animating()) return this.i18n.t('game.tableUpdates');
    if (view.phase === 'INITIATIVE_TIE') return this.i18n.t('online.serverInitiative');
    const prompt = this.prompt();
    if (prompt) {
      if (!this.promptForMe()) return this.i18n.t('online.resultArrives');
      switch (prompt.kind) {
        case 'rollAttack':
          return this.i18n.t('game.attackDieAuto');
        case 'rollCounter':
          return this.i18n.t('game.counterDieAuto');
        case 'rollReroll':
          return this.i18n.t('game.rerollAuto');
        case 'curse':
          return this.i18n.t('game.deathDamage');
        default:
          return `${this.promptAbilityName(prompt)} · ${this.promptAbilityText(prompt)}`;
      }
    }
    if (this.swapMode()) {
      return this.i18n.t('game.swapHelp');
    }
    if (this.collapseMode()) {
      return this.i18n.t('game.collapseHelp');
    }
    if (this.splitMode()) {
      return this.selectedSecondaryTarget()
        ? this.i18n.t('game.splitConfirm')
        : this.i18n.t('game.splitChoose');
    }
    if (this.isMyTurn()) {
      if (this.selectedAttacker()) {
        if (this.sameTypeFusionAvailable()) {
          const element = this.selectedAttacker()?.definition.element;
          return this.i18n.t('game.fuseHint', {
            element: this.i18n.td(`element.${element ?? 'fuego'}`),
          });
        }
        return this.selectedTarget()
          ? this.i18n.t('game.arrowHint')
          : this.i18n.t('game.chooseTarget');
      }
      return this.i18n.t('online.selectCardHelp');
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'swap') {
      const count = intent.cards.length;
      return this.i18n.t('online.rivalWillSwap', {
        count,
        unit: count === 1 ? this.i18n.t('common.card') : this.i18n.t('common.cards'),
      });
    }
    if (intent?.type === 'attack') {
      return intent.target
        ? this.i18n.t('online.rivalTarget', { name: cardName(this.i18n, intent.target.definition) })
        : this.i18n.t('online.rivalAttackerSelected', {
            name: cardName(this.i18n, intent.attacker.definition),
          });
    }
    if (view.activePlayer) {
      return this.i18n.t('online.waitingForDot', { name: this.playerName(view.activePlayer) });
    }
    return '';
  });

  readonly stickerFromName = computed(() => {
    const view = this.view();
    if (!view) return this.i18n.t('common.rival');
    const from = this.activeSticker()?.from;
    return from ? (view.players[from]?.name ?? this.i18n.t('common.rival')) : this.i18n.t('common.rival');
  });

  readonly rivalConnected = computed(() => {
    const opponents = this.opponents();
    const room = this.room();
    if (opponents.length === 0 || !room) return true;
    return opponents.every(
      (opponent) =>
        room.players.find((player) => player.id === opponent.id)?.connected ?? true,
    );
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
    const target = this.opponents()
      .flatMap((opponent) => opponent.field)
      .find((card) => card.instanceId === targetId);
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
    const target = this.opponents()
      .flatMap((opponent) => opponent.field)
      .find((card) => card.instanceId === targetId);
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
    const view = this.view();
    const active = view?.activePlayer;
    if (!view || !active || active === view.viewerId) return null;

    const intent = this.game.intents()[active];
    if (!intent || intent.type === 'idle') return null;

    const rival = view.players[active];
    if (!rival) return null;
    if (intent.type === 'attack') {
      const attacker = rival.field.find(
        (card) => card.instanceId === intent.attackerId && card.currentHp > 0,
      );
      if (!attacker) return null;
      const otherFields = view.playerOrder
        .filter((id) => id !== active)
        .flatMap((id) => view.players[id]?.field ?? []);
      const findTarget = (instanceId: string | null | undefined) =>
        instanceId
          ? (otherFields.find(
              (card) => card.instanceId === instanceId && card.currentHp > 0,
            ) ?? null)
          : null;
      return {
        type: 'attack' as const,
        attacker,
        target: findTarget(intent.targetId),
        secondaryTarget: findTarget(intent.secondaryTargetId),
      };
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
        secondaryTargetId: this.selectedSecondaryTarget()?.instanceId ?? null,
        tone: 'self' as const,
      };
    }
    const intent = this.rivalIntentView();
    if (intent?.type === 'attack') {
      return {
        attackerId: intent.attacker.instanceId,
        targetId: intent.target?.instanceId ?? null,
        secondaryTargetId: intent.secondaryTarget?.instanceId ?? null,
        tone: 'rival' as const,
      };
    }
    return {
      attackerId: null,
      targetId: null,
      secondaryTargetId: null,
      tone: 'rival' as const,
    };
  });

  readonly targetableIds = computed<ReadonlySet<string>>(() => {
    const view = this.view();
    const opponents = this.opponents();
    const attacker = this.selectedAttacker();
    if (!view || opponents.length === 0 || !attacker || view.phase !== 'PLAY' || view.pendingAttack) {
      return new Set<string>();
    }
    const result = new Set<string>();
    const primaryId = this.selectedTargetId();
    const splitOwner = this.splitMode() && primaryId ? this.cardOwnerId(primaryId) : null;
    for (const opponent of opponents) {
      if (opponent.eliminated) continue;
      if (splitOwner && opponent.id !== splitOwner) continue;
      for (const card of opponent.field) {
        if (card.currentHp <= 0) continue;
        result.add(card.instanceId);
      }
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

    const rivalFields = this.opponents().map((opponent) => opponent.field);
    const targets: PickerTarget[] = [];

    for (const effect of ability.effects) {
      switch (effect.type) {
        case 'heal': {
          if (effect.target === 'self') {
            if (card.currentHp < card.maxHp) {
              targets.push({
                label: this.i18n.t('picker.heal', {
                  name: cardName(this.i18n, card.definition),
                  hp: card.currentHp,
                  max: card.maxHp,
                }),
                target: { kind: 'self' },
              });
            }
          } else {
            for (const ally of me.field) {
              if (ally.currentHp <= 0 || ally.currentHp >= ally.maxHp) continue;
              targets.push({
                label: this.i18n.t('picker.heal', {
                  name: cardName(this.i18n, ally.definition),
                  hp: ally.currentHp,
                  max: ally.maxHp,
                }),
                target: { kind: 'card', instanceId: ally.instanceId },
              });
            }
          }
          break;
        }
        case 'modifyAtk': {
          if (effect.target === 'self') {
            targets.push({
              label: this.i18n.t('picker.buffSelf', {
                amount: effect.amount,
                name: cardName(this.i18n, card.definition),
              }),
              target: { kind: 'self' },
            });
          } else {
            for (const field of rivalFields) {
              for (const victim of field) {
                if (victim.currentHp <= 0) continue;
                targets.push({
                  label: this.i18n.t('picker.buffEnemy', {
                    amount: `${effect.amount > 0 ? '+' : ''}${effect.amount}`,
                    name: cardName(this.i18n, victim.definition),
                  }),
                  target: { kind: 'card', instanceId: victim.instanceId },
                });
              }
            }
          }
          break;
        }
        case 'directCardDamage': {
          for (const field of rivalFields) {
            for (const victim of field) {
              if (victim.currentHp <= 0) continue;
              targets.push({
                label: this.i18n.t('picker.damage', {
                  amount: effect.amount,
                  name: cardName(this.i18n, victim.definition),
                  hp: victim.currentHp,
                  max: victim.maxHp,
                }),
                target: { kind: 'card', instanceId: victim.instanceId },
              });
            }
          }
          break;
        }
        case 'freezeCard': {
          for (const field of rivalFields) {
            for (const victim of field) {
              if (victim.currentHp <= 0) continue;
              targets.push({
                label: this.i18n.t('picker.freeze', {
                  name: cardName(this.i18n, victim.definition),
                }),
                target: { kind: 'card', instanceId: victim.instanceId },
              });
            }
          }
          break;
        }
        case 'chainAttack': {
          targets.push({
            label: this.i18n.t('picker.chain'),
            target: { kind: 'self' },
          });
          break;
        }
        case 'teamHeal': {
          targets.push({
            label: this.i18n.t('picker.teamHeal', { amount: effect.amount }),
            target: { kind: 'self' },
          });
          break;
        }
        case 'skipOpponentTurn': {
          targets.push({
            label: this.i18n.t('picker.skipTurn'),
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
    this.updateLandscape();
    this.game.connect();
    if (!this.game.view()) {
      this.restoring.set(true);
      void this.game.restoreSession().finally(() => {
        this.restoring.set(false);
        if (!this.game.view()) void this.router.navigate([this.lobbyRoute()]);
      });
    }

    effect(() => {
      const room = this.game.room();
      const view = this.game.view();
      if (this.restoring()) return;
      if (!room && !view) {
        void this.router.navigate([this.lobbyRoute()]);
        return;
      }
      if (room?.status === 'WAITING') {
        void this.router.navigate([this.lobbyRoute()]);
      }
    });

    let previousPhase: string | null = null;
    effect(() => {
      const view = this.view();
      if (!view) {
        previousPhase = null;
        return;
      }
      const phase = view.phase;
      if (
        phase === 'PREPARE' &&
        previousPhase !== 'PREPARE' &&
        this.room()?.mode !== 'royale'
      ) {
        this.duelPrepareIntro.set(true);
      }
      previousPhase = phase;
    });

    let sawPrepare = false;
    effect(() => {
      const view = this.view();
      if (!view) {
        sawPrepare = false;
        return;
      }
      if (view.phase === 'PREPARE') {
        if (untracked(() => this.audio.musicTrack()) !== null) {
          this.audio.fadeOutMusic(220);
        }
        sawPrepare = true;
        return;
      }
      if (sawPrepare && view.phase === 'PLAY') {
        sawPrepare = false;
        this.battleIntro.set(true);
      }
    });

    effect(() => {
      const phase = this.phase();
      const sudden = this.suddenDeath();
      const intro = this.battleIntro();
      if (phase === 'GAME_OVER') {
        if (untracked(() => this.audio.musicTrack()) !== null) {
          this.audio.duckMusic(300);
        }
        return;
      }
      if (phase !== 'PLAY' || intro) return;
      const target = sudden ? 'game-stress' : 'game-calm';
      if (untracked(() => this.audio.musicTrack()) === target) return;
      if (sudden) {
        this.audio.transitionMusic('game-stress', { fadeOutMs: 800, fadeInMs: 1200 });
      } else {
        this.audio.playMusic('game-calm', { fadeInMs: 700 });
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

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.updateLandscape();
  }

  private updateLandscape(): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    this.isLandscape.set(
      window.matchMedia('(orientation: landscape) and (min-width: 700px)').matches,
    );
  }

  protected cardOwnerId(instanceId: string): PlayerId | null {
    return (
      this.opponents().find((opponent) =>
        opponent.field.some((card) => card.instanceId === instanceId),
      )?.id ?? null
    );
  }

  protected phaseLabel(): string {
    switch (this.phase()) {
      case 'PREPARE':
        return this.i18n.t('phase.prepare');
      case 'REVEAL':
        return this.i18n.t('phase.reveal');
      case 'INITIATIVE_TIE':
        return this.i18n.t('phase.tie');
      case 'PLAY':
        return this.i18n.t('phase.play');
      case 'GAME_OVER':
        return this.i18n.t('phase.gameOver');
      default:
        return '';
    }
  }

  protected playerName(id: PlayerId): string {
    return (
      this.view()?.players[id].name ??
      (id === 'P1' ? this.i18n.t('common.player1') : this.i18n.t('common.player2'))
    );
  }

  protected openRules(): void {
    this.audio.playSfx('ui-open');
    this.rulesOpen.set(true);
  }

  protected pickSticker(stickerId: StickerId): void {
    this.audio.playSfx('sticker');
    this.stickersOpen.set(false);
    this.game.sendSticker(stickerId);
  }

  protected toggleStickerMute(): void {
    this.audio.playSfx('ui-toggle');
    this.game.toggleStickersMuted();
  }

  protected closeStickerPicker(): void {
    this.audio.playSfx('ui-close');
    this.stickersOpen.set(false);
  }

  protected cardName(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }

  protected promptCardName(prompt: AttackPrompt): string {
    return 'cardNameKey' in prompt && prompt.cardNameKey
      ? this.i18n.td(prompt.cardNameKey)
      : 'cardName' in prompt
        ? prompt.cardName
        : '';
  }

  protected promptAbilityName(prompt: AttackPrompt): string {
    return 'abilityNameKey' in prompt && prompt.abilityNameKey
      ? this.i18n.td(prompt.abilityNameKey)
      : 'abilityName' in prompt
        ? prompt.abilityName
        : '';
  }

  protected promptAbilityText(prompt: AttackPrompt): string {
    if ('abilityTextKey' in prompt && prompt.abilityTextKey) {
      return translatedText(
        this.i18n,
        prompt.abilityTextKey,
        prompt.abilityTextParams,
        'abilityText' in prompt ? prompt.abilityText : '',
      );
    }
    return 'abilityText' in prompt ? prompt.abilityText : '';
  }

  protected abilityNameOf(ability: CardInstance['definition']['active']): string {
    return abilityName(this.i18n, ability);
  }

  protected abilityTextOf(ability: CardInstance['definition']['active']): string {
    return abilityText(this.i18n, ability);
  }

  protected nameOf(card: CardInstance): string {
    return cardName(this.i18n, card.definition);
  }

  protected winnerName(): string {
    const view = this.view();
    if (!view?.winner) return '';
    return view.winner === 'draw' ? this.i18n.t('game.draw') : view.players[view.winner].name;
  }

  protected connectionLabel(): string {
    switch (this.game.connection()) {
      case 'online':
        return this.i18n.t('common.connected');
      case 'connecting':
        return this.i18n.t('common.connecting');
      case 'reconnecting':
        return this.i18n.t('common.reconnecting');
      default:
        return this.i18n.t('common.disconnected');
    }
  }

  protected onPrepare(instanceIds: string[]): void {
    if (this.animating()) return;
    this.game.prepare(instanceIds);
  }

  protected toggleSwapMode(): void {
    if (this.animating() || !this.isMyTurn()) return;
    this.audio.playSfx('ui-toggle');
    this.swapMode.update((value) => !value);
    this.clearAttackSelection();
    this.selectedSwap.set(new Set<string>());
    this.sendMyIntent();
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating()) return;
    const view = this.view();
    if (!view || view.phase !== 'PLAY' || view.pendingAttack) return;
    if (view.players[ownerId]?.eliminated) return;

    if (this.swapMode()) {
      if (ownerId !== view.viewerId || card.currentHp <= 0) return;
      const next = new Set(this.selectedSwap());
      if (next.has(card.instanceId)) next.delete(card.instanceId);
      else {
        if (next.size >= 3) return;
        next.add(card.instanceId);
      }
      this.audio.playSfx('card-select');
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
        this.audio.playSfx('card-select');
        this.fusionConfirm.set({ first: selected, second: card });
        return;
      }
      if (card.actedThisTurn) return;
      const same = this.selectedAttackerId() === card.instanceId;
      this.audio.playSfx('card-select');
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
    const primaryId = this.selectedTargetId();
    if (this.splitMode() && primaryId && this.cardOwnerId(primaryId) !== ownerId) return;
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

    this.audio.playSfx('card-select');
    this.selectedTargetId.set(card.instanceId);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.sendMyIntent();
    // Al elegir el objetivo se abre directamente la confirmación.
    this.attackConfirm.set({ attacker, targets: [card] });
  }

  protected toggleSplitMode(): void {
    if (!this.selectedAttacker()?.definition.splitAttack) return;
    this.audio.playSfx('ui-toggle');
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
    this.audio.playSfx('ui-toggle');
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
    this.audio.playAttack(pair.attacker.definition.element);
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
    this.audio.playSfx('ui-cancel');
    this.fusionConfirm.set(null);
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
  }

  protected closeAttackConfirm(): void {
    this.audio.playSfx('ui-cancel');
    this.attackConfirm.set(null);
    // Mantiene el atacante seleccionado para poder elegir otro objetivo.
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
    this.sendMyIntent();
  }

  protected cancelAttack(): void {
    this.audio.playSfx('ui-cancel');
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
    this.audio.playSfx('ui-cancel');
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
      secondaryTargetId: this.selectedSecondaryTarget()?.instanceId ?? null,
    });
  }

  protected roll(): void {
    if (this.animating()) return;
    this.game.roll();
  }

  protected respond(accept: boolean): void {
    if (this.animating()) return;
    this.audio.playSfx(accept ? 'ui-confirm' : 'ui-cancel');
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
    this.audio.playSfx('ui-open');
    this.picker.set({ instanceId: card.instanceId });
  }

  protected closePicker(): void {
    this.audio.playSfx('ui-close');
    this.picker.set(null);
  }

  protected activateFromPicker(target: AbilityTarget): void {
    const data = this.pickerData();
    if (!data || this.animating()) return;
    this.audio.playSfx('ui-confirm');
    this.game.activateAbility(data.card.instanceId, target);
    this.picker.set(null);
  }

  protected rematch(): void {
    if (this.hasVotedRematch()) return;
    this.audio.playSfx('ui-confirm');
    this.game.rematch();
  }

  protected leave(): void {
    this.audio.playSfx('lobby-leave');
    this.game.leave();
    void this.router.navigate([this.lobbyRoute()]);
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

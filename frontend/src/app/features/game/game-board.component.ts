import { Component, HostListener, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance, Element } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, GameState, PlayerId } from '@shared/models/game-state.model';
import { isSuddenDeathPlayers } from '@shared/engine/turn-timer';
// Dynamic player layouts support 2 and 3 local players.
import {
  fusedCardNameKey,
  isFrozen,
  isFusionBase,
  type ArenaModifierId,
  type BotDifficulty,
  type FusionElement,
} from '@shared/index';
import { AudioService } from '../../core/audio.service';
import { abilityName, abilityText, cardName, translatedText } from '../../core/i18n/card-i18n';
import { I18nService } from '../../core/i18n/i18n.service';
import { LocalGameService } from '../../core/local-game.service';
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
import { FusionConfirmComponent } from '../../shared/components/fusion-confirm.component';
import { FusionFxComponent } from '../../shared/components/fusion-fx.component';
import { LanguageToggleComponent } from '../../shared/components/language-toggle.component';
import { MatchResultFxComponent } from '../../shared/components/match-result-fx.component';
import { PrivacyScreenComponent } from '../../shared/components/privacy-screen.component';
import { RulesModalComponent } from '../../shared/components/rules-modal.component';
import { SelectionArrowComponent } from '../../shared/components/selection-arrow.component';
import { SoundWaveComponent } from '../../shared/components/sound-wave.component';
import { TripleClickDirective } from '../../shared/components/triple-click.directive';
import { TurnTimerComponent } from '../../shared/components/turn-timer.component';
import { PreparationComponent } from './preparation.component';
import { PlayerPanelComponent } from './player-panel.component';

interface AbilityPicker {
  ownerId: PlayerId;
  instanceId: string;
}

interface PickerTarget {
  label: string;
  target: AbilityTarget;
}

type BotIntentView =
  | { type: 'attack'; attacker: CardInstance; targets: CardInstance[] }
  | { type: 'swap'; cards: CardInstance[] }
  | { type: 'fuse'; cards: [CardInstance, CardInstance] }
  | {
      type: 'ability';
      card: CardInstance;
      target: CardInstance | null;
      targetOwner: PlayerId | null;
    };

@Component({
  selector: 'app-game-board',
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
    FusionConfirmComponent,
    FusionFxComponent,
    LanguageToggleComponent,
    MatchResultFxComponent,
    PrivacyScreenComponent,
    RulesModalComponent,
    SelectionArrowComponent,
    SoundWaveComponent,
    TripleClickDirective,
    TurnTimerComponent,
    PreparationComponent,
    PlayerPanelComponent,
  ],
  templateUrl: './game-board.component.html',
})
export class GameBoardComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly audio = inject(AudioService);
  private readonly game = inject(LocalGameService);
  private readonly router = inject(Router);

  readonly state = this.game.state;
  readonly mode = this.game.mode;
  readonly difficulty = this.game.difficulty;
  readonly botThinking = this.game.botThinking;
  readonly botIntent = this.game.botIntent;
  readonly botActor = this.game.botActor;
  readonly dice = this.game.dice;
  readonly prompt = this.game.prompt;
  readonly error = this.game.error;
  readonly animating = this.game.animating;
  readonly battleFx = this.game.fx;
  readonly fusionFx = this.game.fusionFx;
  readonly curseFx = this.game.curseFx;
  readonly deathFx = this.game.deathFx;
  readonly hpFx = this.game.hpFx;
  readonly hiddenIds = this.game.hiddenIds;
  readonly spawnIds = this.game.spawnIds;
  readonly resultFx = this.game.resultFx;
  readonly modifierAnnouncement = this.game.modifierAnnouncement;
  readonly turnDeadline = this.game.turnDeadline;
  readonly turnDurationMs = this.game.turnDurationMs;

  readonly playerOrder = computed<PlayerId[]>(() => this.state()?.playerOrder ?? ['P1', 'P2']);
  readonly isThreePlayers = computed(() => this.playerOrder().length >= 3);
  readonly opponentIds = computed(() => this.playerOrder().filter((id) => id !== 'P1'));
  readonly modifier = computed<ArenaModifierId | null>(() => this.state()?.modifier ?? null);
  readonly eliminatedOpponentIndex = computed(() => {
    const ids = this.isThreePlayers() ? this.opponentIds() : [];
    if (ids.length !== 2) return -1;
    const state = this.state();
    return ids.findIndex((id) => state?.players[id]?.eliminated === true);
  });

  readonly suddenDeath = computed(() => {
    const state = this.state();
    return Boolean(state && state.phase === 'PLAY' && isSuddenDeathPlayers(state.players, state.playerOrder));
  });

  readonly botMode = computed(() => this.mode() === 'bot');
  readonly difficultyName = computed(() => this.difficultyText(this.difficulty()));
  readonly botTurn = computed(() => {
    if (!this.botMode()) return false;
    const state = this.state();
    if (!state) return false;
    if (state.phase === 'INITIATIVE_TIE') return true;
    if (state.pendingAttack) {
      const prompt = this.prompt();
      if (prompt) return prompt.playerId !== 'P1';
      return state.activePlayer !== null && state.activePlayer !== 'P1';
    }
    return state.phase === 'PLAY' && state.activePlayer !== null && state.activePlayer !== 'P1';
  });

  protected readonly isLandscape = signal(false);

  readonly botIntentView = computed<BotIntentView | null>(() => {
    const intent = this.botIntent();
    const state = this.state();
    if (!intent || !state || !this.botMode()) return null;

    const botId =
      this.botActor() ??
      (state.activePlayer && state.activePlayer !== 'P1' ? state.activePlayer : 'P2');
    const bot = state.players[botId];
    if (!bot) return null;

    switch (intent.type) {
      case 'attack': {
        const attacker = bot.field.find(
          (card) => card.instanceId === intent.attackerId && card.currentHp > 0,
        );
        if (!attacker) return null;
        const targets = intent.targetIds
          .map((instanceId) => {
            const owner = this.findOwner(state, instanceId);
            if (!owner || owner.playerId === botId) return null;
            return owner.card.currentHp > 0 ? owner.card : null;
          })
          .filter((card): card is CardInstance => Boolean(card));
        if (targets.length === 0) return null;
        return { type: 'attack', attacker, targets };
      }
      case 'swap': {
        const cards = bot.field.filter((card) =>
          intent.instanceIds.includes(card.instanceId),
        );
        return cards.length > 0 ? { type: 'swap', cards } : null;
      }
      case 'fuse': {
        const cards = bot.field.filter((card) =>
          intent.instanceIds.includes(card.instanceId),
        );
        if (cards.length !== 2) return null;
        return { type: 'fuse', cards: [cards[0]!, cards[1]!] };
      }
      case 'ability': {
        const card = bot.field.find(
          (candidate) => candidate.instanceId === intent.instanceId,
        );
        if (!card) return null;

        if (intent.target.kind === 'self') {
          return { type: 'ability', card, target: card, targetOwner: botId };
        }

        const owner = this.findOwner(state, intent.target.instanceId);
        if (!owner) {
          return { type: 'ability', card, target: null, targetOwner: null };
        }
        return {
          type: 'ability',
          card,
          target: owner.card,
          targetOwner: owner.playerId,
        };
      }
      default:
        return null;
    }
  });

  readonly botAttackerId = computed(() => {
    const view = this.botIntentView();
    return view?.type === 'attack' ? view.attacker.instanceId : null;
  });

  readonly botAbilityCardId = computed(() => {
    const view = this.botIntentView();
    return view?.type === 'ability' ? view.card.instanceId : null;
  });

  readonly botSwapIds = computed<ReadonlySet<string>>(() => {
    const view = this.botIntentView();
    if (!view) return new Set<string>();
    if (view.type === 'swap' || view.type === 'fuse') {
      return new Set(view.cards.map((card) => card.instanceId));
    }
    return new Set<string>();
  });

  readonly botTargetsByPlayer = computed<Partial<Record<PlayerId, string[]>>>(() => {
    const state = this.state();
    const view = this.botIntentView();
    const map: Partial<Record<PlayerId, string[]>> = {};
    if (!state || !view) return map;

    const add = (playerId: PlayerId, instanceId: string): void => {
      map[playerId] = [...(map[playerId] ?? []), instanceId];
    };

    if (view.type === 'attack') {
      for (const card of view.targets) {
        const owner = this.findOwner(state, card.instanceId);
        if (owner) add(owner.playerId, card.instanceId);
      }
    } else if (view.type === 'ability' && view.targetOwner && view.target) {
      add(view.targetOwner, view.target.instanceId);
    }
    return map;
  });

  protected botTargetsOn(playerId: PlayerId): string[] {
    return this.botTargetsByPlayer()[playerId] ?? [];
  }

  readonly botIntentText = computed<string | null>(() => {
    const view = this.botIntentView();
    if (!view) return null;

    switch (view.type) {
      case 'attack': {
        const names = this.i18n.list(
          view.targets.map((card) => cardName(this.i18n, card.definition)),
        );
        return `${cardName(this.i18n, view.attacker.definition)} → ${names}`;
      }
      case 'swap': {
        const count = view.cards.length;
        return this.i18n.t('game.botIntent.swap', {
          count,
          unit: count === 1 ? this.i18n.t('common.card') : this.i18n.t('common.cards'),
        });
      }
      case 'fuse':
        return this.i18n.t('game.botIntent.fuse', {
          first: cardName(this.i18n, view.cards[0].definition),
          second: cardName(this.i18n, view.cards[1].definition),
        });
      case 'ability': {
        const ability =
          abilityName(this.i18n, view.card.definition.active) ||
          this.i18n.t('game.botIntent.abilityFallback');
        const target = view.target
          ? cardName(this.i18n, view.target.definition)
          : cardName(this.i18n, view.card.definition);
        return this.i18n.t('game.botIntent.ability', { ability, target });
      }
      default:
        return null;
    }
  });

  readonly arrowState = computed(() => {
    const view = this.botIntentView();
    if (view?.type === 'attack') {
      return {
        attackerId: view.attacker.instanceId,
        targetId: view.targets[0]?.instanceId ?? null,
        secondaryTargetId: view.targets[1]?.instanceId ?? null,
        tone: 'rival' as const,
      };
    }
    if (view?.type === 'ability' && view.target) {
      return {
        attackerId: view.card.instanceId,
        targetId: view.target.instanceId,
        secondaryTargetId: null,
        tone: 'rival' as const,
      };
    }
    return {
      attackerId: this.selectedId(),
      targetId: this.displayTargetId(),
      secondaryTargetId: this.selectedSecondaryTarget()?.instanceId ?? null,
      tone: 'self' as const,
    };
  });

  readonly botIntentDetail = computed<string | null>(() => {
    const view = this.botIntentView();
    if (!view) return null;
    switch (view.type) {
      case 'attack':
        return this.i18n.t('game.botIntent.attackDetail');
      case 'swap':
        return this.i18n.t('game.botIntent.swapDetail');
      case 'fuse': {
        const element = view.cards[0].definition.element;
        const fusionElement: FusionElement =
          element === 'gravedad' ||
          element === 'hielo' ||
          element === 'viento' ||
          element === 'rayo' ||
          element === 'agua' ||
          element === 'oscuridad'
            ? element
            : 'fuego';
        return this.i18n.t('game.botIntent.fuseDetail', {
          element: this.i18n.td(`element.${element}`),
          fusion: this.i18n.td(fusedCardNameKey(fusionElement)),
        });
      }
      case 'ability':
        return (
          abilityText(this.i18n, view.card.definition.active) ||
          this.i18n.t('game.botIntent.abilityFallbackDetail')
        );
      default:
        return null;
    }
  });

  readonly privacyFor = signal<PlayerId | null>(null);
  readonly preparing = signal<PlayerId>('P1');
  readonly battleIntro = signal(false);
  readonly selectedAttackerId = signal<string | null>(null);
  readonly selectedTargetId = signal<string | null>(null);
  readonly selectedSecondaryTargetId = signal<string | null>(null);
  readonly splitMode = signal(false);
  readonly collapseMode = signal(false);
  readonly hoverTargetId = signal<string | null>(null);
  readonly selectedSwap = signal<ReadonlySet<string>>(new Set<string>());
  readonly swapMode = signal(false);
  readonly inspectCard = signal<CardInstance | null>(null);
  readonly rulesOpen = signal(false);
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
    const state = this.state();
    if (!state) return [];
    return state.playerOrder.map((playerId) => ({
      id: playerId,
      name: state.players[playerId].name,
      hp: state.players[playerId].hp,
      field: state.players[playerId].field,
    }));
  });

  readonly ranking = computed(() => {
    const state = this.state();
    if (!state) return [];
    return state.playerOrder
      .map((id) => ({ ...state.players[id], id }))
      .sort((a, b) => (a.placement ?? 99) - (b.placement ?? 99));
  });

  readonly turnNumber = computed(() => this.state()?.turnNumber ?? 1);
  readonly phase = computed(() => this.state()?.phase ?? 'PREPARE');
  readonly activePlayer = computed(() => this.state()?.activePlayer ?? null);
  readonly diceValue = computed(() => this.dice()?.value ?? null);
  readonly dicePurpose = computed<'attack' | 'counter' | 'initiative' | 'reroll'>(
    () => this.dice()?.purpose ?? 'attack',
  );
  readonly diceSeq = computed(() => this.dice()?.seq ?? 0);

  /** Texto corto que ocupa el centro de la barra cuando no hay dado. */
  readonly barCenter = computed(() => {
    const state = this.state();
    if (!state) return '';
    if (this.animating()) {
      return this.battleFx() ? this.i18n.t('game.resolvingAction') : this.i18n.t('game.rollingDie');
    }
    const botIntent = this.botIntentText();
    if (this.botMode() && botIntent) {
      return `${this.i18n.t('game.botPrefix')} ${botIntent}`;
    }
    if (this.botMode() && this.botTurn()) {
      return this.botThinking() ? this.i18n.t('game.botThinking') : this.i18n.t('game.botPlaying');
    }
    if (state.pendingAttack && !this.prompt()) return this.i18n.t('game.resolvingAttack');
    if (state.phase === 'INITIATIVE_TIE') return this.i18n.t('phase.tie');
    const prompt = this.prompt();
    if (prompt) {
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
    const attacker = this.selectedAttacker();
    if (attacker) {
      const target = this.selectedTarget();
      return target
        ? `${cardName(this.i18n, attacker.definition)} → ${cardName(this.i18n, target.definition)}`
        : this.i18n.t('game.attacker', { name: cardName(this.i18n, attacker.definition) });
    }
    if (state.phase === 'PLAY') {
      return state.activePlayer
        ? this.i18n.t('game.turnOf', { name: this.playerName(state.activePlayer) })
        : this.i18n.t('common.turn');
    }
    return this.i18n.t('game.resolving');
  });

  /** Línea corta de ayuda debajo de la barra. */
  readonly barDetail = computed(() => {
    const state = this.state();
    if (!state) return '';
    if (this.animating()) return this.i18n.t('game.tableUpdates');
    const botIntentDetail = this.botIntentDetail();
    if (this.botMode() && botIntentDetail) return botIntentDetail;
    if (this.botMode() && this.botTurn()) {
      return this.botThinking()
        ? this.i18n.t('game.botCalculating')
        : this.i18n.t('game.botDifficulty', { difficulty: this.difficultyName() });
    }
    if (state.pendingAttack && !this.prompt()) return this.i18n.t('game.attackResolving');
    if (state.phase === 'INITIATIVE_TIE') {
      const p1 = state.valSums?.P1 ?? 0;
      const p2 = state.valSums?.P2 ?? 0;
      return this.i18n.t('game.tieDetail', {
        p1,
        p2,
        name1: this.playerName('P1'),
        name2: this.playerName('P2'),
      });
    }
    const prompt = this.prompt();
    if (prompt) {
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
    if (state.phase === 'PLAY') {
      return this.i18n.t('game.playHelp');
    }
    return '';
  });

  readonly selectedAttacker = computed<CardInstance | null>(() => {
    const state = this.state();
    const selectedId = this.selectedAttackerId();
    if (!state || !selectedId || state.phase !== 'PLAY' || state.pendingAttack) return null;
    const owner = this.findOwner(state, selectedId);
    if (!owner || owner.playerId !== state.activePlayer) return null;
    if (owner.card.currentHp <= 0 || owner.card.actedThisTurn) return null;
    if (isFrozen(owner.card, state.turnNumber)) return null;
    return owner.card;
  });

  readonly selectedId = computed(() => this.selectedAttacker()?.instanceId ?? null);

  readonly selectedTarget = computed<CardInstance | null>(() => {
    const state = this.state();
    const targetId = this.selectedTargetId();
    const attacker = this.selectedAttacker();
    if (!state || !targetId || !attacker || state.phase !== 'PLAY' || state.pendingAttack) {
      return null;
    }
    const owner = this.findOwner(state, targetId);
    if (
      !owner ||
      owner.playerId === state.activePlayer ||
      owner.card.currentHp <= 0 ||
      !this.targetableIds().has(targetId)
    ) {
      return null;
    }
    return owner.card;
  });

  readonly selectedSecondaryTarget = computed<CardInstance | null>(() => {
    const state = this.state();
    const targetId = this.selectedSecondaryTargetId();
    const attacker = this.selectedAttacker();
    if (!state || !targetId || !attacker || state.phase !== 'PLAY' || state.pendingAttack) {
      return null;
    }
    const owner = this.findOwner(state, targetId);
    const primary = this.selectedTarget();
    const primaryOwner = primary ? this.findOwner(state, primary.instanceId) : null;
    if (
      !owner ||
      owner.playerId === state.activePlayer ||
      owner.card.currentHp <= 0 ||
      owner.card.instanceId === primary?.instanceId ||
      !this.targetableIds().has(targetId) ||
      (primaryOwner && owner.playerId !== primaryOwner.playerId)
    ) {
      return null;
    }
    return owner.card;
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
    const state = this.state();
    const attacker = this.selectedAttacker();
    if (!state || !attacker) return false;
    return state.players[state.activePlayer!].field.some(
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

  readonly targetableIds = computed<ReadonlySet<string>>(() => {
    const state = this.state();
    const attacker = this.selectedAttacker();
    if (!state || !attacker || state.phase !== 'PLAY' || state.pendingAttack) {
      return new Set<string>();
    }
    const result = new Set<string>();
    for (const playerId of state.playerOrder) {
      if (playerId === state.activePlayer) continue;
      const owner = state.players[playerId];
      if (!owner || owner.eliminated) continue;
      for (const card of owner.field) {
        if (card.currentHp > 0) result.add(card.instanceId);
      }
    }
    return result;
  });

  readonly pickerData = computed(() => {
    const pick = this.picker();
    const state = this.state();
    if (!pick || !state) return null;
    const owner = state.players[pick.ownerId];
    const card = owner.field.find((candidate) => candidate.instanceId === pick.instanceId);
    if (!card) return null;
    const ability = card.definition.active;
    if (!ability || ability.timing !== 'active') return null;

    const enemies = state.playerOrder
      .filter((id) => id !== pick.ownerId)
      .map((id) => state.players[id])
      .filter((player) => !player.eliminated);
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
            for (const ally of owner.field) {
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
            for (const enemy of enemies) {
              for (const victim of enemy.field) {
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
          for (const enemy of enemies) {
            for (const victim of enemy.field) {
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
          for (const enemy of enemies) {
            for (const victim of enemy.field) {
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

    return {
      ownerId: pick.ownerId,
      ownerName: owner.name,
      card,
      ability,
      targets,
    };
  });

  private lastTurnKey = '';

  constructor() {
    this.updateLandscape();
    const state = this.game.state();
    if (!state) {
      void this.router.navigate(['/']);
      return;
    }
    if (state.phase === 'PREPARE') {
      if (this.botMode()) {
        this.preparing.set('P1');
        this.privacyFor.set(null);
      } else {
        const first =
          state.playerOrder.find((id) => !state.players[id]?.ready) ??
          state.playerOrder[0] ??
          'P1';
        this.preparing.set(first);
        this.privacyFor.set(first);
      }
    }

    let sawPrepare = false;
    effect(() => {
      const current = this.state();
      if (!current) {
        sawPrepare = false;
        return;
      }
      if (current.phase === 'PREPARE') {
        if (untracked(() => this.audio.musicTrack()) !== null) {
          this.audio.fadeOutMusic(220);
        }
        sawPrepare = true;
        return;
      }
      if (sawPrepare && current.phase === 'PLAY') {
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
      const current = this.state();
      const key = current ? `${current.turnNumber}:${current.activePlayer}` : '';
      if (key === this.lastTurnKey) return;
      this.lastTurnKey = key;
      this.clearAttackSelection();
      this.fusionConfirm.set(null);
      this.swapMode.set(false);
      this.selectedSwap.set(new Set<string>());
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

  protected playerName(id: PlayerId): string {
    return (
      this.state()?.players[id]?.name ??
      (id === 'P1'
        ? this.i18n.t('common.player1')
        : id === 'P2'
          ? this.i18n.t('common.player2')
          : id === 'P3'
            ? this.i18n.t('common.player3')
            : this.i18n.t('common.player4'))
    );
  }

  protected difficultyText(value: BotDifficulty): string {
    switch (value) {
      case 'easy':
        return this.i18n.t('difficulty.easy');
      case 'hard':
        return this.i18n.t('difficulty.hard');
      case 'expert':
        return this.i18n.t('difficulty.expert');
      default:
        return this.i18n.t('difficulty.normal');
    }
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

  protected winnerName(): string {
    const state = this.state();
    if (!state || !state.winner) return '';
    return state.winner === 'draw' ? this.i18n.t('game.draw') : state.players[state.winner].name;
  }

  protected onPrivacyContinue(): void {
    this.privacyFor.set(null);
  }

  private humanLocked(): boolean {
    if (!this.botMode()) return false;
    const state = this.state();
    if (!state) return true;
    if (state.phase === 'INITIATIVE_TIE') return true;
    if (state.pendingAttack) {
      const prompt = this.prompt();
      return prompt ? prompt.playerId !== 'P1' : true;
    }
    return state.phase === 'PLAY' && state.activePlayer !== 'P1';
  }

  protected onPrepare(instanceIds: string[]): void {
    const playerId = this.preparing();
    this.game.prepare(playerId, instanceIds);
    if (this.game.error()) return;
    const state = this.game.state();
    if (!state) return;
    if (state.phase === 'PREPARE') {
      if (this.botMode()) {
        // El humano ya confirmó; el driver prepara a los bots y revela.
        this.preparing.set('P1');
        this.privacyFor.set(null);
        return;
      }
      const next =
        state.playerOrder.find((id) => !state.players[id]?.ready) ?? playerId;
      this.preparing.set(next);
      this.privacyFor.set(next);
    } else {
      this.privacyFor.set(null);
      this.clearAttackSelection();
    }
  }

  protected openRules(): void {
    this.audio.playSfx('ui-open');
    this.rulesOpen.set(true);
  }

  protected rollInitiative(): void {
    if (this.animating() || this.humanLocked()) return;
    this.game.rollInitiative();
  }

  protected toggleSwapMode(): void {
    if (this.animating() || this.humanLocked()) return;
    const state = this.state();
    if (!state || state.phase !== 'PLAY' || state.pendingAttack || !state.activePlayer) return;
    this.audio.playSfx('ui-toggle');
    this.swapMode.update((value) => !value);
    this.clearAttackSelection();
    this.selectedSwap.set(new Set<string>());
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating() || this.humanLocked()) return;
    const state = this.state();
    if (!state || state.phase !== 'PLAY' || state.pendingAttack || !state.activePlayer) return;
    if (state.players[ownerId]?.eliminated) return;

    if (this.swapMode()) {
      if (ownerId !== state.activePlayer || card.currentHp <= 0) return;
      const next = new Set(this.selectedSwap());
      if (next.has(card.instanceId)) next.delete(card.instanceId);
      else {
        if (next.size >= 3) return;
        next.add(card.instanceId);
      }
      this.audio.playSfx('card-select');
      this.selectedSwap.set(next);
      return;
    }

    if (ownerId === state.activePlayer) {
      if (card.currentHp <= 0 || isFrozen(card, state.turnNumber)) return;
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
        const primary = this.findOwner(state, this.selectedTargetId()!);
        if (!primary || primary.playerId !== ownerId) return;
        this.selectedSecondaryTargetId.set(card.instanceId);
      }
      return;
    }

    this.audio.playSfx('card-select');
    this.selectedTargetId.set(card.instanceId);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    // Al elegir el objetivo se abre directamente la confirmación.
    this.attackConfirm.set({ attacker, targets: [card] });
  }

  protected toggleSplitMode(): void {
    if (this.humanLocked()) return;
    if (!this.selectedAttacker()?.definition.splitAttack) return;
    this.audio.playSfx('ui-toggle');
    this.splitMode.update((value) => !value);
    this.collapseMode.set(false);
    this.selectedTargetId.set(null);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.attackConfirm.set(null);
  }

  protected toggleCollapseMode(): void {
    if (this.humanLocked()) return;
    if (!this.selectedAttacker()?.definition.collapseAttack) return;
    this.audio.playSfx('ui-toggle');
    this.collapseMode.update((value) => !value);
    this.splitMode.set(false);
    this.selectedTargetId.set(null);
    this.selectedSecondaryTargetId.set(null);
    this.hoverTargetId.set(null);
    this.attackConfirm.set(null);
  }

  protected onHoverCard(ownerId: PlayerId, card: CardInstance | null): void {
    const state = this.state();
    if (
      this.animating() ||
      !state ||
      state.phase !== 'PLAY' ||
      state.pendingAttack ||
      !state.activePlayer
    ) {
      this.hoverTargetId.set(null);
      return;
    }
    if (!card || ownerId === state.activePlayer) {
      this.hoverTargetId.set(null);
      return;
    }
    this.hoverTargetId.set(
      this.targetableIds().has(card.instanceId) ? card.instanceId : null,
    );
  }

  protected confirmAttack(): void {
    if (this.animating() || this.humanLocked()) return;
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
    if (this.humanLocked()) return;
    const pair = this.attackConfirm();
    this.attackConfirm.set(null);
    if (!pair) return;
    this.game.attack(
      pair.attacker.instanceId,
      pair.targets[0]!.instanceId,
      pair.targets[1]?.instanceId,
      this.collapseMode() ? 'collapse' : undefined,
    );
    if (this.game.error()) return;
    this.clearAttackSelection();
  }

  protected confirmFusion(): void {
    if (this.humanLocked()) return;
    const pair = this.fusionConfirm();
    this.fusionConfirm.set(null);
    if (!pair) return;
    this.game.fuse([pair.first.instanceId, pair.second.instanceId]);
    if (this.game.error()) return;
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
  }

  protected cancelAttack(): void {
    this.audio.playSfx('ui-cancel');
    this.attackConfirm.set(null);
    this.clearAttackSelection();
  }

  protected confirmSwap(): void {
    if (this.humanLocked()) return;
    const ids = [...this.selectedSwap()];
    if (ids.length === 0) return;
    this.game.swap(ids);
    if (this.game.error()) return;
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
  }

  protected cancelSwap(): void {
    this.audio.playSfx('ui-cancel');
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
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
    if (!this.canDebug()) return;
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
    const state = this.state();
    return Boolean(state && state.phase === 'PLAY' && !state.pendingAttack && !this.animating());
  }

  protected rollCurrent(): void {
    if (this.animating() || this.humanLocked()) return;
    this.game.rollCurrent();
  }

  protected respond(accept: boolean): void {
    if (this.animating() || this.humanLocked()) return;
    this.audio.playSfx(accept ? 'ui-confirm' : 'ui-cancel');
    this.game.respond(accept);
  }

  protected openPicker(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating() || this.humanLocked()) return;
    const state = this.state();
    if (!state || state.phase !== 'PLAY' || state.pendingAttack) return;
    if (state.activePlayer !== ownerId) return;
    if (state.players[ownerId].activeUsedThisTurn) return;
    if (!card.definition.active || card.definition.active.timing !== 'active') return;
    if (card.cooldownRemaining > 0 || card.currentHp <= 0) return;
    if (isFrozen(card, state.turnNumber)) return;
    this.audio.playSfx('ui-open');
    this.picker.set({ ownerId, instanceId: card.instanceId });
  }

  protected closePicker(): void {
    this.audio.playSfx('ui-close');
    this.picker.set(null);
  }

  protected activateFromPicker(target: AbilityTarget): void {
    if (this.animating() || this.humanLocked() || this.state()?.pendingAttack) return;
    const data = this.pickerData();
    if (!data) return;
    this.audio.playSfx('ui-confirm');
    this.game.activateAbility(data.card.instanceId, target);
    if (!this.game.error()) this.picker.set(null);
  }

  protected revancha(): void {
    const state = this.state();
    if (!state) return;
    this.audio.playSfx('lobby-start');
    this.rulesOpen.set(false);
    this.picker.set(null);
    this.game.restartGame();
    this.clearAttackSelection();
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
    this.preparing.set('P1');
    this.privacyFor.set(this.botMode() ? null : 'P1');
  }

  protected exitGame(): void {
    this.rulesOpen.set(false);
    this.picker.set(null);
    this.clearAttackSelection();
    this.swapMode.set(false);
    this.selectedSwap.set(new Set<string>());
    this.game.reset();
    void this.router.navigate(['/']);
  }

  protected confirmExit(): void {
    this.exitConfirm.set(false);
    this.exitGame();
  }

  private findOwner(
    state: GameState,
    instanceId: string,
  ): { playerId: PlayerId; card: CardInstance } | null {
    for (const playerId of state.playerOrder) {
      const card = state.players[playerId]?.field.find(
        (candidate) => candidate.instanceId === instanceId,
      );
      if (card) return { playerId, card };
    }
    return null;
  }
}

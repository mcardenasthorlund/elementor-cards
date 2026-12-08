import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { CardInstance, Element } from '@shared/models/card.model';
import type { AbilityTarget, AttackPrompt, GameState, PlayerId } from '@shared/models/game-state.model';
import { isSuddenDeathHp } from '@shared/engine/turn-timer';
import {
  ELEMENT_LABELS,
  difficultyLabel,
  fusedCardName,
  isFrozen,
  isFusionBase,
  type FusionElement,
} from '@shared/index';
import { LocalGameService } from '../../core/local-game.service';
import { AttackConfirmComponent } from '../../shared/components/attack-confirm.component';
import { BattleFxComponent } from '../../shared/components/battle-fx.component';
import { CardInspectComponent } from '../../shared/components/card-inspect.component';
import { CombatLogComponent } from '../../shared/components/combat-log.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { CurseFxComponent } from '../../shared/components/curse-fx.component';
import { DeathFxComponent } from '../../shared/components/death-fx.component';
import { DebugMenuComponent, type DebugPlayer } from '../../shared/components/debug-menu.component';
import { DiceRollerComponent } from '../../shared/components/dice-roller.component';
import { FusionConfirmComponent } from '../../shared/components/fusion-confirm.component';
import { FusionFxComponent } from '../../shared/components/fusion-fx.component';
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
  private readonly game = inject(LocalGameService);
  private readonly router = inject(Router);

  readonly state = this.game.state;
  readonly mode = this.game.mode;
  readonly difficulty = this.game.difficulty;
  readonly botThinking = this.game.botThinking;
  readonly botIntent = this.game.botIntent;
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
  readonly turnDeadline = this.game.turnDeadline;
  readonly turnDurationMs = this.game.turnDurationMs;

  readonly suddenDeath = computed(() => {
    const state = this.state();
    return Boolean(
      state &&
        state.phase === 'PLAY' &&
        isSuddenDeathHp(state.players.P1.hp, state.players.P2.hp),
    );
  });

  readonly botMode = computed(() => this.mode() === 'bot');
  readonly difficultyName = computed(() => difficultyLabel(this.difficulty()));
  readonly botTurn = computed(() => {
    if (!this.botMode()) return false;
    const state = this.state();
    if (!state) return false;
    if (state.phase === 'INITIATIVE_TIE') return true;
    if (state.pendingAttack) {
      const prompt = this.prompt();
      if (prompt) return prompt.playerId === 'P2';
      return state.activePlayer === 'P2';
    }
    return state.phase === 'PLAY' && state.activePlayer === 'P2';
  });

  readonly botIntentView = computed<BotIntentView | null>(() => {
    const intent = this.botIntent();
    const state = this.state();
    if (!intent || !state || !this.botMode()) return null;

    const bot = state.players.P2;
    const human = state.players.P1;

    switch (intent.type) {
      case 'attack': {
        const attacker = bot.field.find(
          (card) => card.instanceId === intent.attackerId && card.currentHp > 0,
        );
        if (!attacker) return null;
        const targets = intent.targetIds
          .map((instanceId) =>
            human.field.find(
              (card) => card.instanceId === instanceId && card.currentHp > 0,
            ),
          )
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
          return { type: 'ability', card, target: card, targetOwner: 'P2' };
        }

        const targetId = intent.target.instanceId;
        const humanTarget = human.field.find((c) => c.instanceId === targetId);
        if (humanTarget) {
          return { type: 'ability', card, target: humanTarget, targetOwner: 'P1' };
        }
        const botTarget = bot.field.find((c) => c.instanceId === targetId);
        return {
          type: 'ability',
          card,
          target: botTarget ?? null,
          targetOwner: botTarget ? 'P2' : null,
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

  readonly botTargetIdsOnP1 = computed<string[]>(() => {
    const view = this.botIntentView();
    if (!view) return [];
    if (view.type === 'attack') {
      return view.targets.map((card) => card.instanceId);
    }
    if (view.type === 'ability' && view.targetOwner === 'P1' && view.target) {
      return [view.target.instanceId];
    }
    return [];
  });

  readonly botTargetIdsOnP2 = computed<string[]>(() => {
    const view = this.botIntentView();
    if (!view) return [];
    if (view.type === 'ability' && view.targetOwner === 'P2' && view.target) {
      return [view.target.instanceId];
    }
    return [];
  });

  readonly botIntentText = computed<string | null>(() => {
    const view = this.botIntentView();
    if (!view) return null;

    switch (view.type) {
      case 'attack': {
        const names = view.targets
          .map((card) => card.definition.name)
          .join(' y ');
        return `${view.attacker.definition.name} → ${names}`;
      }
      case 'swap': {
        const count = view.cards.length;
        return `cambiará ${count} carta${count === 1 ? '' : 's'}`;
      }
      case 'fuse':
        return `fusionará ${view.cards[0].definition.name} y ${view.cards[1].definition.name}`;
      case 'ability': {
        const ability = view.card.definition.active?.name ?? 'su habilidad';
        const target = view.target?.definition.name ?? view.card.definition.name;
        return `usará ${ability} en ${target}`;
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
        return 'El Bot Sistema ha elegido atacante y objetivo.';
      case 'swap':
        return 'Estas cartas volverán al mazo; las entrantes reciben la penalización.';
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
        return `Las dos cartas de ${ELEMENT_LABELS[element]} se fusionarán en ${fusedCardName(fusionElement)}.`;
      }
      case 'ability':
        return view.card.definition.active?.text ?? 'El Bot Sistema usará una habilidad.';
      default:
        return null;
    }
  });

  readonly privacyFor = signal<PlayerId | null>(null);
  readonly preparing = signal<PlayerId>('P1');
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
    return (['P1', 'P2'] as const).map((playerId) => ({
      id: playerId,
      name: state.players[playerId].name,
      hp: state.players[playerId].hp,
      field: state.players[playerId].field,
    }));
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
      return this.battleFx() ? 'Resolviendo acción…' : 'Lanzando dado…';
    }
    const botIntent = this.botIntentText();
    if (this.botMode() && botIntent) {
      return `Bot Sistema ${botIntent}`;
    }
    if (this.botMode() && this.botTurn()) {
      return this.botThinking() ? 'Bot Sistema está pensando…' : 'Bot Sistema está jugando…';
    }
    if (state.pendingAttack && !this.prompt()) return 'Resolviendo ataque…';
    if (state.phase === 'INITIATIVE_TIE') return 'Desempate';
    const prompt = this.prompt();
    if (prompt) {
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
    const attacker = this.selectedAttacker();
    if (attacker) {
      const target = this.selectedTarget();
      return target
        ? `${attacker.definition.name} → ${target.definition.name}`
        : `Atacante: ${attacker.definition.name}`;
    }
    if (state.phase === 'PLAY') {
      return state.activePlayer ? `Turno de ${this.playerName(state.activePlayer)}` : 'Turno';
    }
    return 'Resolviendo…';
  });

  /** Línea corta de ayuda debajo de la barra. */
  readonly barDetail = computed(() => {
    const state = this.state();
    if (!state) return '';
    if (this.animating()) return 'La mesa se actualizará al terminar la animación.';
    const botIntentDetail = this.botIntentDetail();
    if (this.botMode() && botIntentDetail) return botIntentDetail;
    if (this.botMode() && this.botTurn()) {
      return this.botThinking()
        ? 'El Bot Sistema está calculando su jugada.'
        : `Bot Sistema · dificultad ${this.difficultyName()}.`;
    }
    if (state.pendingAttack && !this.prompt()) return 'El ataque se está resolviendo.';
    if (state.phase === 'INITIATIVE_TIE') {
      const p1 = state.valSums?.P1 ?? 0;
      const p2 = state.valSums?.P2 ?? 0;
      return `Empate ${p1}-${p2}. Un d6 decide: par ${this.playerName('P1')}, impar ${this.playerName('P2')}.`;
    }
    const prompt = this.prompt();
    if (prompt) {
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
    if (this.selectedAttacker()) {
      if (this.sameTypeFusionAvailable()) {
        const element = this.selectedAttacker()?.definition.element;
        return `Toca otra carta de ${element ? ELEMENT_LABELS[element] : 'Fuego'} para fusionarlas.`;
      }
      return this.selectedTarget()
        ? 'La flecha marca a quién vas a atacar.'
        : 'Toca una carta rival para elegir el objetivo.';
    }
    if (state.phase === 'PLAY') {
      return 'Elige una carta para atacar o cambia cartas de tu mesa. Una carta ataca una vez por turno.';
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
    const defenderId = this.opponent(state.activePlayer);
    const card = state.players[defenderId].field.find(
      (candidate) => candidate.instanceId === targetId,
    );
    if (!card || card.currentHp <= 0 || !this.targetableIds().has(targetId)) return null;
    return card;
  });

  readonly selectedSecondaryTarget = computed<CardInstance | null>(() => {
    const state = this.state();
    const targetId = this.selectedSecondaryTargetId();
    const attacker = this.selectedAttacker();
    if (!state || !targetId || !attacker || state.phase !== 'PLAY' || state.pendingAttack) {
      return null;
    }
    const defenderId = this.opponent(state.activePlayer);
    const card = state.players[defenderId].field.find(
      (candidate) => candidate.instanceId === targetId,
    );
    if (
      !card ||
      card.currentHp <= 0 ||
      card.instanceId === this.selectedTarget()?.instanceId ||
      !this.targetableIds().has(targetId)
    ) {
      return null;
    }
    return card;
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
    const defenderId = this.opponent(state.activePlayer);
    const defender = state.players[defenderId];
    const result = new Set<string>();
    for (const card of defender.field) {
      if (card.currentHp <= 0) continue;
      result.add(card.instanceId);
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

    const enemy = state.players[this.opponent(pick.ownerId)];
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
            for (const ally of owner.field) {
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
            for (const victim of enemy.field) {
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
          for (const victim of enemy.field) {
            if (victim.currentHp <= 0) continue;
            targets.push({
              label: `${effect.amount} de daño a ${victim.definition.name} · ${victim.currentHp}/${victim.maxHp}`,
              target: { kind: 'card', instanceId: victim.instanceId },
            });
          }
          break;
        }
        case 'freezeCard': {
          for (const victim of enemy.field) {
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
        const first = state.players.P1.ready ? 'P2' : 'P1';
        this.preparing.set(first);
        this.privacyFor.set(first);
      }
    }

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

  protected playerName(id: PlayerId): string {
    return this.state()?.players[id].name ?? (id === 'P1' ? 'Jugador 1' : 'Jugador 2');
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
      case 'PLAY':
        return 'Turno';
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

  private humanLocked(): boolean {
    if (!this.botMode()) return false;
    const state = this.state();
    if (!state) return true;
    if (state.phase === 'INITIATIVE_TIE') return true;
    if (state.pendingAttack) {
      const prompt = this.prompt();
      return prompt ? prompt.playerId === 'P2' : true;
    }
    return state.phase === 'PLAY' && state.activePlayer === 'P2';
  }

  protected onPrepare(instanceIds: string[]): void {
    const playerId = this.preparing();
    this.game.prepare(playerId, instanceIds);
    if (this.game.error()) return;
    const state = this.game.state();
    if (!state) return;
    if (state.phase === 'PREPARE') {
      if (this.botMode()) {
        // El humano ya confirmó; el driver prepara al bot y revela.
        this.preparing.set('P1');
        this.privacyFor.set(null);
        return;
      }
      const next: PlayerId = playerId === 'P1' ? 'P2' : 'P1';
      this.preparing.set(next);
      this.privacyFor.set(next);
    } else {
      this.privacyFor.set(null);
      this.clearAttackSelection();
    }
  }

  protected rollInitiative(): void {
    if (this.animating() || this.humanLocked()) return;
    this.game.rollInitiative();
  }

  protected toggleSwapMode(): void {
    if (this.animating() || this.humanLocked()) return;
    const state = this.state();
    if (!state || state.phase !== 'PLAY' || state.pendingAttack || !state.activePlayer) return;
    this.swapMode.update((value) => !value);
    this.clearAttackSelection();
    this.selectedSwap.set(new Set<string>());
  }

  protected onFieldCardClick(ownerId: PlayerId, card: CardInstance): void {
    if (this.animating() || this.humanLocked()) return;
    const state = this.state();
    if (!state || state.phase !== 'PLAY' || state.pendingAttack || !state.activePlayer) return;

    if (this.swapMode()) {
      if (ownerId !== state.activePlayer || card.currentHp <= 0) return;
      const next = new Set(this.selectedSwap());
      if (next.has(card.instanceId)) next.delete(card.instanceId);
      else {
        if (next.size >= 3) return;
        next.add(card.instanceId);
      }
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
    // Al elegir el objetivo se abre directamente la confirmación.
    this.attackConfirm.set({ attacker, targets: [card] });
  }

  protected toggleSplitMode(): void {
    if (this.humanLocked()) return;
    if (!this.selectedAttacker()?.definition.splitAttack) return;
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
    this.fusionConfirm.set(null);
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
  }

  protected closeAttackConfirm(): void {
    this.attackConfirm.set(null);
    // Mantiene el atacante seleccionado para poder elegir otro objetivo.
    this.selectedTargetId.set(null);
    this.hoverTargetId.set(null);
  }

  protected cancelAttack(): void {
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
    this.picker.set({ ownerId, instanceId: card.instanceId });
  }

  protected closePicker(): void {
    this.picker.set(null);
  }

  protected activateFromPicker(target: AbilityTarget): void {
    if (this.animating() || this.humanLocked() || this.state()?.pendingAttack) return;
    const data = this.pickerData();
    if (!data) return;
    this.game.activateAbility(data.card.instanceId, target);
    if (!this.game.error()) this.picker.set(null);
  }

  protected revancha(): void {
    const state = this.state();
    if (!state) return;
    this.logOpen.set(false);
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
    this.logOpen.set(false);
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
    for (const playerId of ['P1', 'P2'] as const) {
      const card = state.players[playerId].field.find(
        (candidate) => candidate.instanceId === instanceId,
      );
      if (card) return { playerId, card };
    }
    return null;
  }
}

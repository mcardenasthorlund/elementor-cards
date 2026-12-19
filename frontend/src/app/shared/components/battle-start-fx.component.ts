import { Component, DestroyRef, inject, input, output, effect } from '@angular/core';
import type { CardDefinition, CardInstance, Element } from '@shared/models/card.model';
import { BATTLE_INTRO_MS } from '@shared/index';
import { AudioService } from '../../core/audio.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { ElementalCardComponent } from './elemental-card.component';

const RINGS = [0, 1, 2];
const PARTICLES = Array.from({ length: 14 }, (_, index) => index);

interface ShowcaseOptions {
  instanceId: string;
  element: Element;
  nameKey: string;
  name: string;
  atk: number;
  ca: number;
  val: number;
  hp: number;
}

/** Carta de exhibición para la cinemática: usa el arte y el marco reales. */
function showcaseCard(options: ShowcaseOptions): CardInstance {
  const definition: CardDefinition = {
    id: options.instanceId,
    name: options.name,
    nameKey: options.nameKey,
    element: options.element,
    val: options.val,
    hp: options.hp,
    atk: options.atk,
    damage: [0, 0, 0, 0, 0, 0],
    ca: options.ca,
    passive: null,
    active: null,
    tier: 2,
  };

  return {
    instanceId: options.instanceId,
    definition,
    currentHp: options.hp,
    maxHp: options.hp,
    cooldownRemaining: 0,
    atkModifier: 0,
    nextRollModifier: 0,
    actedThisTurn: false,
    exhaustedUntilTurn: 0,
    attacksReceived: 0,
    survivedAttack: false,
    revealed: true,
  };
}

@Component({
  selector: 'app-battle-start-fx',
  standalone: true,
  imports: [ElementalCardComponent],
  template: `
    @if (active()) {
      <div
        class="battle-start"
        role="presentation"
        [style.--battle-intro-ms]="duration + 'ms'"
      >
        <div class="battle-start__backdrop" aria-hidden="true"></div>

        <div class="battle-start__stage" aria-hidden="true">
          <div class="battle-start__card battle-start__card--left">
            <app-elemental-card [card]="deathCard" />
          </div>
          <div class="battle-start__card battle-start__card--right">
            <app-elemental-card [card]="angelCard" />
          </div>

          <div class="battle-start__impact">
            <span class="battle-start__flash"></span>
            @for (ring of rings; track ring) {
              <span
                class="battle-start__ring"
                [style.--ring-index]="ring"
              ></span>
            }
            @for (particle of particles; track particle) {
              <span
                class="battle-start__particle"
                [class.battle-start__particle--angel]="particle % 2 === 0"
                [style.--particle-angle]="particle * (360 / particles.length) + 'deg'"
                [style.--particle-distance]="78 + (particle % 5) * 24 + 'px'"
              ></span>
            }
          </div>
        </div>

        <p class="battle-start__title" role="status">
          {{ i18n.t('fx.battleStart') }}
        </p>
      </div>
    }
  `,
})
export class BattleStartFxComponent {
  protected readonly i18n = inject(I18nService);
  private readonly audio = inject(AudioService);
  readonly active = input(false);
  readonly done = output<void>();

  protected readonly duration = BATTLE_INTRO_MS;
  protected readonly rings = RINGS;
  protected readonly particles = PARTICLES;

  protected readonly deathCard = showcaseCard({
    instanceId: 'battle-start-death',
    element: 'oscuridad',
    nameKey: 'card.name.fusion.oscuridad',
    name: 'La Muerte',
    atk: 7,
    ca: 4,
    val: 5,
    hp: 11,
  });

  protected readonly angelCard = showcaseCard({
    instanceId: 'battle-start-angel',
    element: 'luz',
    nameKey: 'card.name.fusion.luz',
    name: 'Arcángel',
    atk: 6,
    ca: 3,
    val: 5,
    hp: 11,
  });

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.clearTimer());

    effect((onCleanup) => {
      if (!this.active()) return;
      this.clearTimer();
      this.audio.fadeOutMusic(140);
      this.audio.playBattleStart(this.duration);
      this.timer = setTimeout(() => {
        this.timer = null;
        this.audio.playMusic('game-calm', { fadeInMs: 900 });
        this.done.emit();
      }, BATTLE_INTRO_MS + 60);
      onCleanup(() => this.clearTimer());
    });
  }

  private clearTimer(): void {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
  }
}

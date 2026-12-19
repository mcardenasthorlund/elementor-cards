import {
  ELEMENT_LABELS,
  type CardDefinition,
  type CardInstance,
  type Element,
} from '@shared/models/card.model';
import { damageTableForAtk } from '@shared/engine/damage';
import { cardArtFor } from './card-art';

type FusionElement = Exclude<Element, 'arcoiris'>;

export const START_FUSION_ELEMENTS: readonly FusionElement[] = [
  'fuego',
  'gravedad',
  'hielo',
  'viento',
  'rayo',
  'agua',
  'oscuridad',
  'luz',
  'tierra',
];

export interface StartCardSprite {
  key: string;
  element: FusionElement;
  tier: 1 | 2;
  art: string;
}

/** Los 18 artes disponibles: 9 elementos en nivel 1 y nivel 2. */
export const START_CARD_SPRITES: readonly StartCardSprite[] =
  START_FUSION_ELEMENTS.flatMap((element) =>
    ([1, 2] as const).map((tier) => ({
      key: `${element}-${tier}`,
      element,
      tier,
      art: cardArtFor({ element, tier }),
    })),
  );

interface ShowcaseCardOptions {
  sprite: StartCardSprite;
  side: 'left' | 'right';
}

/** Carta de exhibición completa para la pantalla de inicio. */
export function createStartShowcaseCard({
  sprite,
  side,
}: ShowcaseCardOptions): CardInstance {
  const fused = sprite.tier === 2;
  const hp = fused ? 11 : 7;
  const atk = fused ? 6 : 4;
  const id = `start-${side}-${sprite.key}`;
  const definition: CardDefinition = {
    id,
    name: ELEMENT_LABELS[sprite.element],
    nameKey: fused
      ? `card.name.fusion.${sprite.element}`
      : `element.${sprite.element}`,
    element: sprite.element,
    val: fused ? 5 : 3,
    hp,
    atk,
    damage: damageTableForAtk(atk),
    ca: Math.ceil(atk / 2),
    passive: null,
    active: null,
    tier: sprite.tier,
    fusionPassive: null,
    splitAttack: fused,
    collapseAttack: false,
  };

  return {
    instanceId: id,
    definition,
    currentHp: hp,
    maxHp: hp,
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

function spriteKeyOf(card: CardInstance): string {
  return `${card.definition.element}-${card.definition.tier ?? 1}`;
}

function pickSprite(
  candidates: readonly StartCardSprite[],
  random: () => number,
): StartCardSprite {
  const value = Math.max(0, Math.min(0.999999, random()));
  return candidates[Math.floor(value * candidates.length)]!;
}

/**
 * Elige una pareja de cartas de distinto elemento y sin repetir las cartas de
 * la pareja anterior. La selección es aleatoria pero siempre válida.
 */
export function pickStartPair(
  previous: readonly CardInstance[] | null = null,
  random: () => number = Math.random,
): [CardInstance, CardInstance] {
  const previousKeys = new Set((previous ?? []).map(spriteKeyOf));
  const available = START_CARD_SPRITES.filter((sprite) => !previousKeys.has(sprite.key));
  const pool = available.length >= 2 ? available : START_CARD_SPRITES;

  const first = pickSprite(pool, random);
  const secondCandidates = pool.filter(
    (sprite) => sprite.element !== first.element && sprite.key !== first.key,
  );
  const second = pickSprite(
    secondCandidates.length > 0 ? secondCandidates : START_CARD_SPRITES.filter((s) => s.element !== first.element),
    random,
  );

  return [
    createStartShowcaseCard({ sprite: first, side: 'left' }),
    createStartShowcaseCard({ sprite: second, side: 'right' }),
  ];
}

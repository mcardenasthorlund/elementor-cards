import {
  ELEMENT_LABELS,
  type AbilityEffect,
  type CardAbility,
  type CardDefinition,
  type CardInstance,
  type Element,
} from '../models/card.model';
import { DECK_SIZE, type GameState, type PlayerId } from '../models/game-state.model';
import { caForAtk, damageTableForAtk } from '../engine/damage';
import { randomBetween, randomChance, randomInt, shuffleInPlace } from '../engine/rng';

export const BASE_ELEMENTS: Element[] = [
  'rayo',
  'viento',
  'agua',
  'luz',
  'oscuridad',
  'tierra',
  'hielo',
  'fuego',
  'gravedad',
];

type PassiveFactory = (state: GameState, element: Element) => CardAbility;

function otherElement(state: GameState, own: Element): Element {
  const pool = BASE_ELEMENTS.filter((candidate) => candidate !== own);
  return pool[randomInt(state, pool.length)]!;
}

const PASSIVE_FACTORIES: PassiveFactory[] = [
  (state) => {
    const rolls = randomChance(state, 0.5) ? [5, 6] : [4, 5, 6];
    return {
      name: 'Descarga rápida',
      text: `Pasiva: si saca ${rolls.join(' o ')} en el dado de ataque, inflige +1 de daño.`,
      timing: 'passive',
      cooldown: 0,
      effects: [{ type: 'bonusDamageIfRoll', rolls, amount: 1 }],
    };
  },
  (state, element) => {
    const target = otherElement(state, element);
    return {
      name: 'Ventaja elemental',
      text: `Pasiva: +2 de daño contra cartas de ${ELEMENT_LABELS[target]}.`,
      timing: 'passive',
      cooldown: 0,
      effects: [{ type: 'bonusDamageVsElement', element: target, amount: 2 }],
    };
  },
  (state, element) => {
    const target = otherElement(state, element);
    return {
      name: 'Afinidad elemental',
      text: `Pasiva: contra cartas de ${ELEMENT_LABELS[target]}, su dado nunca baja de 3.`,
      timing: 'passive',
      cooldown: 0,
      effects: [{ type: 'minRollVsElement', element: target, min: 3 }],
    };
  },
  () => ({
    name: 'Ola envolvente',
    text: 'Pasiva: si contraataca con éxito, resta 1 al próximo dado del atacante.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'modifyNextRoll', amount: -1 }],
  }),
  () => ({
    name: 'Contragolpe',
    text: 'Pasiva: su contraataque inflige +1 de daño.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'bonusCounterDamage', amount: 1 }],
  }),
  () => ({
    name: 'Cimientos sólidos',
    text: 'Pasiva: +1 de daño en su contraataque si sobrevive al ataque.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'bonusCounterIfSurvived', amount: 1 }],
  }),
  () => ({
    name: 'Ascua viva',
    text: 'Pasiva: su contraataque inflige +2 de daño.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'bonusCounterDamage', amount: 2 }],
  }),
  () => ({
    name: 'Piel pétrea',
    text: 'Pasiva: reduce 1 el daño de cada ataque recibido.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'damageReduction', amount: 1 }],
  }),
  () => ({
    name: 'Regeneración',
    text: 'Pasiva: recupera 1 de VID al inicio de tu turno.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'regen', amount: 1 }],
  }),
  () => ({
    name: 'Furia herida',
    text: 'Pasiva: +2 de daño mientras esté por debajo de la mitad de su vida.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'bonusDamageIfLowHp', amount: 2 }],
  }),
  () => ({
    name: 'Sed de batalla',
    text: 'Pasiva: recupera 1 de VID cuando inflige daño con un ataque.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'lifesteal', amount: 1 }],
  }),
];

type ActiveFactory = (state: GameState) => CardAbility;

const ACTIVE_FACTORIES: ActiveFactory[] = [
  () => ({
    name: 'Remanso curativo',
    text: 'CD 3: cura 2 de VID a una carta aliada.',
    timing: 'active',
    cooldown: 3,
    effects: [{ type: 'heal', amount: 2, target: 'ally' }],
  }),
  () => ({
    name: 'Bendición',
    text: 'CD 3: cura 2 de VID a esta carta.',
    timing: 'active',
    cooldown: 3,
    effects: [{ type: 'heal', amount: 2, target: 'self' }],
  }),
  () => ({
    name: 'Ímpetu',
    text: 'CD 3: +2 de ATQ a esta carta hasta el final del turno.',
    timing: 'active',
    cooldown: 3,
    effects: [{ type: 'modifyAtk', amount: 2, target: 'self' }],
  }),
  () => ({
    name: 'Entumecer',
    text: 'CD 3: -2 de ATQ a una carta rival hasta el final del turno.',
    timing: 'active',
    cooldown: 3,
    effects: [{ type: 'modifyAtk', amount: -2, target: 'defender' }],
  }),
  () => ({
    name: 'Descarga',
    text: 'CD 3: inflige 2 de daño a una carta rival.',
    timing: 'active',
    cooldown: 3,
    effects: [{ type: 'directCardDamage', amount: 2 }],
  }),
  () => ({
    name: 'Bloqueo firme',
    text: 'CD 3: bloquea 2 de daño cuando esta carta es atacada.',
    timing: 'onDefend',
    cooldown: 3,
    effects: [{ type: 'blockDamage', amount: 2 }],
  }),
  () => ({
    name: 'Presión abisal',
    text: 'CD 3: bloquea 3 de daño cuando esta carta es atacada.',
    timing: 'onDefend',
    cooldown: 3,
    effects: [{ type: 'blockDamage', amount: 3 }],
  }),
  () => ({
    name: 'Corriente esquiva',
    text: 'CD 3: bloquea por completo el ataque que recibe.',
    timing: 'onDefend',
    cooldown: 3,
    effects: [{ type: 'blockAllDamage' }],
  }),
  () => ({
    name: 'Torbellino',
    text: 'CD 3: si el atacante saca 5 o 6, le obliga a repetir el dado.',
    timing: 'onDefend',
    cooldown: 3,
    effects: [{ type: 'forceRerollIfRoll', rolls: [5, 6] }],
  }),
];

/** Distribución de vida pedida para cartas normales. */
export function rollCardHp(state: GameState): number {
  const roll = randomInt(state, 100);
  if (roll < 10) return 5;
  if (roll < 35) return 6;
  if (roll < 70) return 7;
  if (roll < 90) return 8;
  if (roll < 96) return 9;
  return 10;
}

function buildDefinition(
  playerId: PlayerId,
  slot: number,
  element: Element,
  name: string,
  hp: number,
  atk: number,
  val: number,
  passive: CardAbility | null,
  active: CardAbility | null,
): CardDefinition {
  return {
    id: `${playerId}-${slot}-${element}`,
    name,
    element,
    val,
    hp,
    atk,
    damage: damageTableForAtk(atk),
    ca: caForAtk(atk),
    passive,
    active,
  };
}

function createInstance(
  playerId: PlayerId,
  slot: number,
  definition: CardDefinition,
): CardInstance {
  return {
    instanceId: `${playerId}-${slot}-${definition.element}`,
    definition,
    currentHp: definition.hp,
    maxHp: definition.hp,
    cooldownRemaining: 0,
    atkModifier: 0,
    nextRollModifier: 0,
    actedThisTurn: false,
    exhaustedUntilTurn: 0,
    attacksReceived: 0,
    survivedAttack: false,
    revealed: false,
  };
}

export const SPECIAL_CARD_NAME = 'Prisma Arcoíris';

export function createSpecialCard(playerId: PlayerId, slot = 0): CardInstance {
  const definition = buildDefinition(
    playerId,
    slot,
    'arcoiris',
    SPECIAL_CARD_NAME,
    11,
    10,
    5,
    null,
    null,
  );
  return createInstance(playerId, slot, definition);
}

export const FUSED_FIRE_NAME = 'Magma';
export const FUSED_GRAVITY_NAME = 'Galaxia';
export const FUSED_ICE_NAME = 'Permafrost';
export const FUSED_AIR_NAME = 'Tornado';
export const FUSED_LIGHTNING_NAME = 'Tormenta';
export const FUSED_WATER_NAME = 'Tsunami';
export const FUSED_DEATH_NAME = 'La Muerte';
export const FUSED_LIGHT_NAME = 'Arcángel';
export const FUSED_EARTH_NAME = 'Isla';

export type FusionElement =
  | 'fuego'
  | 'gravedad'
  | 'hielo'
  | 'viento'
  | 'rayo'
  | 'agua'
  | 'oscuridad'
  | 'luz'
  | 'tierra';

const FUSION_ELEMENTS: readonly Element[] = [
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

export function isFusionElement(element: Element): element is FusionElement {
  return FUSION_ELEMENTS.includes(element);
}

const FUSED_SUFFIX: Record<FusionElement, string> = {
  fuego: 'magma',
  gravedad: 'galaxia',
  hielo: 'permafrost',
  viento: 'tornado',
  rayo: 'tormenta',
  agua: 'tsunami',
  oscuridad: 'muerte',
  luz: 'arcangel',
  tierra: 'isla',
};

const FUSED_PASSIVE_NAME: Record<FusionElement, string> = {
  fuego: 'Fusión ígnea',
  gravedad: 'Fusión gravitatoria',
  hielo: 'Fusión glacial',
  viento: 'Fusión eólica',
  rayo: 'Fusión eléctrica',
  agua: 'Fusión acuática',
  oscuridad: 'Aura de muerte',
  luz: 'Fusión radiante',
  tierra: 'Colapso',
};

export function isFusionBase(card: CardInstance): boolean {
  return (
    FUSION_ELEMENTS.includes(card.definition.element) &&
    (card.definition.tier ?? 1) === 1
  );
}

export function fusedCardName(element: FusionElement): string {
  switch (element) {
    case 'gravedad':
      return FUSED_GRAVITY_NAME;
    case 'hielo':
      return FUSED_ICE_NAME;
    case 'viento':
      return FUSED_AIR_NAME;
    case 'rayo':
      return FUSED_LIGHTNING_NAME;
    case 'agua':
      return FUSED_WATER_NAME;
    case 'oscuridad':
      return FUSED_DEATH_NAME;
    case 'luz':
      return FUSED_LIGHT_NAME;
    case 'tierra':
      return FUSED_EARTH_NAME;
    default:
      return FUSED_FIRE_NAME;
  }
}

/** ATQ de la fusión: mismos valores normales, cargado a los más altos. */
export function rollFusedAtk(state: GameState): number {
  const roll = randomInt(state, 100);
  if (roll < 5) return 2;
  if (roll < 13) return 3;
  if (roll < 25) return 4;
  if (roll < 45) return 5;
  if (roll < 70) return 6;
  return 7;
}

function createFusionActive(element: FusionElement): CardAbility | null {
  switch (element) {
    case 'luz':
      return {
        name: 'Castigo Divino',
        text: 'CD 4: quita el próximo turno al rival.',
        timing: 'active',
        cooldown: 4,
        effects: [{ type: 'skipOpponentTurn' }],
      };
    case 'hielo':
      return {
        name: 'Congelación ártica',
        text: 'CD 3: congela una carta rival durante su próximo turno.',
        timing: 'active',
        cooldown: 3,
        effects: [{ type: 'freezeCard', durationTurns: 1 }],
      };
    case 'viento':
      return {
        name: 'Reflectación ventosa',
        text: 'CD 3 (defensa): refleja el daño del ataque a la carta atacante.',
        timing: 'onDefend',
        cooldown: 3,
        effects: [{ type: 'reflectDamage' }],
      };
    case 'rayo':
      return {
        name: 'Encadenación eléctrica',
        text: 'CD 3: el próximo ataque de Tormenta encadena 100 % / 75 % / 50 % a tres cartas.',
        timing: 'active',
        cooldown: 3,
        effects: [{ type: 'chainAttack' }],
      };
    case 'agua':
      return {
        name: 'Regeneración acuática',
        text: 'CD 3: cura 3 de VID a todo el equipo y gasta el turno.',
        timing: 'active',
        cooldown: 3,
        endsTurn: true,
        effects: [{ type: 'teamHeal', amount: 3 }],
      };
    default:
      return null;
  }
}

function createFusionPassive(element: FusionElement): CardAbility {
  const gravity = element === 'gravedad';
  const death = element === 'oscuridad';
  const magma = element === 'fuego';
  const island = element === 'tierra';

  return {
    name: FUSED_PASSIVE_NAME[element],
    text: gravity
      ? 'Recibe un 50 % menos de daño de los ataques, pero los contraataques que recibe hacen un 50 % más de daño y su dado favorece los valores altos. Además, al atacar puede repartir el daño entre dos cartas rivales.'
      : death
        ? 'Mientras La Muerte esté viva, cada carta rival que ataque recibe 1 de daño después del contraataque. Además, al atacar puede repartir el daño entre dos cartas rivales.'
        : magma
          ? 'Aniquilación ígnea: en cada ataque dividido, un objetivo recibe el 100 % del daño y el otro el 50 %, elegido al azar.'
          : island
            ? 'Ataque dividido común. Además puede usar Colapso una vez: golpea al 100 % a todas las cartas rivales, se sacrifica sin quitarte vida y deja una sustituta al 50 % de VID.'
            : 'Al atacar puede repartir el daño entre dos cartas rivales.',
    timing: 'passive',
    cooldown: 0,
    effects: gravity
      ? [
          { type: 'incomingAttackMultiplier', factor: 0.5 },
          { type: 'incomingCounterMultiplier', factor: 1.5 },
          { type: 'counterRollBias', weights: [1, 1, 1, 2, 3, 4] },
        ]
      : death
        ? [{ type: 'punishRivalAttackers', amount: 1 }]
        : magma
          ? [{ type: 'magmaSplitDamage' }]
          : [],
  };
}

/**
 * Carta resultante de fusionar dos cartas del mismo elemento (Fuego, Gravedad,
 * Hielo, Viento, Rayo, Agua, Oscuridad, Luz o Tierra): 11 de VID, pasiva normal
 * heredada y su habilidad fija de fusión.
 */
export function createFusedCard(
  state: GameState,
  playerId: PlayerId,
  slot: number,
  element: FusionElement,
  inheritedPassive: CardAbility | null,
): CardInstance {
  const atk = rollFusedAtk(state);
  const name = fusedCardName(element);
  const definition = buildDefinition(
    playerId,
    slot,
    element,
    name,
    11,
    atk,
    5,
    inheritedPassive,
    createFusionActive(element),
  );
  const card = createInstance(playerId, slot, definition);
  const suffix = FUSED_SUFFIX[element];
  // Id propio para no chocar con la carta que ocupaba el hueco.
  card.instanceId = `${playerId}-${slot}-${suffix}`;
  card.definition.id = `${playerId}-${slot}-${suffix}`;
  card.definition.tier = 2;
  card.definition.splitAttack = true;
  card.definition.collapseAttack = element === 'tierra';
  card.definition.fusionPassive = createFusionPassive(element);
  return card;
}

export function createFusedFireCard(
  state: GameState,
  playerId: PlayerId,
  slot: number,
  inheritedPassive: CardAbility | null,
): CardInstance {
  return createFusedCard(state, playerId, slot, 'fuego', inheritedPassive);
}

function generateNormalCard(
  state: GameState,
  playerId: PlayerId,
  slot: number,
  element: Element,
): CardInstance {
  const hp = rollCardHp(state);
  const atk = randomBetween(state, 2, 7);
  const val = randomBetween(state, 1, 5);
  const passive = PASSIVE_FACTORIES[randomInt(state, PASSIVE_FACTORIES.length)]!(state, element);
  const active = randomChance(state, 0.35)
    ? ACTIVE_FACTORIES[randomInt(state, ACTIVE_FACTORIES.length)]!(state)
    : null;
  const definition = buildDefinition(
    playerId,
    slot,
    element,
    ELEMENT_LABELS[element],
    hp,
    atk,
    val,
    passive,
    active,
  );
  return createInstance(playerId, slot, definition);
}

/** Crea una carta normal del elemento pedido (para herramientas de prueba). */
export function createElementCard(
  state: GameState,
  playerId: PlayerId,
  slot: number,
  element: Element,
): CardInstance {
  return generateNormalCard(state, playerId, slot, element);
}

/**
 * Reparte los 20 elementos del mazo: garantiza al menos una carta de cada uno
 * de los 9 elementos y completa el resto al azar. Así Gravedad (y cualquier
 * otro elemento) siempre existe en la partida.
 */
function buildElementBag(state: GameState): Element[] {
  const elements: Element[] = [...BASE_ELEMENTS];
  while (elements.length < DECK_SIZE) {
    elements.push(BASE_ELEMENTS[randomInt(state, BASE_ELEMENTS.length)]!);
  }
  return shuffleInPlace(state, elements);
}

/**
 * Genera un mazo de 20 cartas. Tira un único 1 % para decidir si la carta
 * especial arcoíris existe en ese mazo; si sale, sustituye una carta de un
 * elemento repetido para no dejar ningún elemento fuera.
 */
export function generateDeck(state: GameState, playerId: PlayerId): CardInstance[] {
  const elements = buildElementBag(state);
  let specialSlot = -1;
  if (randomChance(state, 0.01)) {
    const counts = new Map<Element, number>();
    for (const element of elements) {
      counts.set(element, (counts.get(element) ?? 0) + 1);
    }
    const candidates = elements
      .map((element, index) => ({ element, index }))
      .filter(({ element }) => (counts.get(element) ?? 0) > 1);
    specialSlot = candidates[randomInt(state, candidates.length)]?.index ?? -1;
  }

  const deck: CardInstance[] = [];
  for (let slot = 0; slot < DECK_SIZE; slot += 1) {
    deck.push(
      slot === specialSlot
        ? createSpecialCard(playerId, slot)
        : generateNormalCard(state, playerId, slot, elements[slot]!),
    );
  }
  return deck;
}

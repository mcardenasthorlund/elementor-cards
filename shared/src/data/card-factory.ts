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
import { randomBetween, randomChance, randomInt } from '../engine/rng';

export const BASE_ELEMENTS: Element[] = [
  'rayo',
  'viento',
  'agua',
  'luz',
  'oscuridad',
  'tierra',
  'hielo',
  'fuego',
];

const ELEMENT_NAMES: Record<Exclude<Element, 'arcoiris'>, { prefixes: string[]; suffixes: string[] }> = {
  rayo: {
    prefixes: ['Chispa', 'Centella', 'Furia', 'Relámpago', 'Trueno'],
    suffixes: ['de Tormenta', 'del Cielo', 'de Cumbre', 'Errante', 'Ardiente'],
  },
  viento: {
    prefixes: ['Brisa', 'Ráfaga', 'Vendaval', 'Susurro', 'Aliento'],
    suffixes: ['Errante', 'Cortante', 'de Cumbre', 'del Alba', 'Veloz'],
  },
  agua: {
    prefixes: ['Gota', 'Marea', 'Abismo', 'Corriente', 'Ola'],
    suffixes: ['de Manantial', 'Creciente', 'Marino', 'Profunda', 'Serena'],
  },
  luz: {
    prefixes: ['Destello', 'Aurora', 'Sol', 'Alba', 'Rayo'],
    suffixes: ['del Alba', 'Radiante', 'del Cenit', 'Puro', 'Eterno'],
  },
  oscuridad: {
    prefixes: ['Sombra', 'Eco', 'Eclipse', 'Manto', 'Susurro'],
    suffixes: ['Susurrante', 'Nocturno', 'Profundo', 'Oculto', 'Sombrío'],
  },
  tierra: {
    prefixes: ['Guijarro', 'Muralla', 'Roca', 'Coloso', 'Cimiento'],
    suffixes: ['Firme', 'de Granito', 'Ancestral', 'Sólido', 'Eterno'],
  },
  hielo: {
    prefixes: ['Escarcha', 'Ventisca', 'Bloque', 'Cristal', 'Aliento'],
    suffixes: ['Cortante', 'Glaciar', 'Gélido', 'Polar', 'Helado'],
  },
  fuego: {
    prefixes: ['Brasa', 'Llama', 'Ascua', 'Pira', 'Fulgor'],
    suffixes: ['Ardiente', 'Viva', 'Incandescente', 'Feroz', 'Eterna'],
  },
};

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
    name: 'Manto sombrío',
    text: 'Pasiva: no puede ser objetivo mientras tenga otra carta aliada viva.',
    timing: 'passive',
    cooldown: 0,
    effects: [{ type: 'untargetableWhileAlly' }],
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
    attacksReceived: 0,
    survivedAttack: false,
    revealed: false,
  };
}

function cardName(state: GameState, element: Element, used: Set<string>): string {
  const parts = ELEMENT_NAMES[element as Exclude<Element, 'arcoiris'>];
  const prefix = parts.prefixes[randomInt(state, parts.prefixes.length)]!;
  const suffix = parts.suffixes[randomInt(state, parts.suffixes.length)]!;
  let base = `${prefix} ${suffix}`;
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let index = 2;
  while (used.has(`${base} ${index}`)) index += 1;
  base = `${base} ${index}`;
  used.add(base);
  return base;
}

export const SPECIAL_CARD_NAME = 'Prisma Arcoíris';

function createSpecial(playerId: PlayerId, slot: number): CardInstance {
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

function generateNormalCard(
  state: GameState,
  playerId: PlayerId,
  slot: number,
  usedNames: Set<string>,
): CardInstance {
  const element = BASE_ELEMENTS[randomInt(state, BASE_ELEMENTS.length)]!;
  const hp = rollCardHp(state);
  const atk = randomBetween(state, 2, 7);
  const val = randomBetween(state, 1, 5);
  const passive = PASSIVE_FACTORIES[randomInt(state, PASSIVE_FACTORIES.length)]!(state, element);
  const active = randomChance(state, 0.35)
    ? ACTIVE_FACTORIES[randomInt(state, ACTIVE_FACTORIES.length)]!(state)
    : null;
  const name = cardName(state, element, usedNames);
  const definition = buildDefinition(
    playerId,
    slot,
    element,
    name,
    hp,
    atk,
    val,
    passive,
    active,
  );
  return createInstance(playerId, slot, definition);
}

/**
 * Genera un mazo de 20 cartas. Tira un único 1 % para decidir si la carta
 * especial arcoíris existe en ese mazo; si sale, ocupa una posición aleatoria.
 */
export function generateDeck(state: GameState, playerId: PlayerId): CardInstance[] {
  const specialSlot = randomChance(state, 0.01) ? randomInt(state, DECK_SIZE) : -1;
  const usedNames = new Set<string>();
  const deck: CardInstance[] = [];
  for (let slot = 0; slot < DECK_SIZE; slot += 1) {
    deck.push(
      slot === specialSlot
        ? createSpecial(playerId, slot)
        : generateNormalCard(state, playerId, slot, usedNames),
    );
  }
  return deck;
}

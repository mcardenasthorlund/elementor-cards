export type Element =
  | 'rayo'
  | 'viento'
  | 'agua'
  | 'luz'
  | 'oscuridad'
  | 'tierra'
  | 'hielo'
  | 'fuego'
  | 'gravedad'
  | 'arcoiris';

export const ELEMENT_LABELS: Record<Element, string> = {
  rayo: 'Rayo',
  viento: 'Viento',
  agua: 'Agua',
  luz: 'Luz',
  oscuridad: 'Oscuridad',
  tierra: 'Tierra',
  hielo: 'Hielo',
  fuego: 'Fuego',
  gravedad: 'Gravedad',
  arcoiris: 'Arcoíris',
};

/** Clave de traducción estable para el nombre de un elemento. */
export function elementLabelKey(element: Element): string {
  return `element.${element}`;
}

/**
 * Momento en el que se puede activar una habilidad.
 *
 * - passive:   siempre activa mientras la carta esta en mesa.
 * - active:    el dueño puede usarla en su turno como acción gratuita (CD 3).
 * - onDefend:  se ofrece al ser atacada, después de ver el d6 (CD 3).
 */
export type AbilityTiming = 'passive' | 'active' | 'onDefend';

export type AbilityEffect =
  /** Bonos de daño condicionados por la tirada. */
  | { type: 'bonusDamageIfRoll'; rolls: number[]; amount: number }
  | { type: 'bonusDamageVsElement'; element: Element; amount: number }
  | { type: 'minRollVsElement'; element: Element; min: number }
  /** Contraataque. */
  | { type: 'bonusCounterIfSurvived'; amount: number }
  | { type: 'bonusCounterDamage'; amount: number }
  | { type: 'modifyNextRoll'; amount: number }
  /** Defensa pasiva / activa. */
  | { type: 'damageReduction'; amount: number }
  | { type: 'blockDamage'; amount: number }
  | { type: 'blockAllDamage' }
  | { type: 'forceRerollIfRoll'; rolls: number[] }
  /** Soporte. */
  | { type: 'heal'; amount: number; target: 'self' | 'ally' }
  | { type: 'modifyAtk'; amount: number; target: 'self' | 'defender' }
  | { type: 'directCardDamage'; amount: number }
  /** Pasivas nuevas. */
  | { type: 'regen'; amount: number }
  | { type: 'bonusDamageIfLowHp'; amount: number }
  | { type: 'lifesteal'; amount: number }
  /** Fusiones: modificadores defensivos y dado de contraataque sesgado. */
  | { type: 'incomingAttackMultiplier'; factor: number }
  | { type: 'incomingCounterMultiplier'; factor: number }
  | { type: 'counterRollBias'; weights: number[] }
  | { type: 'punishRivalAttackers'; amount: number }
  /** Habilidad de Arcángel: el rival pierde su próximo turno. */
  | { type: 'skipOpponentTurn' }
  /** Habilidades fijas de las fusiones. */
  | { type: 'magmaSplitDamage' }
  | { type: 'freezeCard'; durationTurns: number }
  | { type: 'reflectDamage' }
  | { type: 'chainAttack' }
  | { type: 'teamHeal'; amount: number };

export type AbilityTextParams = Record<string, string | number | readonly (string | number)[]>;

export interface CardAbility {
  name: string;
  text: string;
  /** Clave i18n estable del nombre. `name` queda como fallback en español. */
  nameKey?: string;
  /** Clave i18n estable del texto. `text` queda como fallback en español. */
  textKey?: string;
  /** Parámetros dinámicos para `textKey` (elemento, dados, cantidad...). */
  textParams?: AbilityTextParams;
  timing: AbilityTiming;
  /** 0 = pasiva / sin enfriamiento. 3 o 4 = cooldown de esa cantidad. */
  cooldown: 0 | 3 | 4;
  effects: AbilityEffect[];
  /** La habilidad consume el turno al activarse (Regeneración acuática). */
  endsTurn?: boolean;
}

export interface CardDefinition {
  id: string;
  name: string;
  /** Clave i18n estable del nombre. `name` queda como fallback en español. */
  nameKey?: string;
  element: Element;
  /** Valoración 1-5 para la iniciativa. */
  val: number;
  /** Vida maxima. */
  hp: number;
  /** Ataque base (2-7; la especial 10). */
  atk: number;
  /** Daño para d6 = 1..6, derivado del ATQ. */
  damage: readonly [number, number, number, number, number, number];
  /** Contraataque fijo (ceil(ATQ / 2)). */
  ca: number;
  /** Pasiva de la carta. La especial arcoíris no tiene. */
  passive: CardAbility | null;
  /** Habilidad manual CD 3, si la carta la tiene. */
  active: CardAbility | null;
  /** Nivel de la carta. 2 = carta fusionada. */
  tier?: 1 | 2;
  /** Pasiva especial de fusión (texto y reglas). */
  fusionPassive?: CardAbility | null;
  /** Puede repartir el daño de un ataque entre dos cartas. */
  splitAttack?: boolean;
  /** Puede ejecutar el ataque Colapso (Isla). */
  collapseAttack?: boolean;
}

/**
 * Instancia concreta de una carta dentro de una partida.
 * La definición generada vive en la propia instancia: ya no hay catálogo fijo.
 */
export interface CardInstance {
  instanceId: string;
  definition: CardDefinition;
  currentHp: number;
  maxHp: number;
  /** 0 = habilidad disponible. */
  cooldownRemaining: number;
  /** Modificador temporal de ATQ (se limpia al cerrar el turno). */
  atkModifier: number;
  /** Modificador para el próximo d6 de ataque de esta carta. */
  nextRollModifier: number;
  /** La carta está agotada y no puede atacar. */
  actedThisTurn: boolean;
  /**
   * Turno global a partir del cual la carta vuelve a estar disponible.
   * Tras atacar se fija a turnoActual + 3: sigue agotada durante el turno
   * del rival y durante tu siguiente turno.
   */
  exhaustedUntilTurn: number;
  /** Numero de ataques recibidos en el turno actual. */
  attacksReceived: number;
  /** Sobrevivió al último ataque recibido (para contraataques). */
  survivedAttack: boolean;
  /** Boca abajo durante la preparación. */
  revealed: boolean;
  /** Turno hasta el que la carta está congelada. */
  frozenUntilTurn?: number;
  /** La próxima encadenación eléctrica está lista. */
  chainReady?: boolean;
}

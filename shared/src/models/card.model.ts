export type Element =
  | 'rayo'
  | 'viento'
  | 'agua'
  | 'luz'
  | 'oscuridad'
  | 'tierra'
  | 'hielo'
  | 'fuego';

export const ELEMENT_LABELS: Record<Element, string> = {
  rayo: 'Rayo',
  viento: 'Viento',
  agua: 'Agua',
  luz: 'Luz',
  oscuridad: 'Oscuridad',
  tierra: 'Tierra',
  hielo: 'Hielo',
  fuego: 'Fuego',
};

/**
 * Momento en el que se puede activar una habilidad.
 *
 * - passive:    siempre activa mientras la carta esta en mesa (sin CD).
 * - preAttack:  se ofrece al declarar un ataque, antes de tirar el d6.
 * - onRoll6:    se ofrece justo después de sacar un 6 en el dado de ataque.
 * - onKill:     se ofrece justo después de derrotar una carta rival.
 * - onDefend:   se ofrece al ser atacada, después de ver el d6 del atacante.
 * - active:     el dueño puede activarla durante el combate (curas/buffs).
 */
export type AbilityTiming =
  | 'passive'
  | 'preAttack'
  | 'onRoll6'
  | 'onKill'
  | 'onDefend'
  | 'active';

export type AbilityEffect =
  | { type: 'bonusDamageIfRoll'; rolls: number[]; amount: number }
  | { type: 'bonusDamageVsElement'; element: Element; amount: number }
  | { type: 'minRollVsElement'; element: Element; min: number }
  | { type: 'blockDamage'; amount: number; preventOverflow?: boolean }
  | { type: 'blockAllDamage'; preventOverflow?: boolean }
  | { type: 'heal'; amount: number; target: 'ally' | 'player' | 'allyOrPlayer' }
  | { type: 'modifyAtk'; amount: number; target: 'attacker' | 'defender' }
  | { type: 'modifyNextRoll'; amount: number }
  | { type: 'forceRerollIfRoll'; rolls: number[] }
  | { type: 'directDamageOnKill'; amount: number }
  | { type: 'directDamageOnRoll'; roll: number; amount: number }
  | { type: 'bonusCounterIfSurvived'; amount: number }
  | { type: 'bonusCounterDamage'; amount: number }
  | { type: 'preventOverflow' }
  | { type: 'untargetableFirst' };

export interface CardAbility {
  name: string;
  text: string;
  timing: AbilityTiming;
  /** 0 = pasiva / sin enfriamiento. 3 = CD 3. */
  cooldown: 0 | 3;
  effects: AbilityEffect[];
}

export interface CardDefinition {
  id: string;
  name: string;
  element: Element;
  /** Valoración 1-5. */
  val: number;
  /** Vida maxima. */
  hp: number;
  /** Ataque base. El catálogo oficial no lo lista: se deduce de la tabla de daño. */
  atk: number;
  /** Daño para d6 = 1, 2, 3, 4, 5, 6. Tabla exacta del reglamento. */
  damage: readonly [number, number, number, number, number, number];
  /** Contraataque fijo (50% del ATQ base redondeado hacia arriba). */
  ca: number;
  ability: CardAbility;
}

/**
 * Instancia concreta de una carta dentro de una partida.
 * Se clona en cada accion, por lo que el motor no muta el estado anterior.
 */
export interface CardInstance {
  instanceId: string;
  cardId: string;
  currentHp: number;
  maxHp: number;
  /** 0 = habilidad disponible. */
  cooldownRemaining: number;
  /** Modificador temporal de ATQ (se limpia al cerrar la ronda). */
  atkModifier: number;
  /** Modificador para el próximo d6 de ataque de esta carta (Marea). */
  nextRollModifier: number;
  attackedThisRound: boolean;
  /** Numero de ataques recibidos en la ronda (para "primer ataque"). */
  attacksReceivedThisRound: number;
  abilityUsedThisRound: boolean;
  survivedAttackThisRound: boolean;
  /** Solo tiene sentido para cartas desplegadas: boca abajo hasta la revelación. */
  revealed: boolean;
}

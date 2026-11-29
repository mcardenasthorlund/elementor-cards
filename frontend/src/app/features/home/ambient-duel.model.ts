import type { Element } from '@shared/models/card.model';

interface AmbientCardDefinition {
  cardId: string;
  name: string;
  element: Element;
  val: number;
}

/** Cartas decorativas de la home. No participan en el motor. */
export const AMBIENT_CARDS: AmbientCardDefinition[] = [
  { cardId: 'amb-chispa', name: 'Chispa de Tormenta', element: 'rayo', val: 1 },
  { cardId: 'amb-rafaga', name: 'Ráfaga Cortante', element: 'viento', val: 2 },
  { cardId: 'amb-marea', name: 'Marea Creciente', element: 'agua', val: 3 },
  { cardId: 'amb-aurora', name: 'Aurora Radiante', element: 'luz', val: 3 },
  { cardId: 'amb-eco', name: 'Eco Nocturno', element: 'oscuridad', val: 3 },
  { cardId: 'amb-muralla', name: 'Muralla de Granito', element: 'tierra', val: 4 },
  { cardId: 'amb-ventisca', name: 'Ventisca Glaciar', element: 'hielo', val: 4 },
  { cardId: 'amb-brasa', name: 'Brasa Ardiente', element: 'fuego', val: 3 },
];

const AMBIENT_CARD_IDS = AMBIENT_CARDS.map((card) => card.cardId);

export type AmbientSide = 'left' | 'right' | 'top' | 'bottom';

export interface AmbientDuelCard {
  cardId: string;
  name: string;
  element: Element;
  val: number;
  side: AmbientSide;
  /** Posicion final en porcentaje del viewport. */
  x: number;
  y: number;
  rotation: number;
}

export interface AmbientDuel {
  id: number;
  attacker: AmbientDuelCard;
  target: AmbientDuelCard;
  /** Path SVG en un viewBox de 100x100. */
  boltPath: string;
}

const SIDES: AmbientSide[] = ['left', 'right', 'top', 'bottom'];

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] ?? items[0]!;
}

function positionFor(side: AmbientSide, random: () => number): { x: number; y: number } {
  switch (side) {
    case 'left':
      return { x: 6 + random() * 9, y: 35 + random() * 30 };
    case 'right':
      return { x: 85 + random() * 9, y: 35 + random() * 30 };
    case 'top': {
      const onLeft = random() < 0.5;
      return {
        x: (onLeft ? 8 + random() * 16 : 76 + random() * 16),
        y: 9 + random() * 7,
      };
    }
    case 'bottom': {
      const onLeft = random() < 0.5;
      return {
        x: (onLeft ? 8 + random() * 16 : 76 + random() * 16),
        y: 84 + random() * 7,
      };
    }
  }
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function makeBoltPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  random: () => number,
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const segments = 6;
  const points: Array<[number, number]> = [[from.x, from.y]];

  for (let index = 1; index < segments; index += 1) {
    const t = index / segments;
    const offset = (random() * 2 - 1) * 2.6;
    points.push([from.x + dx * t + nx * offset, from.y + dy * t + ny * offset]);
  }
  points.push([to.x, to.y]);

  return points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(' ');
}

function makeCard(
  cardId: string,
  side: AmbientSide,
  random: () => number,
): AmbientDuelCard {
  const definition = AMBIENT_CARDS.find((card) => card.cardId === cardId) ?? AMBIENT_CARDS[0]!;
  const position = positionFor(side, random);
  return {
    cardId,
    name: definition.name,
    element: definition.element,
    val: definition.val,
    side,
    x: position.x,
    y: position.y,
    rotation: (random() * 2 - 1) * 7,
  };
}

/**
 * Genera un duelo ambiental puramente decorativo.
 * Recibe la funcion aleatoria para que los tests sean reproducibles.
 */
export function createAmbientDuel(
  id: number,
  random: () => number = Math.random,
): AmbientDuel {
  const attackerSide = pick(SIDES, random);
  const targetSide = pick(
    SIDES.filter((side) => side !== attackerSide),
    random,
  );

  const attackerId = pick(AMBIENT_CARD_IDS, random);
  let targetId = pick(AMBIENT_CARD_IDS, random);
  if (targetId === attackerId) {
    const attackerIndex = AMBIENT_CARD_IDS.indexOf(attackerId);
    const offset = 1 + Math.floor(random() * (AMBIENT_CARD_IDS.length - 1));
    targetId = AMBIENT_CARD_IDS[(attackerIndex + offset) % AMBIENT_CARD_IDS.length]!;
  }

  const attacker = makeCard(attackerId, attackerSide, random);
  let target = makeCard(targetId, targetSide, random);

  // Evita que ambas cartas terminen casi en el mismo punto.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (distance(attacker, target) >= 28) break;
    target = makeCard(targetId, targetSide, random);
  }

  return {
    id,
    attacker,
    target,
    boltPath: makeBoltPath(attacker, target, random),
  };
}

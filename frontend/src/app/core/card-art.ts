import type { CardDefinition, Element } from '@shared/models/card.model';

/**
 * Arte de cada elemento. Los elementos sin sprite propio usan el de fuego como
 * marcador; al incorporar el resto basta con añadir su entrada al mapa.
 */
const ELEMENT_ART: Partial<Record<Element, string>> = {
  fuego: 'assets/cards/fuego.png',
  agua: 'assets/cards/agua.png',
  gravedad: 'assets/cards/gravedad.png',
  rayo: 'assets/cards/rayo.png',
  luz: 'assets/cards/luz.png',
  oscuridad: 'assets/cards/oscuridad.png',
  viento: 'assets/cards/aire.png',
  tierra: 'assets/cards/tierra.png',
  hielo: 'assets/cards/hielo.png',
};

const FUSED_ART: Partial<Record<Element, string>> = {
  fuego: 'assets/cards/fuego-nivel2.png',
  gravedad: 'assets/cards/gravedad-nivel2.png',
  hielo: 'assets/cards/hielo-nivel2.png',
  viento: 'assets/cards/aire-nivel2.png',
  rayo: 'assets/cards/rayo-nivel2.png',
  agua: 'assets/cards/agua-nivel2.png',
  oscuridad: 'assets/cards/oscuridad-nivel2.png',
  luz: 'assets/cards/luz-nivel2.png',
  tierra: 'assets/cards/tierra-nivel2.png',
};

const DEFAULT_ART = ELEMENT_ART.fuego ?? 'assets/cards/fuego.png';

export function fusedCardArt(element: Element): string {
  return FUSED_ART[element] ?? ELEMENT_ART[element] ?? DEFAULT_ART;
}

export function cardArtFor(
  card: Pick<CardDefinition, 'element' | 'tier'> | Element,
): string {
  const element = typeof card === 'string' ? card : card.element;
  if (typeof card !== 'string' && card.tier === 2) {
    return fusedCardArt(element);
  }
  return ELEMENT_ART[element] ?? DEFAULT_ART;
}

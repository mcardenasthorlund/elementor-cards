import type { CardDefinition, Element } from '@shared/models/card.model';

/**
 * Arte de cada elemento. Los elementos sin sprite propio usan el de fuego como
 * marcador; al incorporar el resto basta con añadir su entrada al mapa.
 */
const ELEMENT_ART: Partial<Record<Element, string>> = {
  fuego: 'assets/cards/fuego.webp',
  agua: 'assets/cards/agua.webp',
  gravedad: 'assets/cards/gravedad.webp',
  rayo: 'assets/cards/rayo.webp',
  luz: 'assets/cards/luz.webp',
  oscuridad: 'assets/cards/oscuridad.webp',
  viento: 'assets/cards/aire.webp',
  tierra: 'assets/cards/tierra.webp',
  hielo: 'assets/cards/hielo.webp',
};

const FUSED_ART: Partial<Record<Element, string>> = {
  fuego: 'assets/cards/fuego-nivel2.webp',
  gravedad: 'assets/cards/gravedad-nivel2.webp',
  hielo: 'assets/cards/hielo-nivel2.webp',
  viento: 'assets/cards/aire-nivel2.webp',
  rayo: 'assets/cards/rayo-nivel2.webp',
  agua: 'assets/cards/agua-nivel2.webp',
  oscuridad: 'assets/cards/oscuridad-nivel2.webp',
  luz: 'assets/cards/luz-nivel2.webp',
  tierra: 'assets/cards/tierra-nivel2.webp',
};

const DEFAULT_ART = ELEMENT_ART.fuego ?? 'assets/cards/fuego.webp';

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

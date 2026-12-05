import type { Element } from '@shared/models/card.model';

/**
 * Arte de cada elemento. De momento todas las cartas usan el sprite de fuego;
 * al incorporar el resto basta con añadir su entrada al mapa.
 */
const ELEMENT_ART: Partial<Record<Element, string>> = {
  fuego: 'assets/cards/fuego.png',
};

const DEFAULT_ART = ELEMENT_ART.fuego ?? 'assets/cards/fuego.png';

export function cardArtFor(element: Element): string {
  return ELEMENT_ART[element] ?? DEFAULT_ART;
}

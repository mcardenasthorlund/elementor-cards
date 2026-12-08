/**
 * Altura fija de la carta que no es arte (cabecera, estadísticas y pie).
 * El arte es cuadrado y crece con el ancho.
 */
export const CARD_CHROME_HEIGHT = 76;
export const MIN_CARD_WIDTH = 84;
export const MAX_CARD_WIDTH = 200;
export const DEFAULT_CARD_GAP = 8;

export interface CardSize {
  width: number;
  height: number;
}

/** Calcula el tamaño de carta que cabe en una fila de `count` cartas. */
export function computeCardSize(
  rowWidth: number,
  rowHeight: number,
  count: number,
  gap = DEFAULT_CARD_GAP,
  minWidth = MIN_CARD_WIDTH,
  maxWidth = MAX_CARD_WIDTH,
): CardSize {
  const cards = Math.max(1, Math.floor(count));
  const widthByRow = (rowWidth - gap * (cards - 1)) / cards;
  const widthByHeight = rowHeight - CARD_CHROME_HEIGHT;

  let width = Math.floor(Math.min(widthByRow, widthByHeight));
  if (!Number.isFinite(width)) width = minWidth;
  width = Math.max(minWidth, Math.min(maxWidth, width));

  // Si ni el mínimo cabe por altura, se recorta para no desbordar el panel.
  if (rowHeight > 0 && width + CARD_CHROME_HEIGHT > rowHeight) {
    width = Math.max(0, Math.floor(rowHeight - CARD_CHROME_HEIGHT));
  }

  return {
    width,
    height: Math.max(0, width + CARD_CHROME_HEIGHT),
  };
}

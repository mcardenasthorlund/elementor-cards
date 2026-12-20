import type { ArenaModifierId, GameEvent } from '@shared/index';

/** Duración del anuncio a pantalla completa del modificador de arena. */
export const MODIFIER_ANNOUNCEMENT_MS = 3_200;

/** Devuelve el modificador anunciado en una resolución, si lo hay. */
export function modifierFromEvents(events: readonly GameEvent[]): ArenaModifierId | null {
  for (const event of events) {
    if (event.type === 'modifier') return event.modifier;
  }
  return null;
}

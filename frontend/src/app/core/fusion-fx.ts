import type { CardInstance, GameEvent, PlayerId } from '@shared/index';

export interface FusionFxData {
  playerId: PlayerId;
  sources: [CardInstance, CardInstance];
  fused: CardInstance;
  drawn: CardInstance | null;
}

/** Duración de la animación; el servidor bloquea un poco más. */
export const FUSION_ANIMATION_MS = 6200;

export function fusionFxFromEvent(
  event: Extract<GameEvent, { type: 'fusion' }>,
): FusionFxData {
  return {
    playerId: event.playerId,
    sources: event.sources,
    fused: event.fused,
    drawn: event.drawn,
  };
}
